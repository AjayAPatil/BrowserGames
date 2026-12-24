/* ============================================================================
   Tractor Trolley Parking — Procedural Web Audio Engine
   Zero external audio files · Respects mute toggle & autoplay unlock rules
   ============================================================================ */
(function (root) {
  "use strict";

  class TractorAudio {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.unlocked = false;

      // Continuous diesel engine nodes
      this.engineOsc = null;
      this.engineSubOsc = null;
      this.engineFilter = null;
      this.engineGain = null;
      this.lfoOsc = null;
      this.lfoGain = null;
      this.engineRunning = false;

      // Reverse warning beeper timing
      this.revBeepTimer = 0;
      this.brakeCooldown = 0;
      this.jackknifeCooldown = 0;
      this.collisionCooldown = 0;
    }

    setMuted(flag) {
      this.muted = Boolean(flag);
      if (this.muted) {
        this.stopEngine();
      }
    }

    isMuted() {
      return this.muted;
    }

    unlock() {
      if (this.unlocked && this.ctx) {
        if (this.ctx.state === "suspended") {
          this.ctx.resume().catch(() => {});
        }
        return;
      }
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      try {
        if (!this.ctx) {
          this.ctx = new AudioCtx();
        }
        if (this.ctx.state === "suspended") {
          this.ctx.resume().catch(() => {});
        }
        this.unlocked = true;
      } catch (err) {
        // Ignore gracefully
      }
    }

    ensureEngine() {
      if (this.muted || !this.ctx || !this.unlocked || this.engineRunning) return;
      try {
        const ctx = this.ctx;
        const osc = ctx.createOscillator();
        const sub = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();

        // Diesel tractor chug: sawtooth + sub-square through warm low-pass
        osc.type = "sawtooth";
        osc.frequency.value = 44;
        sub.type = "triangle";
        sub.frequency.value = 22;

        filter.type = "lowpass";
        filter.frequency.value = 175;
        filter.Q.value = 2.2;

        // Rhythmic chug LFO
        lfo.type = "sine";
        lfo.frequency.value = 6.5;
        lfoGain.gain.value = 0.018;

        gain.gain.value = 0.0001;

        osc.connect(filter);
        sub.connect(filter);
        filter.connect(gain);
        lfo.connect(lfoGain);
        lfoGain.connect(gain.gain);
        gain.connect(ctx.destination);

        osc.start();
        sub.start();
        lfo.start();

        this.engineOsc = osc;
        this.engineSubOsc = sub;
        this.engineFilter = filter;
        this.engineGain = gain;
        this.lfoOsc = lfo;
        this.lfoGain = lfoGain;
        this.engineRunning = true;
      } catch (err) {
        this.engineRunning = false;
      }
    }

    updateEngine(rig, active, dt) {
      if (this.brakeCooldown > 0) this.brakeCooldown -= dt;
      if (this.jackknifeCooldown > 0) this.jackknifeCooldown -= dt;
      if (this.collisionCooldown > 0) this.collisionCooldown -= dt;

      if (!active || this.muted || !this.ctx || !this.unlocked) {
        this.stopEngine();
        return;
      }

      this.ensureEngine();
      if (!this.engineRunning) return;

      const ctx = this.ctx;
      const now = ctx.currentTime;
      const speedNorm = Math.min(1, Math.abs(rig.speed) / 180);
      const load = rig.throttleLoad || 0;

      const baseFreq = 40 + speedNorm * 46 + load * 14;
      const cutoff = 155 + speedNorm * 220 + load * 110;
      const chugHz = 5.5 + speedNorm * 11.5 + load * 3;
      const vol = 0.022 + speedNorm * 0.032 + load * 0.018;

      this.engineOsc.frequency.setTargetAtTime(baseFreq, now, 0.08);
      this.engineSubOsc.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.08);
      this.engineFilter.frequency.setTargetAtTime(cutoff, now, 0.08);
      this.lfoOsc.frequency.setTargetAtTime(chugHz, now, 0.08);
      this.engineGain.gain.setTargetAtTime(vol, now, 0.08);

      // Reverse warning beeper
      if (rig.reversing && rig.speed < -5) {
        this.revBeepTimer -= dt;
        if (this.revBeepTimer <= 0) {
          this.revBeepTimer = 0.62;
          this.playBeep(880, 0.14, 0.06, "sine");
        }
      } else {
        this.revBeepTimer = 0.15;
      }

      // Subtle brake hiss when braking at speed
      if (rig.braking && Math.abs(rig.speed) > 45 && this.brakeCooldown <= 0) {
        this.brakeCooldown = 0.55;
        this.playNoiseBurst(0.14, 1800, 0.045);
      }

      // Subtle jackknife warning chirp
      if (rig.jackknifeWarn && Math.abs(rig.speed) > 8 && this.jackknifeCooldown <= 0) {
        this.jackknifeCooldown = 0.85;
        this.playBeep(520, 0.09, 0.04, "triangle");
      }
    }

    stopEngine() {
      if (!this.engineRunning) return;
      try {
        const now = this.ctx ? this.ctx.currentTime : 0;
        if (this.engineGain && this.ctx) {
          this.engineGain.gain.setTargetAtTime(0.0001, now, 0.04);
        }
        const nodes = [this.engineOsc, this.engineSubOsc, this.lfoOsc];
        setTimeout(() => {
          nodes.forEach((n) => {
            try { if (n) { n.stop(); n.disconnect(); } } catch (e) {}
          });
          try { if (this.engineFilter) this.engineFilter.disconnect(); } catch (e) {}
          try { if (this.engineGain) this.engineGain.disconnect(); } catch (e) {}
          try { if (this.lfoGain) this.lfoGain.disconnect(); } catch (e) {}
        }, 90);
      } catch (e) {}
      this.engineRunning = false;
      this.engineOsc = this.engineSubOsc = this.engineFilter = this.engineGain = this.lfoOsc = this.lfoGain = null;
    }

    playBeep(freq, dur, vol, type = "sine") {
      if (this.muted || !this.ctx || !this.unlocked) return;
      try {
        const ctx = this.ctx;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(vol, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + dur + 0.02);
      } catch (e) {}
    }

    playNoiseBurst(dur, filterFreq, vol) {
      if (this.muted || !this.ctx || !this.unlocked) return;
      try {
        const ctx = this.ctx;
        const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * dur));
        const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < sampleCount; i++) {
          data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
        }
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        const filter = ctx.createBiquadFilter();
        filter.type = "bandpass";
        filter.frequency.value = filterFreq;
        const gain = ctx.createGain();
        gain.gain.value = vol;
        src.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        src.start();
      } catch (e) {}
    }

    playCollision(intensity = 0.5, isTrolley = false) {
      if (this.muted || !this.ctx || !this.unlocked || this.collisionCooldown > 0) return;
      this.collisionCooldown = 0.22;
      const vol = Math.min(0.22, 0.08 + intensity * 0.14);
      const baseFreq = isTrolley ? 135 : 95;
      try {
        const ctx = this.ctx;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(baseFreq, now);
        osc.frequency.exponentialRampToValueAtTime(34, now + 0.18);
        gain.gain.setValueAtTime(vol, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.22);
        this.playNoiseBurst(0.11, isTrolley ? 420 : 280, vol * 0.65);
      } catch (e) {}
    }

    playHoldTick() {
      this.playBeep(660, 0.07, 0.05, "sine");
    }

    playComplete() {
      if (this.muted || !this.ctx || !this.unlocked) return;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, i) => {
        setTimeout(() => this.playBeep(f, 0.28, 0.09, "triangle"), i * 105);
      });
    }

    playClick() {
      this.playBeep(440, 0.045, 0.04, "sine");
    }
  }

  root.TTPAudio = TractorAudio;
})(typeof window !== "undefined" ? window : globalThis);
