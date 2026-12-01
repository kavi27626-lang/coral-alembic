(function (global) {
  "use strict";

  const CA = (global.CoralAlembic = global.CoralAlembic || {});

  class CoralAlembicApp {
    constructor() {
      this.canvas = document.getElementById("game-canvas");
      this.renderer = new CA.UnderwaterRenderer(this.canvas);
      this.save = CA.loadSave();
      this.sim = null;
      this.currentLevelId = 1;
      this.mode = "menu"; // menu | levels | playing | paused | ended
      this.lastTs = 0;
      this.hudAccum = 0;

      this.ui = new CA.GameUI({
        onStartContinue: () => {
          CA.audio.init();
          const target = Math.min(CA.LEVELS.length, this.save.unlockedLevel || 1);
          this.startLevel(target);
        },
        onShowLevels: () => {
          CA.audio.init();
          this.mode = "levels";
          this.sim = null;
          this.ui.renderLevelSelect(CA.LEVELS, this.save);
          this.ui.showScreen("levels");
        },
        onShowMenu: () => {
          this.mode = "menu";
          this.sim = null;
          this.ui.syncMenuSummary(this.save);
          this.ui.showScreen("menu");
        },
        onSelectLevel: (id) => {
          CA.audio.init();
          this.startLevel(id);
        },
        onRestart: () => {
          CA.audio.init();
          this.startLevel(this.currentLevelId, true);
        },
        onNextLevel: () => {
          if (this.currentLevelId >= CA.LEVELS.length) {
            this.mode = "menu";
            this.sim = null;
            this.ui.syncMenuSummary(this.save);
            this.ui.showScreen("menu");
          } else {
            this.startLevel(this.currentLevelId + 1);
          }
        },
        onPause: () => this.pauseGame(),
        onResume: () => this.resumeGame(),
        onHint: () => this.triggerHint(),
        onToggleMute: () => {
          CA.audio.init();
          this.save.settings.muted = !this.save.settings.muted;
          this.applySettings();
          CA.writeSave(this.save);
        },
        onUpdateSettings: (partial) => {
          Object.assign(this.save.settings, partial);
          this.applySettings();
          CA.writeSave(this.save);
        },
        onResetProgress: () => {
          this.save = CA.resetSave();
          this.applySettings();
          this.ui.syncMenuSummary(this.save);
          this.ui.renderLevelSelect(CA.LEVELS, this.save);
        },
      });

      this.applySettings();
      this.ui.syncMenuSummary(this.save);
      this.bindCanvasInput();
      this.bindKeyboard();

      this.renderer.resize();
      window.addEventListener("resize", () => this.renderer.resize());

      // Expose app handle cleanly for inspection/debugging if needed
      CA.app = this;
      requestAnimationFrame((ts) => this.loop(ts));
    }

    applySettings() {
      CA.audio.setSettings(this.save.settings);
      this.renderer.reducedMotion = !!this.save.settings.reducedMotion;
      this.ui.syncSettingsControls(this.save.settings);
    }

    startLevel(levelId, instant = false) {
      const levelDef = CA.LEVELS.find((l) => l.id === levelId) || CA.LEVELS[0];
      this.currentLevelId = levelDef.id;

      const launch = () => {
        this.sim = new CA.AlembicSimulation(levelDef);
        this.mode = "playing";
        this.renderer.hintTile = null;
        this.ui.closeAllModals();
        this.ui.showScreen("game");
        this.ui.initHUDForLevel(this.sim);

        if (this.save.settings.showTutorial && levelDef.tutorials && levelDef.tutorials.length > 0) {
          this.ui.showTutorial(levelDef.tutorials);
        } else {
          this.ui.hideTutorial();
        }
      };

      if (instant) {
        launch();
      } else {
        this.ui.runTransition(`Entering ${levelDef.name}...`, launch);
      }
    }

    pauseGame() {
      if (this.mode !== "playing") return;
      this.mode = "paused";
      this.ui.openModal("pause");
    }

    resumeGame() {
      if (this.mode !== "paused") return;
      this.ui.closeModal("pause");
      this.mode = "playing";
    }

    triggerHint() {
      if (!this.sim || this.mode !== "playing") return;
      const hint = this.sim.getHint();
      this.renderer.setHint(hint.x, hint.y);
      this.ui.showToast(`💡 ${hint.message}`, 4800);
      CA.audio.playNodeConnect();
    }

    bindCanvasInput() {
      this.canvas.addEventListener("mousemove", (e) => {
        this.renderer.mouseNorm.x = (e.clientX / window.innerWidth - 0.5) * 2;
        this.renderer.mouseNorm.y = (e.clientY / window.innerHeight - 0.5) * 2;
        if (this.sim && this.mode === "playing") {
          this.renderer.hoverTile = this.renderer.screenToTile(e.clientX, e.clientY);
        } else {
          this.renderer.hoverTile = null;
        }
      });

      this.canvas.addEventListener("pointerdown", (e) => {
        CA.audio.init();
        if (!this.sim || this.mode !== "playing") return;
        const pos = this.renderer.screenToTile(e.clientX, e.clientY);
        if (!pos) return;
        const delta = e.button === 2 ? -1 : 1;
        this.handleTileInteraction(pos.x, pos.y, delta);
      });

      this.canvas.addEventListener("contextmenu", (e) => {
        e.preventDefault();
      });
    }

    handleTileInteraction(x, y, delta = 1) {
      if (!this.sim || this.mode !== "playing") return;
      const action = this.sim.rotateTile(x, y, delta);
      if (!action) return;

      if (action === "rotate") CA.audio.playRotate();
      else if (action === "valve") {
        CA.audio.playValveToggle();
        const t = this.sim.getTile(x, y);
        this.ui.showToast(`Flow Valve set to ${Math.round(t.valveFlow * 100)}%`, 2000);
      } else if (action === "rail") {
        CA.audio.playRailShift();
        this.ui.showToast("Brass Rail track shifted!", 1800);
      }

      if (this.renderer.hintTile && this.renderer.hintTile.x === x && this.renderer.hintTile.y === y) {
        this.renderer.hintTile = null;
      }

      this.ui.updateHUD(this.sim);
    }

    bindKeyboard() {
      window.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
          if (this.mode === "playing") this.pauseGame();
          else if (this.mode === "paused") this.resumeGame();
        } else if ((e.key === "h" || e.key === "H") && this.mode === "playing") {
          this.triggerHint();
        } else if ((e.key === "r" || e.key === "R") && (this.mode === "playing" || this.mode === "paused")) {
          this.ui.closeAllModals();
          this.startLevel(this.currentLevelId, true);
        } else if (e.key === "m" || e.key === "M") {
          this.save.settings.muted = !this.save.settings.muted;
          this.applySettings();
          CA.writeSave(this.save);
        }
      });
    }

    handleLevelWon() {
      this.mode = "ended";
      CA.audio.playVictory();
      const stars = this.sim.getStars();

      // Celebration particle bursts over every flask
      for (const f of this.sim.flasks) {
        const fx = this.renderer.board.x + (f.x + 0.5) * this.renderer.board.tileSize;
        const fy = this.renderer.board.y + (f.y + 0.5) * this.renderer.board.tileSize;
        this.renderer.spawnBurst(fx, fy, f.elixirColor, 28);
      }
      if (this.sim.level.id === 5) {
        this.renderer.spawnBurst(this.renderer.width / 2, this.renderer.height / 2, "#ffd479", 48);
      }

      // Persist progression
      const prev = this.save.completedLevels[this.sim.level.id];
      if (!prev) {
        this.save.pearls = (this.save.pearls || 0) + this.sim.level.id;
      }
      this.save.completedLevels[this.sim.level.id] = {
        stars: Math.max(prev?.stars || 0, stars),
        purity: Math.max(prev?.purity || 0, Math.round(this.sim.purity)),
        bestTime: Math.max(prev?.bestTime || 0, Math.round(this.sim.tideRemaining)),
      };
      this.save.unlockedLevel = Math.min(
        CA.LEVELS.length,
        Math.max(this.save.unlockedLevel || 1, this.sim.level.id + 1)
      );
      CA.writeSave(this.save);
      this.ui.syncMenuSummary(this.save);

      setTimeout(() => {
        this.ui.showVictory(this.sim, stars);
      }, 650);
    }

    handleLevelLost() {
      this.mode = "ended";
      CA.audio.playGameOver();
      this.ui.showGameOver(this.sim.lossReason);
    }

    loop(ts) {
      const dt = this.lastTs ? Math.min(0.05, (ts - this.lastTs) / 1000) : 0.016;
      this.lastTs = ts;

      this.renderer.update(dt);

      if (this.sim && this.mode === "playing") {
        const { events } = this.sim.step(dt);
        for (const ev of events) {
          if (ev.type === "condense") {
            CA.audio.playCondenseDrop();
            if (Math.random() < 0.35) {
              this.renderer.spawnCondenseSparkle(ev.flask.x, ev.flask.y, ev.flask.elixirColor);
            }
          } else if (ev.type === "clash") {
            CA.audio.playClashWarning();
          } else if (ev.type === "overheat") {
            CA.audio.playOverheatWarning();
          } else if (ev.type === "gate_sealed") {
            this.ui.showToast("⚠ A Calcifying Tide Gate has sealed shut!", 3000);
          } else if (ev.type === "won") {
            this.handleLevelWon();
          } else if (ev.type === "lost") {
            this.handleLevelLost();
          }
        }

        this.hudAccum += dt;
        if (this.hudAccum >= 0.1) {
          this.hudAccum = 0;
          this.ui.updateHUD(this.sim);
        }
      }

      this.renderer.render(this.sim);
      requestAnimationFrame((nextTs) => this.loop(nextTs));
    }
  }

  window.addEventListener("DOMContentLoaded", () => {
    new CoralAlembicApp();
  });
})(window);
