/* ============================================================================
   JCB Tractor Transport — Procedural Web Audio Engine
   Zero external audio files · Safe autoplay unlock · Full mute control
   Sounds: tractor diesel engine, JCB hydraulics, dig crunch, soil fall,
           gear shift, dual-tone horn, signal chime, hydraulic tip,
           red-light alert, delivery & level-complete fanfares.
   ============================================================================ */
(function (root) {
  "use strict";

  class JCBAudio {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.musicMuted = false;
      this.unlocked = false;
      this.engineOsc = null;
      this.engineSub = null;
      this.engineFilter = null;
      this.engineGain = null;
      this.lfoOsc = null;
      this.lfoGain = null;
      this.engineRunning = false;
      this.noiseBuf = null;
      this.soilCooldown = 0;
      this.revBeepTimer = 0;
      this.collisionCooldown = 0;
      this.trafficPassCooldown = 0;
      this.musicTimer = null;
      this.musicStep = 0;
      this.musicPlaying = false;
    }

    setMuted(flag) {
      this.muted = Boolean(flag);
      if (this.muted) this.stopEngine();
    }

    setMusicMuted(flag) {
      this.musicMuted = Boolean(flag);
      if (this.musicMuted) this.stopMusic();
      else if (this.unlocked) this.startMusic();
    }

    isMuted() {
      return this.muted;
    }

    isMusicMuted() {
      return this.musicMuted;
    }

    unlock() {
      if (this.unlocked && this.ctx) {
        if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        if (!this.ctx) this.ctx = new AC();
        if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
        if (!this.noiseBuf && this.ctx) {
          const len = this.ctx.sampleRate * 0.6;
          this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
          const data = this.noiseBuf.getChannelData(0);
          for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        }
        this.unlocked = true;
      } catch (err) {
        // Audio unavailable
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

        osc.type = "sawtooth";
        osc.frequency.value = 42;
        sub.type = "triangle";
        sub.frequency.value = 21;
        filter.type = "lowpass";
        filter.frequency.value = 165;
        filter.Q.value = 2.0;

        lfo.type = "sine";
        lfo.frequency.value = 6.2;
        lfoGain.gain.value = 0.015;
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
        this.engineSub = sub;
        this.engineFilter = filter;
        this.engineGain = gain;
        this.lfoOsc = lfo;
        this.lfoGain = lfoGain;
        this.engineRunning = true;
      } catch (err) {
        this.engineRunning = false;
      }
    }

    startMusic() {
      if (this.musicMuted || !this.unlocked || !this.ctx || this.musicPlaying) return;
      this.musicPlaying = true;
      // Warm gentle folk-inspired pentatonic pluck loop (offline Web Audio, zero external files)
      const melody = [261.63, 293.66, 329.63, 392.00, 329.63, 293.66, 220.00, 261.63, 329.63, 392.00, 440.00, 392.00, 329.63, 293.66, 261.63, 0];
      const bass = [130.81, 0, 130.81, 0, 146.83, 0, 110.00, 0, 130.81, 0, 164.81, 0, 146.83, 0, 130.81, 0];
      this.musicTimer = window.setInterval(() => {
        if (this.musicMuted || !this.unlocked || !this.ctx || this.ctx.state !== "running") return;
        const i = this.musicStep % melody.length;
        this.musicStep += 1;
        const m = melody[i];
        const b = bass[i];
        if (m > 0) this._musicTone(m, 0.36, "triangle", 0.014);
        if (b > 0) this._musicTone(b, 0.55, "sine", 0.016);
      }, 460);
    }

    stopMusic() {
      this.musicPlaying = false;
      if (this.musicTimer) {
        window.clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
    }

    _musicTone(freq, dur, type, vol) {
      if (this.musicMuted || !this.unlocked || !this.ctx) return;
      try {
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type || "triangle";
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.0005, now);
        gain.gain.linearRampToValueAtTime(vol || 0.014, now + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0005, now + dur);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + dur + 0.02);
      } catch (err) {
        // Ignore audio errors
      }
    }

    playTrafficPass() {
      if (this.trafficPassCooldown > 0) return;
      this.trafficPassCooldown = 1.8;
      this._noise(0.32, 520, 0.016, 0.7);
    }

    dispose() {
      this.stopEngine();
      this.stopMusic();
      if (this.ctx) {
        this.ctx.close().catch(() => {});
        this.ctx = null;
      }
      this.unlocked = false;
    }

    updateEngine(rig, mode, dt) {
      if (this.soilCooldown > 0) this.soilCooldown -= dt;
      if (this.collisionCooldown > 0) this.collisionCooldown -= dt;
      if (this.trafficPassCooldown > 0) this.trafficPassCooldown -= dt;

      if (this.muted || !this.unlocked || !this.ctx) {
        if (this.engineRunning) this.stopEngine();
        return;
      }
      this.ensureEngine();
      if (!this.engineRunning) return;

      const now = this.ctx.currentTime;
      const isJcb = mode === "excavate";
      const speedNorm = Math.min(1, Math.abs(rig.speed) / 225);
      const baseFreq = isJcb ? 52 : 38 + speedNorm * 46 + rig.throttleLoad * 16;
      const targetVol = isJcb ? 0.022 : 0.026 + rig.throttleLoad * 0.028 + speedNorm * 0.018;

      this.engineOsc.frequency.setTargetAtTime(baseFreq, now, 0.08);
      this.engineSub.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.08);
      this.engineFilter.frequency.setTargetAtTime(isJcb ? 210 : 145 + speedNorm * 240, now, 0.09);
      this.lfoOsc.frequency.setTargetAtTime(isJcb ? 5.2 : 5.8 + speedNorm * 9.5, now, 0.1);
      this.engineGain.gain.setTargetAtTime(targetVol, now, 0.08);

      // Soft reverse beep warning
      if (!isJcb && rig.reversing && rig.speed < -6) {
        this.revBeepTimer -= dt;
        if (this.revBeepTimer <= 0) {
          this.revBeepTimer = 0.62;
          this._tone(880, 0.11, "sine", 0.032);
        }
      } else {
        this.revBeepTimer = 0.15;
      }
    }

    stopEngine() {
      if (!this.engineRunning) return;
      try {
        this.engineOsc.stop();
        this.engineSub.stop();
        this.lfoOsc.stop();
        this.engineOsc.disconnect();
        this.engineSub.disconnect();
        this.engineFilter.disconnect();
        this.engineGain.disconnect();
        this.lfoOsc.disconnect();
        this.lfoGain.disconnect();
      } catch (err) {
        // Ignore already stopped
      }
      this.engineRunning = false;
    }

    _tone(freq, dur, type, vol, slideTo) {
      if (this.muted || !this.unlocked || !this.ctx) return;
      try {
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type || "sine";
        osc.frequency.setValueAtTime(freq, now);
        if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
        gain.gain.setValueAtTime(vol || 0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + dur + 0.02);
      } catch (err) {
        // Ignore audio errors
      }
    }

    _noise(dur, freq, vol, q) {
      if (this.muted || !this.unlocked || !this.ctx || !this.noiseBuf) return;
      try {
        const now = this.ctx.currentTime;
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuf;
        const filter = this.ctx.createBiquadFilter();
        filter.type = "bandpass";
        filter.frequency.value = freq || 420;
        filter.Q.value = q || 0.9;
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(vol || 0.05, now);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        src.start(now);
        src.stop(now + dur + 0.02);
      } catch (err) {
        // Ignore
      }
    }

    playDig() {
      this._noise(0.32, 240, 0.09, 1.1);
      this._tone(115, 0.24, "sawtooth", 0.045, 72);
    }

    playSoilFall() {
      if (this.soilCooldown > 0) return;
      this.soilCooldown = 0.22;
      this._noise(0.22, 680, 0.045, 0.6);
    }

    playHydraulic() {
      this._tone(160, 0.55, "triangle", 0.045, 290);
      this._noise(0.45, 1100, 0.02, 2.0);
    }

    playGearShift() {
      this._tone(190, 0.05, "square", 0.022, 120);
    }

    playHorn() {
      this._tone(392, 0.22, "sawtooth", 0.036);
      this._tone(494, 0.22, "sawtooth", 0.032);
    }

    playSignalChime(state) {
      if (state === "green") this._tone(660, 0.14, "sine", 0.035, 780);
      else if (state === "yellow") this._tone(494, 0.14, "sine", 0.028);
    }

    playCollision() {
      if (this.collisionCooldown > 0) return;
      this.collisionCooldown = 0.35;
      this._noise(0.18, 190, 0.11, 0.8);
      this._tone(92, 0.18, "sawtooth", 0.075, 42);
    }

    playViolation() {
      this._tone(310, 0.18, "sawtooth", 0.055, 220);
      setTimeout(() => this._tone(240, 0.24, "sawtooth", 0.055, 175), 140);
    }

    playDeliveryComplete() {
      const notes = [523.25, 659.25, 783.99];
      notes.forEach((f, idx) => setTimeout(() => this._tone(f, 0.22, "triangle", 0.065), idx * 95));
    }

    playLevelComplete() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, idx) => setTimeout(() => this._tone(f, 0.32, "triangle", 0.075), idx * 115));
    }
  }

  root.JCBAudio = JCBAudio;
})(window);
