/* ============================================================================
   चौका बारा (Chowka Bara) — Procedural Web Audio Sound Effects
   100% offline, zero external audio files. Reuses window.GPG.audio when ready.
   ============================================================================ */
(function (root) {
  "use strict";

  let localCtx = null;
  let enabled = true;

  function getContext() {
    if (root.GPG && root.GPG.audio && typeof root.GPG.audio.getContext === "function") {
      const shared = root.GPG.audio.getContext();
      if (shared) return shared;
    }
    if (localCtx) return localCtx;
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return null;
    try {
      localCtx = new AC();
    } catch (err) {
      return null;
    }
    return localCtx;
  }

  function unlock() {
    if (!enabled) return;
    if (root.GPG && root.GPG.audio && typeof root.GPG.audio.unlock === "function" && !root.GPG.audio.isMuted()) {
      root.GPG.audio.unlock().catch(() => {});
    }
    const ac = getContext();
    if (ac && ac.state === "suspended") {
      ac.resume().catch(() => {});
    }
  }

  function tone(opts) {
    if (!enabled) return;
    const ac = getContext();
    if (!ac || ac.state !== "running") return;
    try {
      const o = opts || {};
      const now = ac.currentTime + (o.delay || 0);
      const dur = Math.max(0.025, o.dur || 0.1);
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = o.type || "sine";
      osc.frequency.setValueAtTime(o.freq || 440, now);
      if (o.slideTo) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, o.slideTo), now + dur);
      }
      const vol = Math.min(0.24, Math.max(0.001, o.vol || 0.07));
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    } catch (err) {
      // Ignore Web Audio errors safely
    }
  }

  function shellClack(delay, freq, vol) {
    if (!enabled) return;
    const ac = getContext();
    if (!ac || ac.state !== "running") return;
    try {
      const now = ac.currentTime + (delay || 0);
      const dur = 0.042;
      const count = Math.max(48, Math.floor(ac.sampleRate * dur));
      const buf = ac.createBuffer(1, count, ac.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < count; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp((-i / count) * 18);
      }
      const src = ac.createBufferSource();
      src.buffer = buf;
      const filter = ac.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(freq || 2600, now);
      filter.Q.setValueAtTime(3.6, now);
      const gain = ac.createGain();
      gain.gain.setValueAtTime(vol || 0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ac.destination);
      src.start(now);
      // Resonant shell body overtone
      tone({ freq: (freq || 2600) * 0.42, slideTo: (freq || 2600) * 0.28, dur: 0.032, type: "triangle", vol: (vol || 0.08) * 0.42, delay });
    } catch (err) {
      // Ignore audio errors
    }
  }

  function playCowrieThrow() {
    if (!enabled) return;
    unlock();
    // Rattling hand shake of 4 shells
    shellClack(0.0, 2300, 0.055);
    shellClack(0.055, 2900, 0.065);
    shellClack(0.11, 2500, 0.07);
    shellClack(0.165, 3200, 0.06);
  }

  function playCowrieLand(value) {
    if (!enabled) return;
    unlock();
    shellClack(0.0, 2100, 0.085);
    shellClack(0.04, 2750, 0.07);
    shellClack(0.075, 2400, 0.06);
    shellClack(0.12, 3050, 0.05);
    if (value === 4 || value === 8) {
      tone({ freq: 523.25, dur: 0.16, type: "triangle", vol: 0.07, delay: 0.14 });
      tone({ freq: value === 8 ? 783.99 : 659.25, dur: 0.22, type: "sine", vol: 0.075, delay: 0.22 });
      if (value === 8) {
        tone({ freq: 1046.5, dur: 0.28, type: "sine", vol: 0.07, delay: 0.31 });
      }
    }
  }

  function playTokenStep(stepIdx) {
    if (!enabled) return;
    unlock();
    const notes = [392, 440, 493.88, 523.25, 587.33, 659.25, 783.99];
    const freq = notes[(stepIdx || 0) % notes.length];
    tone({ freq, slideTo: freq * 0.9, dur: 0.065, type: "triangle", vol: 0.06 });
  }

  function playTokenEnter() {
    if (!enabled) return;
    unlock();
    tone({ freq: 349.23, slideTo: 523.25, dur: 0.13, type: "triangle", vol: 0.075 });
    tone({ freq: 659.25, dur: 0.16, type: "sine", vol: 0.06, delay: 0.08 });
  }

  function playCapture() {
    if (!enabled) return;
    unlock();
    tone({ freq: 293.66, slideTo: 587.33, dur: 0.13, type: "sawtooth", vol: 0.055 });
    tone({ freq: 523.25, dur: 0.16, type: "triangle", vol: 0.085, delay: 0.08 });
    tone({ freq: 783.99, dur: 0.24, type: "sine", vol: 0.075, delay: 0.15 });
  }

  function playHome() {
    if (!enabled) return;
    unlock();
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((f, i) => {
      tone({ freq: f, dur: 0.26, type: "triangle", vol: 0.07, delay: i * 0.065 });
    });
  }

  function playWin() {
    if (!enabled) return;
    unlock();
    const melody = [392.0, 523.25, 659.25, 783.99, 659.25, 1046.5];
    const delays = [0, 0.11, 0.22, 0.34, 0.46, 0.56];
    melody.forEach((f, i) => {
      tone({
        freq: f,
        dur: i === melody.length - 1 ? 0.56 : 0.2,
        type: "triangle",
        vol: 0.085,
        delay: delays[i]
      });
    });
  }

  function playInvalid() {
    if (!enabled) return;
    unlock();
    tone({ freq: 180, slideTo: 135, dur: 0.11, type: "square", vol: 0.04 });
  }

  function playClick() {
    if (!enabled) return;
    unlock();
    tone({ freq: 480, slideTo: 560, dur: 0.045, type: "sine", vol: 0.045 });
  }

  function setEnabled(next) {
    enabled = Boolean(next);
    if (enabled) unlock();
    return enabled;
  }

  function isEnabled() {
    return enabled;
  }

  root.ChowkaBaraSound = {
    unlock,
    setEnabled,
    isEnabled,
    playCowrieThrow,
    playCowrieLand,
    playTokenStep,
    playTokenEnter,
    playCapture,
    playHome,
    playWin,
    playInvalid,
    playClick
  };
})(window);
