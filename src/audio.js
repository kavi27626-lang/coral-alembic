(function (global) {
  "use strict";

  const CA = (global.CoralAlembic = global.CoralAlembic || {});

  class UnderwaterAudio {
    constructor() {
      this.ctx = null;
      this.musicGain = null;
      this.sfxGain = null;
      this.masterGain = null;
      this.musicTimer = null;
      this.droneOscs = [];
      this.started = false;
      this.musicVolume = 0.55;
      this.sfxVolume = 0.75;
      this.muted = false;
      this.lastOverheatBeep = 0;
      this.lastClashBeep = 0;
      this.lastDropBeep = 0;
      // Peaceful D-minor / Dorian underwater pentatonic frequencies
      this.scale = [293.66, 329.63, 349.23, 440.0, 523.25, 587.33, 659.25, 880.0];
      this.stepIndex = 0;
    }

    init() {
      if (this.ctx) {
        if (this.ctx.state === "suspended") {
          this.ctx.resume().catch(() => {});
        }
        return;
      }
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.applyVolumes();
      this.startAmbientMusic();
    }

    applyVolumes() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const m = this.muted ? 0 : this.musicVolume;
      const s = this.muted ? 0 : this.sfxVolume;
      this.musicGain.gain.setTargetAtTime(m * 0.35, now, 0.08);
      this.sfxGain.gain.setTargetAtTime(s * 0.55, now, 0.05);
    }

    setSettings({ musicVolume, sfxVolume, muted }) {
      if (typeof musicVolume === "number") this.musicVolume = musicVolume;
      if (typeof sfxVolume === "number") this.sfxVolume = sfxVolume;
      if (typeof muted === "boolean") this.muted = muted;
      this.applyVolumes();
    }

    startAmbientMusic() {
      if (!this.ctx || this.started) return;
      this.started = true;

      // Soft filtered deep-water pad drone
      const padFreqs = [73.42, 110.0, 146.83];
      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 340;
      filter.connect(this.musicGain);

      padFreqs.forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = i === 0 ? "sine" : "triangle";
        osc.frequency.value = freq;
        g.gain.value = i === 0 ? 0.18 : 0.08;
        osc.connect(g);
        g.connect(filter);
        osc.start();
        this.droneOscs.push(osc);
      });

      // Gentle generative underwater marimba / harp notes
      const pattern = [0, 2, 4, 3, 5, 4, 2, 1];
      this.musicTimer = global.setInterval(() => {
        if (!this.ctx || this.ctx.state !== "running" || this.muted || this.musicVolume <= 0.01) {
          return;
        }
        const idx = pattern[this.stepIndex % pattern.length];
        const octaveShift = this.stepIndex % 16 >= 8 ? 1 : 0;
        const freq = this.scale[Math.min(this.scale.length - 1, idx + octaveShift)];
        this.playHarpNote(freq, 0.14);
        this.stepIndex++;
      }, 1150);
    }

    playHarpNote(freq, volume = 0.15) {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();

      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);

      filter.type = "lowpass";
      filter.frequency.setValueAtTime(1600, now);
      filter.frequency.exponentialRampToValueAtTime(420, now + 1.8);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 2.2);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);

      osc.start(now);
      osc.stop(now + 2.3);
    }

    playRotate() {
      this.init();
      if (!this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.09);
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.12);
    }

    playRailShift() {
      this.init();
      if (!this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.linearRampToValueAtTime(280, now + 0.12);

      const filter = this.ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 620;

      g.gain.setValueAtTime(0.16, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.16);
    }

    playValveToggle() {
      this.init();
      if (!this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(640, now);
      osc.frequency.exponentialRampToValueAtTime(290, now + 0.1);
      g.gain.setValueAtTime(0.17, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.13);
    }

    playNodeConnect() {
      this.init();
      if (!this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      [523.25, 659.25].forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(f, now + idx * 0.06);
        g.gain.setValueAtTime(0.14, now + idx * 0.06);
        g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.3);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(now + idx * 0.06);
        osc.stop(now + idx * 0.06 + 0.32);
      });
    }

    playCondenseDrop() {
      if (!this.ctx || this.muted) return;
      const perfNow = performance.now();
      if (perfNow - this.lastDropBeep < 700) return;
      this.lastDropBeep = perfNow;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      const base = 760 + Math.random() * 240;
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.exponentialRampToValueAtTime(base * 1.45, now + 0.09);
      g.gain.setValueAtTime(0.09, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.12);
    }

    playClashWarning() {
      if (!this.ctx || this.muted) return;
      const perfNow = performance.now();
      if (perfNow - this.lastClashBeep < 1400) return;
      this.lastClashBeep = perfNow;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.linearRampToValueAtTime(125, now + 0.22);
      g.gain.setValueAtTime(0.11, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.25);
    }

    playOverheatWarning() {
      if (!this.ctx || this.muted) return;
      const perfNow = performance.now();
      if (perfNow - this.lastOverheatBeep < 1600) return;
      this.lastOverheatBeep = perfNow;

      const now = this.ctx.currentTime;
      [440, 392].forEach((f, i) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(f, now + i * 0.12);
        g.gain.setValueAtTime(0.12, now + i * 0.12);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.12 + 0.14);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(now + i * 0.12);
        osc.stop(now + i * 0.12 + 0.15);
      });
    }

    playVictory() {
      this.init();
      if (!this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      const notes = [440, 523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = "sine";
        const t = now + idx * 0.09;
        osc.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.2, t + 0.03);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.68);
      });
    }

    playGameOver() {
      this.init();
      if (!this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      const notes = [329.63, 293.66, 220.0];
      notes.forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = "triangle";
        const t = now + idx * 0.18;
        osc.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.16, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.48);
      });
    }
  }

  CA.audio = new UnderwaterAudio();
})(window);
