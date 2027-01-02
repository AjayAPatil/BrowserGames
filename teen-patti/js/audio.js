/* ============================================================================
   Teen Patti (तीन पत्ती) — Procedural Web Audio Sound Effects
   100% offline, zero external files, disabled by default until user enables.
   ============================================================================ */
(function (root) {
  "use strict";

  let ctx = null;
  let soundEnabled = false;

  function getContext() {
    if (ctx) return ctx;
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
    } catch (err) {
      return null;
    }
    return ctx;
  }

  function unlock() {
    if (!soundEnabled) return;
    const ac = getContext();
    if (!ac) return;
    if (ac.state === "suspended") {
      ac.resume().catch(() => {});
    }
  }

  function suspend() {
    if (ctx && ctx.state === "running") {
      ctx.suspend().catch(() => {});
    }
  }

  function playNoiseBurst(dur, freq, q, volume) {
    if (!soundEnabled) return;
    const ac = getContext();
    if (!ac || ac.state !== "running") return;
    try {
      const now = ac.currentTime;
      const count = Math.max(128, Math.floor(ac.sampleRate * dur));
      const buffer = ac.createBuffer(1, count, ac.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < count; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp((-i / count) * 8);
      }
      const src = ac.createBufferSource();
      src.buffer = buffer;
      const filter = ac.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(freq, now);
      filter.Q.setValueAtTime(q, now);
      const gain = ac.createGain();
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ac.destination);
      src.start(now);
    } catch (err) {
      // Ignore Web Audio restrictions
    }
  }

  function playTone(freq, dur, type, volume, delay, slideTo) {
    if (!soundEnabled) return;
    const ac = getContext();
    if (!ac || ac.state !== "running") return;
    try {
      const start = ac.currentTime + (delay || 0);
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type || "sine";
      osc.frequency.setValueAtTime(freq, start);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), start + dur);
      gain.gain.setValueAtTime(volume, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(start);
      osc.stop(start + dur + 0.02);
    } catch (err) {
      // Ignore Web Audio restrictions
    }
  }

  function playShuffle() {
    if (!soundEnabled) return;
    unlock();
    for (let i = 0; i < 6; i++) {
      setTimeout(() => {
        playNoiseBurst(0.042, 1300 + i * 170, 2.3, 0.06);
      }, i * 42);
    }
  }

  function playDeal() {
    if (!soundEnabled) return;
    unlock();
    playNoiseBurst(0.05, 1900 + Math.random() * 260, 2.0, 0.09);
    playTone(210, 0.045, "triangle", 0.035, 0, 120);
  }

  function playFlip() {
    if (!soundEnabled) return;
    unlock();
    playNoiseBurst(0.055, 2400, 1.9, 0.11);
    playTone(340, 0.07, "sine", 0.04, 0, 560);
  }

  function playChip() {
    if (!soundEnabled) return;
    unlock();
    playTone(1320, 0.065, "sine", 0.055, 0, 980);
    playTone(1960, 0.055, "triangle", 0.035, 0.025, 1480);
  }

  function playClick() {
    if (!soundEnabled) return;
    unlock();
    playTone(520, 0.035, "sine", 0.03, 0, 420);
  }

  function playPack() {
    if (!soundEnabled) return;
    unlock();
    playTone(260, 0.12, "triangle", 0.05, 0, 140);
  }

  function playSideshow() {
    if (!soundEnabled) return;
    unlock();
    playTone(440, 0.12, "triangle", 0.055, 0);
    playTone(554.37, 0.16, "triangle", 0.06, 0.07);
    playTone(659.25, 0.2, "sine", 0.06, 0.14);
  }

  function playWin() {
    if (!soundEnabled) return;
    unlock();
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((f, idx) => {
      playTone(f, 0.28, "sine", 0.068, idx * 0.075);
    });
  }

  function playLose() {
    if (!soundEnabled) return;
    unlock();
    const notes = [349.23, 311.13, 261.63];
    notes.forEach((f, idx) => {
      playTone(f, 0.24, "triangle", 0.05, idx * 0.09);
    });
  }

  function playTick() {
    if (!soundEnabled) return;
    unlock();
    playTone(880, 0.03, "square", 0.018, 0);
  }

  function setSoundEnabled(next, fromGesture) {
    soundEnabled = Boolean(next);
    if (soundEnabled && fromGesture) unlock();
    else if (!soundEnabled) suspend();
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) suspend();
  });

  root.TeenPattiAudio = Object.freeze({
    unlock,
    setSoundEnabled,
    playShuffle,
    playDeal,
    playFlip,
    playChip,
    playClick,
    playPack,
    playSideshow,
    playWin,
    playLose,
    playTick
  });
})(window);
