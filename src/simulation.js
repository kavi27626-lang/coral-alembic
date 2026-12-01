(function (global) {
  "use strict";

  const CA = (global.CoralAlembic = global.CoralAlembic || {});

  class AlembicSimulation {
    constructor(levelDef) {
      this.level = levelDef;
      this.cols = levelDef.cols;
      this.rows = levelDef.rows;
      this.tideLimit = levelDef.tideLimit;
      this.tideRemaining = levelDef.tideLimit;
      this.elapsed = 0;
      this.purity = 100;
      this.status = "playing"; // playing | won | lost
      this.lossReason = "";
      this.pulseClock = 0;

      // Build 2D grid
      this.grid = [];
      for (let y = 0; y < this.rows; y++) {
        const row = [];
        for (let x = 0; x < this.cols; x++) {
          row.push({ x, y, kind: "empty", rot: 0 });
        }
        this.grid.push(row);
      }

      this.flasks = [];
      this.sources = [];
      this.nodes = [];
      this.tideGates = [];

      for (const spec of levelDef.tiles) {
        const tile = {
          ...spec,
          rot: spec.rot || 0,
          flow: 0,
          temp: spec.temp !== undefined ? spec.temp : 30,
          vapor: !!spec.vapor,
          condensed: false,
          charge: spec.charge || "none",
          activeChannels: [false, false],
          channelFlow: [0, 0],
          channelCharge: ["none", "none"],
          channelCondensed: [false, false],
          channelVapor: [false, false],
          channelTemp: [30, 30],
          clashed: false,
          calcifyProgress: 0,
          calcified: false,
          // Flask runtime
          fill: 0,
          flaskTemp: 28,
          overheated: false,
          receivingFlow: false,
        };
        this.grid[tile.y][tile.x] = tile;

        if (tile.kind === "flask") this.flasks.push(tile);
        if (tile.kind === "source") this.sources.push(tile);
        if (tile.kind === "node") this.nodes.push(tile);
        if (tile.kind === "tide_gate") this.tideGates.push(tile);
      }

      this.clashingPairs = [];
      this.networkSummary = "Align conduits to start flow";
      this.recomputeNetwork();
    }

    getTile(x, y) {
      if (x < 0 || y < 0 || x >= this.cols || y >= this.rows) return null;
      return this.grid[y][x];
    }

    getChannels(tile) {
      if (!tile || tile.kind === "empty" || tile.kind === "rock") return [];
      if (tile.kind === "tide_gate" && tile.calcified) return [];
      if (tile.kind === "valve" && tile.valveFlow <= 0.01) return [];

      if (tile.kind === "overpass") {
        // Channel 0: N-S, Channel 1: E-W (isolated!)
        return [
          [0, 2],
          [1, 3],
        ];
      }

      if (tile.kind === "rail") {
        const outDir = tile.railState === 0 ? tile.railOutA : tile.railOutB;
        return [[tile.railIn, outDir]];
      }

      const ports = CA.getTilePorts(tile);
      if (ports.length === 0) return [];
      return [ports];
    }

    rotateTile(x, y, delta = 1) {
      if (this.status !== "playing") return false;
      const tile = this.getTile(x, y);
      if (!tile) return false;

      if (tile.kind === "valve") {
        if (tile.valveFlow >= 0.9) tile.valveFlow = 0.5;
        else if (tile.valveFlow >= 0.4) tile.valveFlow = 0.0;
        else tile.valveFlow = 1.0;
        this.recomputeNetwork();
        return "valve";
      }

      if (tile.kind === "rail") {
        tile.railState = tile.railState === 0 ? 1 : 0;
        this.recomputeNetwork();
        return "rail";
      }

      if (!tile.rotatable) return false;
      tile.rot = ((tile.rot + delta) % 4 + 4) % 4;
      this.recomputeNetwork();
      return "rotate";
    }

    recomputeNetwork() {
      // Reset per-tile channel flow metrics
      for (let y = 0; y < this.rows; y++) {
        for (let x = 0; x < this.cols; x++) {
          const tile = this.grid[y][x];
          tile.activeChannels = [false, false];
          tile.channelFlow = [0, 0];
          tile.channelCharge = ["none", "none"];
          tile.channelCondensed = [false, false];
          tile.channelVapor = [false, false];
          tile.channelTemp = [30, 30];
          tile.clashed = false;
          tile.flow = 0;
          if (tile.kind === "flask") {
            tile.receivingFlow = false;
          }
        }
      }

      // Build connected components over (x, y, chIdx)
      const visited = new Set();
      const components = [];
      const keyOf = (x, y, ch) => `${x},${y},${ch}`;

      for (let y = 0; y < this.rows; y++) {
        for (let x = 0; x < this.cols; x++) {
          const tile = this.grid[y][x];
          const channels = this.getChannels(tile);
          for (let ch = 0; ch < channels.length; ch++) {
            const k = keyOf(x, y, ch);
            if (visited.has(k)) continue;

            const comp = { nodes: [], sources: [], flasks: [], entries: [] };
            const queue = [{ x, y, ch }];
            visited.add(k);

            while (queue.length > 0) {
              const cur = queue.shift();
              const curTile = this.grid[cur.y][cur.x];
              const curPorts = this.getChannels(curTile)[cur.ch] || [];
              comp.entries.push({ tile: curTile, ch: cur.ch });

              if (curTile.kind === "node") comp.nodes.push(curTile);
              if (curTile.kind === "source") comp.sources.push(curTile);
              if (curTile.kind === "flask") comp.flasks.push(curTile);

              for (const dir of curPorts) {
                const nx = cur.x + CA.DX[dir];
                const ny = cur.y + CA.DY[dir];
                const nt = this.getTile(nx, ny);
                if (!nt) continue;
                const opp = CA.OPPOSITE[dir];
                const nChannels = this.getChannels(nt);
                for (let nch = 0; nch < nChannels.length; nch++) {
                  if (nChannels[nch].includes(opp)) {
                    const nk = keyOf(nx, ny, nch);
                    if (!visited.has(nk)) {
                      visited.add(nk);
                      queue.push({ x: nx, y: ny, ch: nch });
                    }
                  }
                }
              }
            }

            components.push(comp);
          }
        }
      }

      // Detect Charge Clashes per component
      this.clashingPairs = [];
      const clashedNodes = new Set();

      for (const comp of components) {
        const byCharge = {};
        for (const n of comp.nodes) {
          if (n.charge === "none") continue;
          if (!byCharge[n.charge]) byCharge[n.charge] = [];
          byCharge[n.charge].push(n);
        }
        let compHasClash = false;
        for (const chargeId of Object.keys(byCharge)) {
          const list = byCharge[chargeId];
          if (list.length > 1) {
            compHasClash = true;
            for (let i = 0; i < list.length - 1; i++) {
              this.clashingPairs.push([list[i], list[i + 1]]);
            }
            list.forEach((n) => clashedNodes.add(n));
          }
        }
        if (compHasClash) {
          for (const e of comp.entries) {
            e.tile.clashed = true;
          }
        }
      }

      // Propagate directional stream state from each source via BFS
      for (const src of this.sources) {
        const queue = [
          {
            x: src.x,
            y: src.y,
            ch: 0,
            flow: 1.0,
            temp: src.temp,
            vapor: src.vapor,
            condensed: false,
            charge: src.charge || "none",
          },
        ];
        const seen = new Set([`${src.x},${src.y},0`]);

        while (queue.length > 0) {
          const st = queue.shift();
          const tile = this.grid[st.y][st.x];
          const ch = st.ch;

          let nextFlow = st.flow;
          let nextTemp = st.temp;
          let nextVapor = st.vapor;
          let nextCondensed = st.condensed;
          let nextCharge = st.charge;

          if (tile.kind === "valve") {
            nextFlow = st.flow * tile.valveFlow;
            if (tile.valveFlow <= 0.51 && tile.valveFlow > 0.01) {
              nextTemp -= 22;
            }
          }

          if (tile.kind === "condenser") {
            nextTemp -= 24;
            if (nextVapor && nextTemp <= 62) {
              nextCondensed = true;
            }
          }

          if (tile.kind === "node" && tile.charge !== "none") {
            nextCharge = tile.charge;
          }

          tile.activeChannels[ch] = true;
          tile.channelFlow[ch] = Math.max(tile.channelFlow[ch], nextFlow);
          tile.channelTemp[ch] = nextTemp;
          tile.channelVapor[ch] = tile.channelVapor[ch] || nextVapor;
          tile.channelCondensed[ch] = tile.channelCondensed[ch] || nextCondensed;
          if (nextCharge !== "none") {
            tile.channelCharge[ch] = nextCharge;
          }
          tile.flow = Math.max(tile.flow, nextFlow);

          if (tile.kind === "flask") {
            tile.receivingFlow = true;
          }

          const ports = this.getChannels(tile)[ch] || [];
          for (const dir of ports) {
            const nx = st.x + CA.DX[dir];
            const ny = st.y + CA.DY[dir];
            const nt = this.getTile(nx, ny);
            if (!nt) continue;
            const opp = CA.OPPOSITE[dir];
            const nChannels = this.getChannels(nt);
            for (let nch = 0; nch < nChannels.length; nch++) {
              if (nChannels[nch].includes(opp)) {
                const nk = `${nx},${ny},${nch}`;
                if (!seen.has(nk)) {
                  seen.add(nk);
                  queue.push({
                    x: nx,
                    y: ny,
                    ch: nch,
                    flow: nextFlow,
                    temp: nextTemp,
                    vapor: nextVapor,
                    condensed: nextCondensed,
                    charge: nextCharge,
                  });
                }
              }
            }
          }
        }
      }
    }

    step(dt) {
      if (this.status !== "playing") return { events: [] };

      const events = [];
      this.elapsed += dt;
      this.tideRemaining = Math.max(0, this.tideRemaining - dt);
      this.pulseClock = (this.pulseClock + dt / 3.2) % 1;

      // Update Tide Gate calcification
      let gateChanged = false;
      for (const gate of this.tideGates) {
        if (gate.calcified) continue;
        if (this.elapsed >= gate.calcifyStart) {
          // Active un-clashed water flow slows calcification by 45%
          const slowFactor = gate.flow > 0 && !gate.clashed ? 0.55 : 1.0;
          gate.calcifyProgress = Math.min(
            1,
            gate.calcifyProgress + (dt * slowFactor) / gate.calcifyDuration
          );
          if (gate.calcifyProgress >= 1) {
            gate.calcified = true;
            gateChanged = true;
            events.push({ type: "gate_sealed", tile: gate });
          }
        }
      }
      if (gateChanged) {
        this.recomputeNetwork();
      }

      // Charge Clash penalty
      if (this.clashingPairs.length > 0) {
        this.purity = Math.max(20, this.purity - 3.0 * dt);
        events.push({ type: "clash" });
      }

      // Update Flasks
      let condensingAny = false;
      let overheatedAny = false;
      let connectedFlasks = 0;

      for (const flask of this.flasks) {
        const receiving = flask.receivingFlow && flask.channelFlow[0] > 0.05;
        if (receiving) connectedFlasks++;

        const streamTemp = flask.channelTemp[0];
        const condensed = flask.channelCondensed[0];
        const chargeOk =
          flask.reqCharge === "none" || flask.channelCharge[0] === flask.reqCharge;

        if (receiving) {
          // Heat dynamics: hot uncooled stream (> 56C) drives flask toward overheat!
          const targetTemp = streamTemp <= 54 ? streamTemp + 8 : streamTemp + 24;
          const rate = streamTemp > 54 ? 0.55 : 0.4;
          flask.flaskTemp += (targetTemp - flask.flaskTemp) * Math.min(1, dt * rate);
        } else {
          // Ambient underwater cooling
          flask.flaskTemp += (26 - flask.flaskTemp) * Math.min(1, dt * 0.55);
        }

        flask.overheated = flask.flaskTemp >= 82;
        if (flask.overheated) {
          overheatedAny = true;
          this.purity = Math.max(20, this.purity - 3.6 * dt);
          events.push({ type: "overheat", flask });
        }

        // Fill flask if valid, condensed, unclashed, not overheated
        if (
          receiving &&
          !flask.clashed &&
          !flask.overheated &&
          (!flask.reqCondense || condensed) &&
          chargeOk
        ) {
          if (flask.fill < 100) {
            // Optimal flow fills smoothly in ~6-8 seconds
            const fillRate = 15.5 * Math.min(1, flask.channelFlow[0] + 0.35);
            flask.fill = Math.min(100, flask.fill + fillRate * dt);
            condensingAny = true;
            events.push({ type: "condense", flask });
          }
        }
      }

      // Network Status summary
      if (this.clashingPairs.length > 0) {
        this.networkSummary = "Charge Clash! Separate identical colored nodes";
      } else if (overheatedAny) {
        this.networkSummary = "Flask Overheating! Throttle valve or vent heat";
      } else if (condensingAny) {
        this.networkSummary = `Condensing pure droplets (${connectedFlasks}/${this.flasks.length} flasks)`;
      } else if (connectedFlasks > 0) {
        this.networkSummary = "Check condensation & charge routing";
      } else {
        this.networkSummary = `Connected ${connectedFlasks}/${this.flasks.length} flasks`;
      }

      // Check Victory
      if (this.flasks.length > 0 && this.flasks.every((f) => f.fill >= 99.9)) {
        this.flasks.forEach((f) => (f.fill = 100));
        this.status = "won";
        events.push({ type: "won" });
        return { events };
      }

      // Check Game Over (Tide timer expired)
      if (this.tideRemaining <= 0) {
        this.status = "lost";
        this.lossReason = "The Tide Countdown reached zero and limestone coral sealed the network.";
        events.push({ type: "lost" });
      }

      return { events };
    }

    getStars() {
      const timeRatio = this.tideRemaining / this.tideLimit;
      if (this.purity >= 88 && timeRatio >= 0.28) return 3;
      if (this.purity >= 65 && timeRatio >= 0.1) return 2;
      return 1;
    }

    getHint() {
      // 1. Prioritize any Valve that does not match solutionValve
      for (let y = 0; y < this.rows; y++) {
        for (let x = 0; x < this.cols; x++) {
          const tile = this.grid[y][x];
          if (tile.kind === "valve" && Math.abs(tile.valveFlow - tile.solutionValve) > 0.05) {
            return {
              x,
              y,
              message: tile.hintText || "Click the highlighted Flow Valve to adjust flow to 50%.",
            };
          }
        }
      }

      // 2. Check rotatable pipes (respecting symmetry of straight pipes!)
      for (let y = 0; y < this.rows; y++) {
        for (let x = 0; x < this.cols; x++) {
          const tile = this.grid[y][x];
          if (!tile.rotatable) continue;
          const mismatch =
            tile.kind === "straight"
              ? tile.rot % 2 !== tile.solutionRot % 2
              : tile.rot % 4 !== tile.solutionRot % 4;
          if (mismatch) {
            return {
              x,
              y,
              message: tile.hintText || "Rotate the highlighted pipe tile to align the stream.",
            };
          }
        }
      }

      // 3. Check Rail tiles
      for (let y = 0; y < this.rows; y++) {
        for (let x = 0; x < this.cols; x++) {
          const tile = this.grid[y][x];
          if (tile.kind === "rail") {
            const unfilledFlask = this.flasks.find((f) => f.fill < 100);
            if (unfilledFlask && tile.railState !== tile.solutionRail && this.level.id !== 3) {
              return {
                x,
                y,
                message: tile.hintText || "Click the Brass Rail to switch the current branch.",
              };
            }
            if (this.level.id === 3) {
              return {
                x,
                y,
                message: "Click the Brass Rail to alternate flow between the two flasks until both reach 100%!",
              };
            }
          }
        }
      }

      return {
        x: -1,
        y: -1,
        message: "All conduits are aligned! Let the droplets finish filling the flasks.",
      };
    }
  }

  CA.AlembicSimulation = AlembicSimulation;
})(window);
