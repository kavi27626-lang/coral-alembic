(function (global) {
  "use strict";

  const CA = (global.CoralAlembic = global.CoralAlembic || {});

  const STORAGE_KEY = "coral_alembic_save_v1";

  // Bitmasks for tile ports: N=1, E=2, S=4, W=8
  CA.DIR = {
    N: 0,
    E: 1,
    S: 2,
    W: 3,
  };

  CA.DX = [0, 1, 0, -1];
  CA.DY = [-1, 0, 1, 0];
  CA.OPPOSITE = [2, 3, 0, 1];

  CA.CHARGES = {
    none: { id: "none", label: "Neutral", color: "#3df5e6", glow: "rgba(61, 245, 230, 0.5)" },
    azure: { id: "azure", label: "Azure", color: "#38d9ff", glow: "rgba(56, 217, 255, 0.7)" },
    amethyst: { id: "amethyst", label: "Amethyst", color: "#cb7dff", glow: "rgba(203, 125, 255, 0.7)" },
    amber: { id: "amber", label: "Amber", color: "#ffc95c", glow: "rgba(255, 201, 92, 0.7)" },
  };

  // Base port directions for each pipe shape at rotation 0
  // For overpass, horizontal (E-W) and vertical (N-S) are electrically/fluidically isolated!
  CA.BASE_PORTS = {
    empty: [],
    rock: [],
    straight: [0, 2],       // N-S
    elbow: [0, 1],          // N-E
    tee: [0, 1, 3],         // N-E-W
    cross: [0, 1, 2, 3],    // all connected together
    overpass: [0, 1, 2, 3], // isolated N-S vs E-W
    source: [1],            // rotated per level
    flask: [3],             // rotated per level
    condenser: [0, 2],      // cooling coil along straight
    valve: [0, 2],          // throttle valve along straight
    node: [0, 1, 2, 3],     // charged crystal relay
    tide_gate: [0, 2],      // calcifying barrier across straight
    rail: [1],              // special handled dynamically by rail positions
    vent: [0, 2],           // thermal overflow sink
  };

  CA.DEFAULT_SAVE = {
    unlockedLevel: 1,
    completedLevels: {}, // levelId -> { stars, purity, bestTime }
    pearls: 0,
    tutorialSeen: false,
    settings: {
      musicVolume: 0.55,
      sfxVolume: 0.75,
      showTutorial: true,
      reducedMotion: false,
      muted: false,
    },
  };

  CA.loadSave = function () {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredCloneCompat(CA.DEFAULT_SAVE);
      const parsed = JSON.parse(raw);
      return {
        ...structuredCloneCompat(CA.DEFAULT_SAVE),
        ...parsed,
        settings: {
          ...CA.DEFAULT_SAVE.settings,
          ...(parsed.settings || {}),
        },
        completedLevels: { ...(parsed.completedLevels || {}) },
      };
    } catch (_) {
      return structuredCloneCompat(CA.DEFAULT_SAVE);
    }
  };

  CA.writeSave = function (save) {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
    } catch (_) {
      // Ignore storage quota errors in restricted modes
    }
  };

  CA.resetSave = function () {
    const fresh = structuredCloneCompat(CA.DEFAULT_SAVE);
    CA.writeSave(fresh);
    return fresh;
  };

  function structuredCloneCompat(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  CA.rotateDir = function (dir, rot) {
    return (dir + (rot % 4) + 4) % 4;
  };

  CA.getTilePorts = function (tile) {
    if (!tile) return [];
    if (tile.ports && Array.isArray(tile.ports)) {
      return tile.ports.slice();
    }
    const base = CA.BASE_PORTS[tile.kind] || [];
    return base.map((d) => CA.rotateDir(d, tile.rot || 0));
  };

  CA.formatTime = function (sec) {
    const clamped = Math.max(0, Math.ceil(sec));
    const m = Math.floor(clamped / 60);
    const s = clamped % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };
})(window);
