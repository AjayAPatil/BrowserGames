/* ============================================================================
   Racing – Ultimate Vehicle Adventure — Web Audio Synthesizer
   Vehicle-specific engine sounds, braking screech, collision thuds, speed bump,
   boost whoosh, ambulance chirp, finish fanfare, and optional ambient wind.
   Strictly respects browser autoplay rules.
   ============================================================================ */
(function (global) {
  "use strict";

  let ctx = null;
  let masterGain = null;
  let engineOsc = null;
  let engineOsc2 = null;
  let engineGain = null;
  let engineFilter = null;
  let ambientSource = null;
  let ambientGain = null;
  let noiseBuffer = null;

  let soundEnabled = true;
  let engineEnabled = true;
  let ambientEnabled = true;
  let isUnlocked = false;
  let isPlaying = false;
  let activeSoundType = "car";
  let lastBrakeSound = 0;

  function ensureContext() {
    if (ctx) return ctx;
    const AudioCtx = global.AudioContext || global.webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = soundEnabled ? 0.55 : 0;
      masterGain.connect(ctx.destination);

      // Build reusable white noise buffer for tire screech / ambient wind / crashes
      const bufSize = ctx.sampleRate * 1.5;
      noiseBuffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      return ctx;
    } catch (_err) {
      return null;
    }
  }

  function unlock() {
    const c = ensureContext();
    if (!c) return;
    if (c.state === "suspended") {
      c.resume().catch(() => {});
    }
    isUnlocked = true;
  }

  function getProfile(soundType) {
    switch (soundType) {
      case "bicycle":
        return { wave: "triangle", baseHz: 95, rangeHz: 110, vol: 0.04, filterHz: 900, harmonic: 2.0 };
      case "moto":
        return { wave: "sawtooth", baseHz: 75, rangeHz: 195, vol: 0.08, filterHz: 1200, harmonic: 1.5 };
      case "sportbike":
        return { wave: "sawtooth", baseHz: 115, rangeHz: 280, vol: 0.085, filterHz: 1850, harmonic: 1.5 };
      case "sportcar":
        return { wave: "sawtooth", baseHz: 68, rangeHz: 215, vol: 0.11, filterHz: 1300, harmonic: 1.33 };
      case "suv":
        return { wave: "sawtooth", baseHz: 52, rangeHz: 125, vol: 0.10, filterHz: 700, harmonic: 2.0 };
      case "truck":
      case "bus":
        return { wave: "sawtooth", baseHz: 38, rangeHz: 78, vol: 0.12, filterHz: 420, harmonic: 0.5 };
      case "tractor":
      case "jcb":
        return { wave: "square", baseHz: 30, rangeHz: 62, vol: 0.09, filterHz: 380, harmonic: 0.5 };
      case "ambulance":
        return { wave: "sawtooth", baseHz: 60, rangeHz: 150, vol: 0.095, filterHz: 950, harmonic: 1.5 };
      case "car":
      default:
        return { wave: "sawtooth", baseHz: 56, rangeHz: 145, vol: 0.09, filterHz: 850, harmonic: 2.0 };
    }
  }

  function startEngine(soundType) {
    if (!isUnlocked) unlock();
    const c = ensureContext();
    if (!c) return;
    stopEngine();

    activeSoundType = soundType || "car";
    const prof = getProfile(activeSoundType);

    engineFilter = c.createBiquadFilter();
    engineFilter.type = "lowpass";
    engineFilter.frequency.value = prof.filterHz;

    engineGain = c.createGain();
    engineGain.gain.value = 0.0;

    engineOsc = c.createOscillator();
    engineOsc.type = prof.wave;
    engineOsc.frequency.value = prof.baseHz;

    engineOsc2 = c.createOscillator();
    engineOsc2.type = "triangle";
    engineOsc2.frequency.value = prof.baseHz * prof.harmonic;

    const subGain = c.createGain();
    subGain.gain.value = 0.45;

    engineOsc.connect(engineFilter);
    engineOsc2.connect(subGain);
    subGain.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(masterGain);

    engineOsc.start();
    engineOsc2.start();

    // Soft ambient wind/road rush
    if (noiseBuffer) {
      ambientSource = c.createBufferSource();
      ambientSource.buffer = noiseBuffer;
      ambientSource.loop = true;

      const windFilter = c.createBiquadFilter();
      windFilter.type = "bandpass";
      windFilter.frequency.value = 500;
      windFilter.Q.value = 0.7;

      ambientGain = c.createGain();
      ambientGain.gain.value = 0;

      ambientSource.connect(windFilter);
      windFilter.connect(ambientGain);
      ambientGain.connect(masterGain);
      ambientSource.start();
    }

    isPlaying = true;
  }

  function updateEngine(speedRatio, throttle, braking, onBoost, weather) {
    if (!isPlaying || !ctx || !engineOsc || !engineGain) return;
    const now = ctx.currentTime;
    const prof = getProfile(activeSoundType);

    if (!soundEnabled || !engineEnabled) {
      engineGain.gain.setTargetAtTime(0, now, 0.06);
      if (ambientGain) ambientGain.gain.setTargetAtTime(0, now, 0.06);
      return;
    }

    const r = Math.max(0, Math.min(1.4, speedRatio));
    // Simulate subtle automatic gear shift pitch steps
    const gearMod = activeSoundType === "bicycle" ? r : ((r * 3.4) % 1) * 0.45 + r * 0.55;
    const targetHz = prof.baseHz + gearMod * prof.rangeHz + throttle * 16 + (onBoost ? 45 : 0);

    engineOsc.frequency.setTargetAtTime(targetHz, now, 0.05);
    engineOsc2.frequency.setTargetAtTime(targetHz * prof.harmonic, now, 0.05);
    engineFilter.frequency.setTargetAtTime(prof.filterHz * (0.65 + r * 0.75 + throttle * 0.3), now, 0.06);

    const targetVol = prof.vol * (0.35 + throttle * 0.65) * (0.6 + r * 0.4);
    engineGain.gain.setTargetAtTime(targetVol, now, 0.06);

    if (ambientGain) {
      const weatherBoost = weather === "rain" ? 0.055 : weather === "snow" ? 0.032 : weather === "sandstorm" ? 0.045 : 0;
      const windVol = ambientEnabled ? Math.min(0.09, r * 0.045 + weatherBoost) : 0;
      ambientGain.gain.setTargetAtTime(windVol, now, 0.12);
    }

    // Tire screech chirp when hard braking at speed
    if (braking && r > 0.32 && performance.now() - lastBrakeSound > 160) {
      lastBrakeSound = performance.now();
      playBrakeScreech(r);
    }
  }

  function pauseEngine() {
    if (!ctx || !engineGain) return;
    const now = ctx.currentTime;
    engineGain.gain.setTargetAtTime(0, now, 0.04);
    if (ambientGain) ambientGain.gain.setTargetAtTime(0, now, 0.04);
  }

  function stopEngine() {
    isPlaying = false;
    try {
      if (engineOsc) { engineOsc.stop(); engineOsc.disconnect(); }
      if (engineOsc2) { engineOsc2.stop(); engineOsc2.disconnect(); }
      if (ambientSource) { ambientSource.stop(); ambientSource.disconnect(); }
    } catch (_e) { /* already stopped */ }
    engineOsc = null;
    engineOsc2 = null;
    engineGain = null;
    engineFilter = null;
    ambientSource = null;
    ambientGain = null;
  }

  function playBrakeScreech(intensity) {
    if (!soundEnabled || !ctx || !noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const filt = ctx.createBiquadFilter();
    filt.type = "bandpass";
    filt.frequency.value = 1700 + Math.random() * 450;
    filt.Q.value = 5.0;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.05 * Math.min(1, intensity), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    src.connect(filt);
    filt.connect(g);
    g.connect(masterGain);
    src.start(now);
    src.stop(now + 0.17);
  }

  function playCollision(severity) {
    if (!soundEnabled || !ctx) return;
    const now = ctx.currentTime;
    const isHeavy = severity === "heavy";

    // Low thud
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(isHeavy ? 135 : 190, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + (isHeavy ? 0.24 : 0.13));
    g.gain.setValueAtTime(isHeavy ? 0.42 : 0.20, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (isHeavy ? 0.26 : 0.14));
    osc.connect(g);
    g.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.28);

    // Crunch noise burst
    if (noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const filt = ctx.createBiquadFilter();
      filt.type = "lowpass";
      filt.frequency.value = isHeavy ? 950 : 1400;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(isHeavy ? 0.22 : 0.1, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      src.connect(filt);
      filt.connect(ng);
      ng.connect(masterGain);
      src.start(now);
      src.stop(now + 0.18);
    }
  }

  function playSpeedBump() {
    if (!soundEnabled || !ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(105, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  function playFinishFanfare() {
    if (!soundEnabled) return;
    unlock();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      const t = now + idx * 0.11;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.24, t + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(g);
      g.connect(masterGain);
      osc.start(t);
      osc.stop(t + 0.44);
    });
  }

  function playClick() {
    if (!soundEnabled) return;
    unlock();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.05);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  function setSettings(opts) {
    if (typeof opts.soundEnabled === "boolean") soundEnabled = opts.soundEnabled;
    if (typeof opts.engineSound === "boolean") engineEnabled = opts.engineSound;
    if (typeof opts.ambientSound === "boolean") ambientEnabled = opts.ambientSound;
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(soundEnabled ? 0.55 : 0, ctx.currentTime, 0.04);
    }
  }

  global.RacingAudio = {
    unlock,
    startEngine,
    updateEngine,
    pauseEngine,
    stopEngine,
    playCollision,
    playSpeedBump,
    playFinishFanfare,
    playClick,
    setSettings
  };
})(window);
