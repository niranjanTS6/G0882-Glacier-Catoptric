(function (global) {
  'use strict';

  class SoundManager {
    constructor() {
      this.ctx = null;
      this.enabled = true;
      this.lastTickTime = 0;
    }

    init() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    setEnabled(enabled) {
      this.enabled = !!enabled;
    }

    playTone(freq, duration, type = 'sine', gainVal = 0.08, slideTo = null) {
      if (!this.enabled) return;
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
      }
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(gainVal, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playTiltTick() {
      const now = performance.now();
      if (now - this.lastTickTime < 75) return;
      this.lastTickTime = now;
      this.playTone(540, 0.045, 'triangle', 0.035, 600);
    }

    playSelect() {
      this.playTone(480, 0.07, 'sine', 0.05, 620);
    }

    playSnap() {
      this.playTone(330, 0.11, 'sine', 0.08, 660);
      setTimeout(() => this.playTone(880, 0.14, 'triangle', 0.05), 55);
    }

    playRepel() {
      this.playTone(170, 0.18, 'sawtooth', 0.06, 95);
    }

    playBridgeLock() {
      this.playTone(392, 0.14, 'triangle', 0.07);
      setTimeout(() => this.playTone(523.25, 0.18, 'triangle', 0.07), 80);
      setTimeout(() => this.playTone(659.25, 0.24, 'sine', 0.07), 160);
    }

    playReceiverHit() {
      this.playTone(698.46, 0.12, 'sine', 0.05, 784);
    }

    playReceiverActivated() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
        setTimeout(() => this.playTone(f, 0.28, 'sine', 0.08), idx * 75);
      });
    }

    playWarning() {
      this.playTone(280, 0.18, 'sawtooth', 0.045, 220);
    }

    playDamage() {
      this.playTone(130, 0.26, 'sawtooth', 0.09, 65);
    }

    playWin() {
      [440, 554.37, 659.25, 880, 1108.73].forEach((f, i) => {
        setTimeout(() => this.playTone(f, 0.35, 'triangle', 0.08), i * 95);
      });
    }

    playLose() {
      [330, 277.18, 220, 164.81].forEach((f, i) => {
        setTimeout(() => this.playTone(f, 0.3, 'sawtooth', 0.06), i * 110);
      });
    }
  }

  global.GC = global.GC || {};
  global.GC.Audio = new SoundManager();
})(window);
