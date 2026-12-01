(function (global) {
  "use strict";

  const CA = (global.CoralAlembic = global.CoralAlembic || {});

  const THEME_PALETTES = {
    lagoon: { top: "#0b4c6c", mid: "#062c49", bot: "#031526", ray: "rgba(95, 251, 241, 0.08)", coralA: "#3df5e6", coralB: "#ff7eb6" },
    crystal: { top: "#0d3560", mid: "#0a2048", bot: "#040d24", ray: "rgba(180, 130, 255, 0.08)", coralA: "#7b9cff", coralB: "#d07bff" },
    chamber: { top: "#0d3d52", mid: "#072638", bot: "#03111c", ray: "rgba(255, 212, 121, 0.07)", coralA: "#4ceeff", coralB: "#ffb36b" },
    abyss: { top: "#08203f", mid: "#05122b", bot: "#020714", ray: "rgba(90, 200, 255, 0.06)", coralA: "#38d9ff", coralB: "#ff6ea6" },
    core: { top: "#103a5c", mid: "#091f3d", bot: "#030b1b", ray: "rgba(255, 212, 121, 0.1)", coralA: "#ffd479", coralB: "#5ffbf1" },
  };

  class UnderwaterRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.width = 1280;
      this.height = 720;
      this.dpr = 1;
      this.time = 0;
      this.mouseNorm = { x: 0, y: 0 };
      this.reducedMotion = false;

      // Board transform metrics
      this.board = { x: 0, y: 0, tileSize: 64, cols: 7, rows: 5 };
      this.hoverTile = null;
      this.hintTile = null;
      this.hintTimer = 0;

      // Ambient parallax entities
      this.bubbles = Array.from({ length: 42 }, () => this.makeBubble(true));
      this.plankton = Array.from({ length: 55 }, () => this.makePlankton());
      this.jellies = Array.from({ length: 4 }, (_, i) => ({
        x: Math.random(),
        y: 0.2 + i * 0.2,
        speed: 0.012 + Math.random() * 0.012,
        size: 16 + Math.random() * 14,
        phase: Math.random() * Math.PI * 2,
        hue: i % 2 === 0 ? "rgba(210, 130, 255, 0.35)" : "rgba(85, 245, 235, 0.35)",
      }));
      this.mantas = [
        { x: -0.15, y: 0.28, speed: 0.028, scale: 1.0, phase: 0 },
        { x: 0.55, y: 0.72, speed: 0.02, scale: 0.72, phase: 2.1 },
      ];
      this.fishSchool = Array.from({ length: 9 }, (_, i) => ({
        x: Math.random(),
        y: 0.18 + (i % 3) * 0.26 + Math.random() * 0.08,
        speed: 0.045 + Math.random() * 0.025,
        size: 5 + Math.random() * 4,
        phase: Math.random() * Math.PI * 2,
      }));
      this.fxParticles = [];
    }

    makeBubble(randomY = false) {
      return {
        x: Math.random(),
        y: randomY ? Math.random() : 1.05,
        r: 1.8 + Math.random() * 4.5,
        speed: 0.03 + Math.random() * 0.055,
        wobble: Math.random() * Math.PI * 2,
        alpha: 0.16 + Math.random() * 0.35,
      };
    }

    makePlankton() {
      return {
        x: Math.random(),
        y: Math.random(),
        r: 1 + Math.random() * 2,
        vx: (Math.random() - 0.5) * 0.012,
        vy: (Math.random() - 0.5) * 0.01,
        phase: Math.random() * Math.PI * 2,
        gold: Math.random() > 0.45,
      };
    }

    spawnBurst(wx, wy, color, count = 18) {
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const spd = 40 + Math.random() * 140;
        this.fxParticles.push({
          x: wx,
          y: wy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 1,
          decay: 0.7 + Math.random() * 0.7,
          r: 2.5 + Math.random() * 4,
          color,
        });
      }
    }

    spawnCondenseSparkle(tileX, tileY, color) {
      if (this.fxParticles.length > 140) return;
      const cx = this.board.x + (tileX + 0.5) * this.board.tileSize;
      const cy = this.board.y + (tileY + 0.5) * this.board.tileSize;
      this.fxParticles.push({
        x: cx + (Math.random() - 0.5) * this.board.tileSize * 0.4,
        y: cy + (Math.random() - 0.5) * this.board.tileSize * 0.3,
        vx: (Math.random() - 0.5) * 18,
        vy: -18 - Math.random() * 22,
        life: 1,
        decay: 1.4,
        r: 2 + Math.random() * 2.5,
        color,
      });
    }

    resize() {
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    computeBoardLayout(sim) {
      if (!sim) return;
      const isCompact = this.width < 720;
      const topReserve = isCompact ? 132 : 118;
      const bottomReserve = isCompact ? 54 : 60;
      const sidePad = isCompact ? 14 : 36;

      const availW = Math.max(220, this.width - sidePad * 2);
      const availH = Math.max(200, this.height - topReserve - bottomReserve);

      const tileSize = Math.floor(Math.min(availW / sim.cols, availH / sim.rows, 96));
      const boardW = tileSize * sim.cols;
      const boardH = tileSize * sim.rows;

      this.board = {
        x: Math.floor((this.width - boardW) / 2),
        y: Math.floor(topReserve + (availH - boardH) / 2),
        tileSize,
        cols: sim.cols,
        rows: sim.rows,
        w: boardW,
        h: boardH,
      };
    }

    screenToTile(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      const px = clientX - rect.left;
      const py = clientY - rect.top;
      const tx = Math.floor((px - this.board.x) / this.board.tileSize);
      const ty = Math.floor((py - this.board.y) / this.board.tileSize);
      if (tx < 0 || ty < 0 || tx >= this.board.cols || ty >= this.board.rows) return null;
      return { x: tx, y: ty };
    }

    setHint(x, y) {
      this.hintTile = x >= 0 ? { x, y } : null;
      this.hintTimer = 5.0;
    }

    update(dt) {
      this.time += dt;
      if (this.hintTimer > 0) {
        this.hintTimer -= dt;
        if (this.hintTimer <= 0) this.hintTile = null;
      }

      for (const b of this.bubbles) {
        b.y -= b.speed * dt;
        b.x += Math.sin(this.time * 1.4 + b.wobble) * 0.004 * dt;
        if (b.y < -0.05) Object.assign(b, this.makeBubble(false));
      }

      for (const p of this.plankton) {
        p.x = (p.x + p.vx * dt + 1) % 1;
        p.y = (p.y + p.vy * dt + 1) % 1;
      }

      for (const j of this.jellies) {
        j.y -= j.speed * dt;
        if (j.y < -0.1) j.y = 1.1;
      }

      for (const m of this.mantas) {
        m.x += m.speed * dt;
        if (m.x > 1.2) m.x = -0.2;
      }

      for (const f of this.fishSchool) {
        f.x += f.speed * dt;
        if (f.x > 1.1) f.x = -0.1;
      }

      for (let i = this.fxParticles.length - 1; i >= 0; i--) {
        const pt = this.fxParticles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.life -= pt.decay * dt;
        if (pt.life <= 0) this.fxParticles.splice(i, 1);
      }
    }

    render(sim) {
      const ctx = this.ctx;
      const themeKey = sim ? sim.level.theme : "lagoon";
      const pal = THEME_PALETTES[themeKey] || THEME_PALETTES.lagoon;

      // 1. Deep ocean background gradient
      const bg = ctx.createLinearGradient(0, 0, 0, this.height);
      bg.addColorStop(0, pal.top);
      bg.addColorStop(0.55, pal.mid);
      bg.addColorStop(1, pal.bot);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, this.width, this.height);

      const px = this.reducedMotion ? 0 : this.mouseNorm.x;
      const py = this.reducedMotion ? 0 : this.mouseNorm.y;

      // 2. Underwater caustic light rays
      ctx.save();
      for (let i = 0; i < 6; i++) {
        const baseX = ((i + 0.5) / 6) * this.width + Math.sin(this.time * 0.3 + i) * 35 + px * 10;
        const grad = ctx.createLinearGradient(baseX, 0, baseX + 90, this.height * 0.85);
        grad.addColorStop(0, pal.ray);
        grad.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(baseX - 35, 0);
        ctx.lineTo(baseX + 45, 0);
        ctx.lineTo(baseX + 165, this.height * 0.9);
        ctx.lineTo(baseX - 75, this.height * 0.9);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // 3. Distant parallax reef silhouette & ruins
      this.drawDistantReef(ctx, px * 12, py * 6);

      // 4. Sea creatures (mantas, jellyfish, reef fish)
      this.drawCreatures(ctx, px * 18, py * 10);

      // 5. Foreground glowing coral & sea plants
      this.drawForegroundFlora(ctx, pal, px * 26, py * 12);

      // 6. Plankton & bubbles
      this.drawAmbientParticles(ctx);

      // 7. Gameplay Board (when active)
      if (sim) {
        this.computeBoardLayout(sim);
        this.drawBoard(ctx, sim);
      }

      // 8. FX Burst & Condensation Sparkles
      for (const pt of this.fxParticles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, pt.life);
        ctx.fillStyle = pt.color;
        ctx.shadowColor = pt.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    drawDistantReef(ctx, ox, oy) {
      ctx.save();
      ctx.fillStyle = "rgba(3, 18, 36, 0.55)";
      ctx.beginPath();
      ctx.moveTo(0, this.height);
      const steps = 10;
      for (let i = 0; i <= steps; i++) {
        const x = (i / steps) * this.width + ox;
        const h = this.height * 0.78 + Math.sin(i * 1.4 + 0.5) * 44 + oy;
        ctx.lineTo(x, h);
      }
      ctx.lineTo(this.width, this.height);
      ctx.closePath();
      ctx.fill();

      // Ancient sunken arch silhouette
      const archX = this.width * 0.16 + ox;
      const archY = this.height * 0.72 + oy;
      ctx.strokeStyle = "rgba(42, 130, 165, 0.16)";
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.arc(archX, archY, 68, Math.PI, 0);
      ctx.stroke();
      ctx.restore();
    }

    drawCreatures(ctx, ox, oy) {
      // Manta rays
      for (const m of this.mantas) {
        const mx = m.x * this.width + ox;
        const my = m.y * this.height + Math.sin(this.time * 1.2 + m.phase) * 18 + oy;
        const flap = Math.sin(this.time * 3 + m.phase) * 9 * m.scale;
        ctx.save();
        ctx.translate(mx, my);
        ctx.scale(m.scale, m.scale);
        ctx.fillStyle = "rgba(18, 84, 122, 0.45)";
        ctx.beginPath();
        ctx.moveTo(28, 0);
        ctx.quadraticCurveTo(0, -28 + flap, -20, -6);
        ctx.lineTo(-42, 0);
        ctx.lineTo(-20, 6);
        ctx.quadraticCurveTo(0, 28 - flap, 28, 0);
        ctx.fill();
        ctx.restore();
      }

      // Jellyfish
      for (const j of this.jellies) {
        const jx = j.x * this.width + Math.sin(this.time + j.phase) * 14 + ox;
        const jy = j.y * this.height + oy;
        const pulse = 1 + Math.sin(this.time * 3.2 + j.phase) * 0.12;
        ctx.save();
        ctx.translate(jx, jy);
        ctx.fillStyle = j.hue;
        ctx.shadowColor = j.hue;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(0, 0, j.size * pulse, Math.PI, 0);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = j.hue;
        ctx.lineWidth = 1.6;
        for (let t = -2; t <= 2; t++) {
          ctx.beginPath();
          ctx.moveTo(t * 4, 0);
          ctx.quadraticCurveTo(
            t * 5 + Math.sin(this.time * 4 + t) * 4,
            j.size * 0.7,
            t * 3,
            j.size * 1.35
          );
          ctx.stroke();
        }
        ctx.restore();
      }

      // Small glowing fish
      for (const f of this.fishSchool) {
        const fx = f.x * this.width + ox;
        const fy = f.y * this.height + Math.sin(this.time * 3 + f.phase) * 8 + oy;
        ctx.save();
        ctx.translate(fx, fy);
        ctx.fillStyle = "rgba(110, 248, 240, 0.45)";
        ctx.beginPath();
        ctx.ellipse(0, 0, f.size * 1.5, f.size * 0.7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-f.size * 1.3, 0);
        ctx.lineTo(-f.size * 2.2, -f.size * 0.7);
        ctx.lineTo(-f.size * 2.2, f.size * 0.7);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    drawForegroundFlora(ctx, pal, ox, oy) {
      const clusters = [
        { x: 0.06, h: 95, c: pal.coralA },
        { x: 0.14, h: 65, c: pal.coralB },
        { x: 0.87, h: 85, c: pal.coralB },
        { x: 0.94, h: 110, c: pal.coralA },
      ];
      for (let i = 0; i < clusters.length; i++) {
        const cl = clusters[i];
        const bx = cl.x * this.width + ox;
        const by = this.height + 10 + oy;
        const sway = Math.sin(this.time * 1.4 + i) * 8;
        ctx.save();
        ctx.strokeStyle = cl.c;
        ctx.globalAlpha = 0.28;
        ctx.lineCap = "round";
        ctx.lineWidth = 6;
        for (let b = -1; b <= 1; b++) {
          ctx.beginPath();
          ctx.moveTo(bx + b * 12, by);
          ctx.quadraticCurveTo(bx + b * 22 + sway, by - cl.h * 0.55, bx + b * 28 + sway * 1.4, by - cl.h);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    drawAmbientParticles(ctx) {
      for (const p of this.plankton) {
        const glow = 0.35 + 0.45 * Math.sin(this.time * 2.5 + p.phase);
        ctx.fillStyle = p.gold
          ? `rgba(255, 212, 121, ${glow})`
          : `rgba(95, 251, 241, ${glow})`;
        ctx.beginPath();
        ctx.arc(p.x * this.width, p.y * this.height, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      for (const b of this.bubbles) {
        ctx.save();
        ctx.strokeStyle = `rgba(205, 250, 255, ${b.alpha})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(b.x * this.width, b.y * this.height, b.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    drawBoard(ctx, sim) {
      const { x: bx, y: by, tileSize: ts, w, h } = this.board;

      // Board glass frame
      ctx.save();
      ctx.fillStyle = "rgba(4, 22, 40, 0.56)";
      ctx.strokeStyle = "rgba(94, 240, 232, 0.25)";
      ctx.lineWidth = 2;
      this.roundRect(ctx, bx - 12, by - 12, w + 24, h + 24, 20);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Tile cells & pedestals
      for (let y = 0; y < sim.rows; y++) {
        for (let x = 0; x < sim.cols; x++) {
          const tile = sim.grid[y][x];
          const tx = bx + x * ts;
          const ty = by + y * ts;
          const isHover = this.hoverTile && this.hoverTile.x === x && this.hoverTile.y === y;
          const isHint = this.hintTile && this.hintTile.x === x && this.hintTile.y === y;

          ctx.save();
          ctx.fillStyle =
            tile.kind === "empty"
              ? "rgba(8, 33, 56, 0.25)"
              : isHover && (tile.rotatable || tile.kind === "valve" || tile.kind === "rail")
              ? "rgba(25, 86, 122, 0.58)"
              : "rgba(9, 41, 68, 0.48)";
          ctx.strokeStyle = isHint
            ? "#ffd479"
            : isHover
            ? "rgba(95, 251, 241, 0.6)"
            : "rgba(94, 240, 232, 0.14)";
          ctx.lineWidth = isHint ? 2.8 : 1;
          this.roundRect(ctx, tx + 3, ty + 3, ts - 6, ts - 6, 12);
          ctx.fill();
          ctx.stroke();
          ctx.restore();

          this.drawTile(ctx, tile, tx, ty, ts, sim);

          if (isHint) {
            const pulse = 0.5 + 0.5 * Math.sin(this.time * 6);
            ctx.save();
            ctx.strokeStyle = `rgba(255, 212, 121, ${0.55 + pulse * 0.45})`;
            ctx.lineWidth = 3;
            ctx.shadowColor = "#ffd479";
            ctx.shadowBlur = 14;
            this.roundRect(ctx, tx + 2, ty + 2, ts - 4, ts - 4, 13);
            ctx.stroke();
            ctx.restore();
          }
        }
      }

      // Draw Charge Clash lightning arcs between clashing nodes
      if (sim.clashingPairs.length > 0) {
        for (const [n1, n2] of sim.clashingPairs) {
          const x1 = bx + (n1.x + 0.5) * ts;
          const y1 = by + (n1.y + 0.5) * ts;
          const x2 = bx + (n2.x + 0.5) * ts;
          const y2 = by + (n2.y + 0.5) * ts;
          this.drawWarningArc(ctx, x1, y1, x2, y2);
        }
      }
    }

    drawWarningArc(ctx, x1, y1, x2, y2) {
      ctx.save();
      ctx.strokeStyle = Math.sin(this.time * 22) > 0 ? "#ff5b6e" : "#ffb347";
      ctx.lineWidth = 2.5;
      ctx.shadowColor = "#ff5b6e";
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      const segs = 6;
      for (let i = 1; i < segs; i++) {
        const t = i / segs;
        const jx = (Math.random() - 0.5) * 14;
        const jy = (Math.random() - 0.5) * 14;
        ctx.lineTo(x1 + (x2 - x1) * t + jx, y1 + (y2 - y1) * t + jy);
      }
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.restore();
    }

    drawTile(ctx, tile, tx, ty, ts, sim) {
      const cx = tx + ts / 2;
      const cy = ty + ts / 2;

      if (tile.kind === "empty") return;

      if (tile.kind === "rock") {
        this.drawCrystalRock(ctx, cx, cy, ts);
        return;
      }

      // Draw pipe channels underneath components
      if (tile.kind === "overpass") {
        // Horizontal under-channel (channel 1)
        this.drawPipeArms(ctx, cx, cy, ts, [1, 3], tile.activeChannels[1], tile.channelCharge[1], tile.channelCondensed[1], tile.channelVapor[1], tile.clashed, false);
        // Arch bridge shadow
        ctx.save();
        ctx.fillStyle = "rgba(3, 18, 34, 0.72)";
        ctx.fillRect(cx - ts * 0.19, cy - ts * 0.24, ts * 0.38, ts * 0.48);
        ctx.restore();
        // Vertical over-channel (channel 0)
        this.drawPipeArms(ctx, cx, cy, ts, [0, 2], tile.activeChannels[0], tile.channelCharge[0], tile.channelCondensed[0], tile.channelVapor[0], tile.clashed, true);
        return;
      }

      if (tile.kind === "rail") {
        this.drawRailTile(ctx, tile, cx, cy, ts, sim);
        return;
      }

      const ports = CA.getTilePorts(tile);
      const active = tile.activeChannels[0];
      const charge = tile.channelCharge[0];
      const condensed = tile.channelCondensed[0];
      const vapor = tile.channelVapor[0];

      if (ports.length > 0) {
        this.drawPipeArms(ctx, cx, cy, ts, ports, active, charge, condensed, vapor, tile.clashed, false);
      }

      // Component overlays
      if (tile.kind === "source") this.drawSource(ctx, tile, cx, cy, ts);
      else if (tile.kind === "condenser") this.drawCondenser(ctx, tile, cx, cy, ts);
      else if (tile.kind === "valve") this.drawValve(ctx, tile, cx, cy, ts);
      else if (tile.kind === "node") this.drawChargedNode(ctx, tile, cx, cy, ts);
      else if (tile.kind === "tide_gate") this.drawTideGate(ctx, tile, cx, cy, ts);
      else if (tile.kind === "flask") this.drawFlask(ctx, tile, cx, cy, ts);
      else if (tile.kind === "vent") this.drawVent(ctx, tile, cx, cy, ts);

      // Subtle rotation indicator for rotatable pipes
      if (tile.rotatable) {
        ctx.save();
        ctx.fillStyle = "rgba(180, 240, 255, 0.35)";
        ctx.beginPath();
        ctx.arc(cx, cy, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    drawPipeArms(ctx, cx, cy, ts, ports, active, charge, condensed, vapor, clashed, raised) {
      const half = ts / 2;
      const outerW = ts * (raised ? 0.28 : 0.25);
      const innerW = ts * 0.14;
      const streamColor = clashed
        ? "#ff5b6e"
        : CA.CHARGES[charge]?.color || "#3df5e6";

      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      // Glass outer shell
      ctx.strokeStyle = raised ? "rgba(185, 242, 255, 0.65)" : "rgba(130, 210, 235, 0.42)";
      ctx.lineWidth = outerW;
      ctx.beginPath();
      for (const d of ports) {
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + CA.DX[d] * half, cy + CA.DY[d] * half);
      }
      ctx.stroke();

      // Inner dark channel
      ctx.strokeStyle = "rgba(5, 25, 44, 0.85)";
      ctx.lineWidth = innerW + 2;
      ctx.stroke();

      // Active flowing water / vapor / droplets
      if (active) {
        ctx.strokeStyle = streamColor;
        ctx.shadowColor = streamColor;
        ctx.shadowBlur = condensed ? 14 : 9;
        ctx.lineWidth = condensed ? innerW : innerW * 0.72;
        ctx.globalAlpha = condensed ? 0.92 : 0.62;
        ctx.stroke();

        // Flowing pulse dashes
        ctx.shadowBlur = 0;
        ctx.strokeStyle = "#ffffff";
        ctx.globalAlpha = condensed ? 0.65 : 0.38;
        ctx.lineWidth = condensed ? 3 : 2;
        ctx.setLineDash(condensed ? [3, 9] : [7, 7]);
        ctx.lineDashOffset = -this.time * 42;
        ctx.stroke();
        ctx.setLineDash([]);

        // Visual condensation droplets inside condensed pipes!
        if (condensed) {
          ctx.globalAlpha = 0.95;
          ctx.fillStyle = "#eaffff";
          for (const d of ports) {
            const prog = ((this.time * 1.3 + d * 0.25) % 1);
            const dx = cx + CA.DX[d] * half * prog;
            const dy = cy + CA.DY[d] * half * prog;
            ctx.beginPath();
            ctx.arc(dx, dy, 2.6, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (vapor) {
          // Vapor mist puff inside pipe
          ctx.globalAlpha = 0.35;
          ctx.fillStyle = "#d8f8ff";
          const puff = Math.sin(this.time * 5) * 3;
          ctx.beginPath();
          ctx.arc(cx + puff, cy - puff * 0.5, ts * 0.08, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    drawCrystalRock(ctx, cx, cy, ts) {
      ctx.save();
      const r = ts * 0.32;
      ctx.fillStyle = "#163b63";
      ctx.strokeStyle = "rgba(128, 198, 255, 0.45)";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx + r * 0.85, cy - r * 0.2);
      ctx.lineTo(cx + r * 0.55, cy + r * 0.85);
      ctx.lineTo(cx - r * 0.65, cy + r * 0.75);
      ctx.lineTo(cx - r * 0.9, cy - r * 0.15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "rgba(110, 235, 255, 0.25)";
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 0.75);
      ctx.lineTo(cx + r * 0.35, cy);
      ctx.lineTo(cx - r * 0.25, cy + r * 0.25);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    drawSource(ctx, tile, cx, cy, ts) {
      const hot = tile.temp >= 75;
      const color = hot ? "#ff9c5b" : "#3df5e6";
      ctx.save();
      ctx.fillStyle = "#0b2e4d";
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.6;
      ctx.shadowColor = color;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(cx, cy, ts * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.fillStyle = "#fff";
      ctx.font = `700 ${Math.max(9, Math.floor(ts * 0.16))}px sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`${tile.temp}°`, cx, cy);
      ctx.restore();
    }

    drawCondenser(ctx, tile, cx, cy, ts) {
      ctx.save();
      const pulse = 0.85 + 0.15 * Math.sin(this.time * 3);
      ctx.strokeStyle = "#74e4ff";
      ctx.fillStyle = "rgba(18, 92, 130, 0.65)";
      ctx.lineWidth = 2.4;
      ctx.shadowColor = "#74e4ff";
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(cx, cy, ts * 0.27 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Cooling snowflake/diamond glyph
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "#e8ffff";
      ctx.lineWidth = 1.6;
      const s = ts * 0.13;
      ctx.beginPath();
      ctx.moveTo(cx - s, cy);
      ctx.lineTo(cx + s, cy);
      ctx.moveTo(cx, cy - s);
      ctx.lineTo(cx, cy + s);
      ctx.stroke();
      ctx.restore();
    }

    drawValve(ctx, tile, cx, cy, ts) {
      const pct = Math.round(tile.valveFlow * 100);
      const col = pct === 0 ? "#ff5b6e" : pct <= 50 ? "#46f0b0" : "#ffd479";
      ctx.save();
      ctx.fillStyle = "#18334e";
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.6;
      ctx.shadowColor = col;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(cx, cy, ts * 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.fillStyle = "#fff";
      ctx.font = `700 ${Math.max(9, Math.floor(ts * 0.15))}px sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`${pct}%`, cx, cy);
      ctx.restore();
    }

    drawChargedNode(ctx, tile, cx, cy, ts) {
      const info = CA.CHARGES[tile.charge] || CA.CHARGES.azure;
      const r = ts * 0.24;
      ctx.save();
      ctx.fillStyle = info.color;
      ctx.strokeStyle = tile.clashed ? "#ff5b6e" : "#ffffff";
      ctx.lineWidth = tile.clashed ? 3 : 1.8;
      ctx.shadowColor = tile.clashed ? "#ff5b6e" : info.color;
      ctx.shadowBlur = 14;

      ctx.beginPath();
      if (tile.charge === "azure") {
        // Diamond
        ctx.moveTo(cx, cy - r);
        ctx.lineTo(cx + r, cy);
        ctx.lineTo(cx, cy + r);
        ctx.lineTo(cx - r, cy);
        ctx.closePath();
      } else if (tile.charge === "amber") {
        // 6-point star/hexagon
        for (let i = 0; i < 6; i++) {
          const ang = (Math.PI / 3) * i - Math.PI / 6;
          const rad = i % 2 === 0 ? r : r * 0.78;
          const px = cx + Math.cos(ang) * rad;
          const py = cy + Math.sin(ang) * rad;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
      } else {
        // Amethyst orb
        ctx.arc(cx, cy, r * 0.85, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    drawRailTile(ctx, tile, cx, cy, ts, sim) {
      const half = ts / 2;
      const activeOut = tile.railState === 0 ? tile.railOutA : tile.railOutB;
      const idleOut = tile.railState === 0 ? tile.railOutB : tile.railOutA;

      ctx.save();
      // Idle track outline (dashed)
      ctx.strokeStyle = "rgba(255, 180, 100, 0.35)";
      ctx.lineWidth = 4;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + CA.DX[idleOut] * half, cy + CA.DY[idleOut] * half);
      ctx.stroke();
      ctx.setLineDash([]);

      // Active rail bridge channel
      this.drawPipeArms(
        ctx,
        cx,
        cy,
        ts,
        [tile.railIn, activeOut],
        tile.activeChannels[0],
        tile.channelCharge[0],
        tile.channelCondensed[0],
        tile.channelVapor[0],
        tile.clashed,
        false
      );

      // Brass shuttle cart housing + pulsing timing crystal
      const pulseGlow = 0.5 + 0.5 * Math.sin(sim.pulseClock * Math.PI * 2);
      ctx.fillStyle = "#3a2a1a";
      ctx.strokeStyle = "#ffd479";
      ctx.lineWidth = 2.4;
      ctx.shadowColor = `rgba(255, 190, 90, ${0.4 + pulseGlow * 0.5})`;
      ctx.shadowBlur = 10;
      this.roundRect(ctx, cx - ts * 0.2, cy - ts * 0.2, ts * 0.4, ts * 0.4, 8);
      ctx.fill();
      ctx.stroke();

      // Direction arrow inside rail hub
      const dx = CA.DX[activeOut];
      const dy = CA.DY[activeOut];
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#ffd479";
      ctx.beginPath();
      ctx.moveTo(cx + dx * ts * 0.13, cy + dy * ts * 0.13);
      ctx.lineTo(cx - dy * ts * 0.08 - dx * ts * 0.06, cy + dx * ts * 0.08 - dy * ts * 0.06);
      ctx.lineTo(cx + dy * ts * 0.08 - dx * ts * 0.06, cy - dx * ts * 0.08 - dy * ts * 0.06);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    drawTideGate(ctx, tile, cx, cy, ts) {
      const prog = tile.calcifyProgress;
      ctx.save();
      // Coral limestone arch
      const r = ts * 0.27;
      ctx.strokeStyle = tile.calcified ? "#e6e0d4" : prog > 0.6 ? "#ffd4a3" : "#4de8d8";
      ctx.fillStyle = tile.calcified
        ? "rgba(220, 212, 195, 0.92)"
        : `rgba(180, 220, 220, ${0.15 + prog * 0.65})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Calcification progress arc
      ctx.strokeStyle = tile.calcified ? "#ff5b6e" : "#ffd479";
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(cx, cy, r + 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog);
      ctx.stroke();

      ctx.fillStyle = tile.calcified ? "#2c241b" : "#fff";
      ctx.font = `700 ${Math.max(9, Math.floor(ts * 0.14))}px sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(tile.calcified ? "SEAL" : `${Math.round(prog * 100)}%`, cx, cy);
      ctx.restore();
    }

    drawVent(ctx, tile, cx, cy, ts) {
      ctx.save();
      ctx.fillStyle = "#0e384b";
      ctx.strokeStyle = "#6ce5ff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, ts * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#9beeff";
      ctx.font = `700 ${Math.max(8, Math.floor(ts * 0.13))}px sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("VENT", cx, cy);
      ctx.restore();
    }

    drawFlask(ctx, tile, cx, cy, ts) {
      const r = ts * 0.31;
      const fillFrac = Math.max(0, Math.min(1, tile.fill / 100));
      const tempColor = tile.overheated
        ? "#ff4c65"
        : tile.flaskTemp > 68
        ? "#ffb347"
        : "#3df5e6";

      ctx.save();
      // Temperature ring around flask
      ctx.strokeStyle = tempColor;
      ctx.lineWidth = tile.overheated ? 3.5 : 2.2;
      ctx.shadowColor = tempColor;
      ctx.shadowBlur = tile.overheated ? 16 : 8;
      ctx.beginPath();
      ctx.arc(cx, cy, r + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Flask glass body clip
      ctx.beginPath();
      ctx.arc(cx, cy + 2, r, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(8, 32, 54, 0.78)";
      ctx.fill();

      ctx.save();
      ctx.clip();
      if (fillFrac > 0) {
        const topY = cy + 2 + r - r * 2 * fillFrac;
        ctx.fillStyle = tile.elixirColor;
        ctx.beginPath();
        ctx.moveTo(cx - r, cy + r + 4);
        ctx.lineTo(cx - r, topY);
        ctx.quadraticCurveTo(
          cx,
          topY + Math.sin(this.time * 4) * 3,
          cx + r,
          topY
        );
        ctx.lineTo(cx + r, cy + r + 4);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Glass rim & neck
      ctx.strokeStyle = "rgba(225, 252, 255, 0.9)";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(cx, cy + 2, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.font = `700 ${Math.max(9, Math.floor(ts * 0.16))}px sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`${Math.round(tile.fill)}%`, cx, cy + 2);
      ctx.restore();
    }

    roundRect(ctx, x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    }
  }

  CA.UnderwaterRenderer = UnderwaterRenderer;
})(window);
