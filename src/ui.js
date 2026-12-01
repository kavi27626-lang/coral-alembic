(function (global) {
  "use strict";

  const CA = (global.CoralAlembic = global.CoralAlembic || {});

  class GameUI {
    constructor(handlers) {
      this.h = handlers;
      this.toastTimer = null;
      this.tutorialIdx = 0;
      this.currentTutorials = [];

      // Screen elements
      this.screens = {
        menu: document.getElementById("screen-menu"),
        levels: document.getElementById("screen-levels"),
        game: document.getElementById("screen-game"),
      };

      // Modals
      this.modals = {
        pause: document.getElementById("modal-pause"),
        settings: document.getElementById("modal-settings"),
        credits: document.getElementById("modal-credits"),
        victory: document.getElementById("modal-victory"),
        gameover: document.getElementById("modal-gameover"),
      };

      this.bindEvents();
    }

    bindEvents() {
      const click = (id, fn) => {
        const el = document.getElementById(id);
        if (el) el.addEventListener("click", fn);
      };

      // Main Menu
      click("btn-start-game", () => this.h.onStartContinue());
      click("btn-level-select", () => this.h.onShowLevels());
      click("btn-settings", () => this.openModal("settings"));
      click("btn-credits", () => this.openModal("credits"));

      // Level Select
      click("btn-levels-back", () => this.h.onShowMenu());

      // HUD
      click("btn-hint", () => this.h.onHint());
      click("btn-restart", () => this.h.onRestart());
      click("btn-mute-quick", () => this.h.onToggleMute());
      click("btn-pause", () => this.h.onPause());

      // Tutorial
      click("btn-tutorial-close", () => this.hideTutorial());
      click("btn-tutorial-prev", () => this.stepTutorial(-1));
      click("btn-tutorial-next", () => this.stepTutorial(1));

      // Pause Modal
      click("btn-resume", () => this.h.onResume());
      click("btn-pause-restart", () => {
        this.closeAllModals();
        this.h.onRestart();
      });
      click("btn-pause-settings", () => this.openModal("settings"));
      click("btn-pause-levels", () => {
        this.closeAllModals();
        this.h.onShowLevels();
      });
      click("btn-pause-menu", () => {
        this.closeAllModals();
        this.h.onShowMenu();
      });

      // Settings Modal
      const musicRange = document.getElementById("setting-music");
      const sfxRange = document.getElementById("setting-sfx");
      const tutCheck = document.getElementById("setting-tutorial");
      const motionCheck = document.getElementById("setting-reduced-motion");

      const pushSettings = () => {
        this.h.onUpdateSettings({
          musicVolume: Number(musicRange.value) / 100,
          sfxVolume: Number(sfxRange.value) / 100,
          showTutorial: tutCheck.checked,
          reducedMotion: motionCheck.checked,
        });
      };

      musicRange.addEventListener("input", pushSettings);
      sfxRange.addEventListener("input", pushSettings);
      tutCheck.addEventListener("change", pushSettings);
      motionCheck.addEventListener("change", pushSettings);

      click("btn-settings-close", () => this.closeModal("settings"));
      click("btn-settings-done", () => this.closeModal("settings"));
      click("btn-reset-progress", () => {
        this.h.onResetProgress();
        this.showToast("Saved progress has been reset.");
      });

      // Credits Modal
      click("btn-credits-close", () => this.closeModal("credits"));
      click("btn-credits-ok", () => this.closeModal("credits"));

      // Victory Modal
      click("btn-victory-replay", () => {
        this.closeAllModals();
        this.h.onRestart();
      });
      click("btn-victory-levels", () => {
        this.closeAllModals();
        this.h.onShowLevels();
      });
      click("btn-victory-next", () => {
        this.closeAllModals();
        this.h.onNextLevel();
      });

      // Game Over Modal
      click("btn-gameover-retry", () => {
        this.closeAllModals();
        this.h.onRestart();
      });
      click("btn-gameover-levels", () => {
        this.closeAllModals();
        this.h.onShowLevels();
      });
      click("btn-gameover-menu", () => {
        this.closeAllModals();
        this.h.onShowMenu();
      });
    }

    showScreen(name) {
      Object.entries(this.screens).forEach(([k, el]) => {
        el.classList.toggle("active", k === name);
      });
    }

    openModal(name) {
      if (this.modals[name]) {
        this.modals[name].classList.remove("hidden");
      }
    }

    closeModal(name) {
      if (this.modals[name]) {
        this.modals[name].classList.add("hidden");
      }
    }

    closeAllModals() {
      Object.values(this.modals).forEach((m) => m.classList.add("hidden"));
    }

    syncMenuSummary(save) {
      const totalStars = Object.values(save.completedLevels).reduce((acc, c) => acc + (c.stars || 0), 0);
      const completedCount = Object.keys(save.completedLevels).length;
      const startLabel = document.getElementById("btn-start-label");
      startLabel.textContent =
        completedCount > 0 ? `Continue (Level ${Math.min(5, save.unlockedLevel)})` : "Start Journey";

      const footer = document.getElementById("menu-progress-summary");
      footer.innerHTML = `
        <span>★ ${totalStars} / 15 Stars</span>
        <span>✦ ${save.pearls || 0} Pearls</span>
        <span>◈ ${completedCount} / 5 Sanctuaries</span>
      `;
    }

    syncSettingsControls(settings) {
      document.getElementById("setting-music").value = Math.round(settings.musicVolume * 100);
      document.getElementById("setting-sfx").value = Math.round(settings.sfxVolume * 100);
      document.getElementById("setting-tutorial").checked = !!settings.showTutorial;
      document.getElementById("setting-reduced-motion").checked = !!settings.reducedMotion;
      document.getElementById("hud-audio-icon").textContent = settings.muted ? "🔇" : "🔊";
    }

    renderLevelSelect(levels, save) {
      const grid = document.getElementById("levels-grid");
      grid.innerHTML = "";
      levels.forEach((lvl) => {
        const unlocked = lvl.id <= save.unlockedLevel;
        const record = save.completedLevels[lvl.id];
        const stars = record ? record.stars : 0;
        const starStr = "★".repeat(stars) + "☆".repeat(3 - stars);

        const card = document.createElement("button");
        card.className = `level-card ${unlocked ? "" : "locked"}`;
        card.disabled = !unlocked;
        card.innerHTML = `
          <div class="level-card-top">
            <span class="level-num">Level ${lvl.id} • ${lvl.difficulty}</span>
            <span class="level-stars">${unlocked ? starStr : "🔒"}</span>
          </div>
          <h3>${lvl.name}</h3>
          <p>${lvl.description}</p>
          <div class="level-meta">
            <span>Tide: ${CA.formatTime(lvl.tideLimit)}</span>
            <span>${record ? `Best Purity: ${Math.round(record.purity)}%` : unlocked ? "Ready" : "Locked"}</span>
          </div>
        `;
        if (unlocked) {
          card.addEventListener("click", () => this.h.onSelectLevel(lvl.id));
        }
        grid.appendChild(card);
      });
    }

    initHUDForLevel(sim) {
      document.getElementById("hud-level-badge").textContent = `Level ${sim.level.id}`;
      document.getElementById("hud-level-title").textContent = sim.level.name;
      this.updateHUD(sim);
    }

    updateHUD(sim) {
      document.getElementById("hud-network-status").textContent = sim.networkSummary;

      const tideEl = document.getElementById("hud-tide-timer");
      tideEl.textContent = CA.formatTime(sim.tideRemaining);
      tideEl.className =
        "metric-value " +
        (sim.tideRemaining <= 20 ? "status-danger" : sim.tideRemaining <= 45 ? "status-warn" : "");

      const maxTemp = sim.flasks.reduce((m, f) => Math.max(m, f.flaskTemp), 28);
      const tempEl = document.getElementById("hud-temp-value");
      tempEl.textContent = `${Math.round(maxTemp)}°C`;
      tempEl.className =
        "metric-value " + (maxTemp >= 82 ? "status-danger" : maxTemp >= 68 ? "status-warn" : "status-ok");

      const purityEl = document.getElementById("hud-purity-value");
      purityEl.textContent = `${Math.round(sim.purity)}%`;
      purityEl.className =
        "metric-value " + (sim.purity >= 85 ? "status-ok" : sim.purity >= 60 ? "status-warn" : "status-danger");

      const chargeEl = document.getElementById("hud-charge-status");
      if (sim.clashingPairs.length > 0) {
        chargeEl.textContent = "Clash!";
        chargeEl.className = "metric-value status-danger";
      } else {
        chargeEl.textContent = "Stable";
        chargeEl.className = "metric-value status-ok";
      }

      // Render Flask Pills
      const list = document.getElementById("hud-flasks-list");
      list.innerHTML = sim.flasks
        .map((f) => {
          const tempState = f.overheated ? "HOT!" : `${Math.round(f.flaskTemp)}°C`;
          const tempBarCol = f.overheated ? "#ff5b6e" : f.flaskTemp > 68 ? "#ffb347" : "#46f0b0";
          return `
            <div class="flask-pill">
              <span class="flask-pill-swatch" style="background:${f.elixirColor}; color:${f.elixirColor};"></span>
              <div class="flask-pill-bars">
                <div class="flask-pill-head">
                  <span>${f.flaskName}</span>
                  <span>${Math.round(f.fill)}% • ${tempState}</span>
                </div>
                <div class="mini-bar">
                  <div class="mini-bar-fill" style="width:${Math.min(100, f.fill)}%; background:${f.elixirColor};"></div>
                </div>
                <div class="mini-bar">
                  <div class="mini-bar-fill" style="width:${Math.min(100, f.flaskTemp)}%; background:${tempBarCol};"></div>
                </div>
              </div>
            </div>
          `;
        })
        .join("");
    }

    showTutorial(tutorials) {
      if (!tutorials || tutorials.length === 0) {
        this.hideTutorial();
        return;
      }
      this.currentTutorials = tutorials;
      this.tutorialIdx = 0;
      document.getElementById("tutorial-card").classList.remove("hidden");
      this.renderTutorialStep();
    }

    hideTutorial() {
      document.getElementById("tutorial-card").classList.add("hidden");
    }

    stepTutorial(dir) {
      if (dir > 0 && this.tutorialIdx >= this.currentTutorials.length - 1) {
        this.hideTutorial();
        return;
      }
      this.tutorialIdx = Math.max(0, Math.min(this.currentTutorials.length - 1, this.tutorialIdx + dir));
      this.renderTutorialStep();
    }

    renderTutorialStep() {
      document.getElementById("tutorial-text").textContent = this.currentTutorials[this.tutorialIdx];
      document.getElementById("tutorial-step-count").textContent = `${this.tutorialIdx + 1} / ${this.currentTutorials.length}`;
      document.getElementById("btn-tutorial-prev").disabled = this.tutorialIdx === 0;
      document.getElementById("btn-tutorial-next").textContent =
        this.tutorialIdx >= this.currentTutorials.length - 1 ? "Got It" : "Next";
    }

    showToast(msg, duration = 4200) {
      const toast = document.getElementById("hud-toast");
      toast.textContent = msg;
      toast.classList.remove("hidden");
      clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => {
        toast.classList.add("hidden");
      }, duration);
    }

    showVictory(sim, stars) {
      const isFinal = sim.level.id === 5;
      document.getElementById("victory-eyebrow").textContent = isFinal
        ? "Grand Alchemy Complete"
        : "Elixir Synthesized";
      document.getElementById("victory-title").textContent = isFinal
        ? "The Pure Coral Elixir!"
        : `${sim.level.name} Cleared!`;

      document.getElementById("victory-elixir-name").textContent = sim.level.elixir.name;
      document.getElementById("victory-elixir-desc").textContent = sim.level.elixir.desc;
      document.getElementById("victory-vial-liquid").style.background = `linear-gradient(180deg, ${sim.level.elixir.color}, #167a9e)`;

      document.getElementById("victory-stars").textContent = "★".repeat(stars) + "☆".repeat(3 - stars);
      document.getElementById("victory-purity").textContent = `${Math.round(sim.purity)}%`;
      document.getElementById("victory-time").textContent = CA.formatTime(sim.tideRemaining);
      document.getElementById("victory-reward").textContent = sim.level.reward;

      const nextBtn = document.getElementById("btn-victory-next");
      if (isFinal) {
        nextBtn.textContent = "Return to Main Menu ✦";
      } else {
        nextBtn.textContent = `Next: Level ${sim.level.id + 1} ➔`;
      }

      this.openModal("victory");
    }

    showGameOver(reason) {
      document.getElementById("gameover-reason").textContent = reason;
      this.openModal("gameover");
    }

    runTransition(text, midCallback) {
      const curtain = document.getElementById("transition-curtain");
      document.getElementById("transition-text").textContent = text;
      curtain.classList.remove("hidden", "fade-out");
      setTimeout(() => {
        midCallback();
        curtain.classList.add("fade-out");
        setTimeout(() => {
          curtain.classList.add("hidden");
        }, 360);
      }, 280);
    }
  }

  CA.GameUI = GameUI;
})(window);
