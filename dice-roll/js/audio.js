/* ============================================================================
   Dice Roll — Procedural Web Audio & Haptics
   Generates tactile wooden dice clatter, crisp landing thuds, and gentle
   chimes offline with zero audio asset dependencies.
   ============================================================================ */
(function (root) {
  "use strict";

  let audioCtx = null;
  let enabled = true;
  let vibrationEnabled = true;
  let activeTimers = [];

  function getContext() {
    if (audioCtx) return audioCtx;
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return null;
    try {
      audioCtx = new AC();
    } catch (err) {
      return null;
    }
    return audioCtx;
  }

  function unlock() {
    if (!enabled) return;
    const ac = getContext();
    if (!ac) return;
    if (ac.state === "suspended") {
      ac.resume().catch(() => {});
    }
  }

  function suspend() {
    if (!audioCtx || audioCtx.state !== "running") return;
    audioCtx.suspend().catch(() => {});
  }

  function clearScheduled() {
    while (activeTimers.length) {
      clearTimeout(activeTimers.pop());
    }
  }

  function setEnabled(next) {
    enabled = Boolean(next);
    if (!enabled) {
      clearScheduled();
      suspend();
    }
  }

  function setVibrationEnabled(next) {
    vibrationEnabled = Boolean(next);
  }

  function vibrate(pattern) {
    if (!vibrationEnabled) return;
    try {
      if (navigator && typeof navigator.vibrate === "function") {
        navigator.vibrate(pattern);
      }
    } catch (err) {
      // Ignore browsers that block vibration
    }
  }

  function playClack(volume, pitchMultiplier, isLanding) {
    if (!enabled) return;
    const ac = getContext();
    if (!ac || ac.state !== "running") return;
    try {
      const now = ac.currentTime;
      const dur = isLanding ? 0.085 : 0.045;

      // Short filtered noise burst for woody table impact
      const sampleCount = Math.floor(ac.sampleRate * dur);
      const buffer = ac.createBuffer(1, sampleCount, ac.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < sampleCount; i++) {
        const decay = Math.exp((-i / sampleCount) * (isLanding ? 8 : 11));
        data[i] = (Math.random() * 2 - 1) * decay;
      }

      const noise = ac.createBufferSource();
      noise.buffer = buffer;

      const filter = ac.createBiquadFilter();
      filter.type = "bandpass";
      const baseFreq = isLanding ? 520 : 1200 + Math.random() * 650;
      filter.frequency.setValueAtTime(baseFreq * (pitchMultiplier || 1), now);
      filter.Q.setValueAtTime(isLanding ? 2.4 : 3.2, now);

      const gain = ac.createGain();
      const vol = Math.min(0.28, Math.max(0.01, volume || 0.12));
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ac.destination);
      noise.start(now);

      // Subtle resonant knock tone for crisp stop sound
      if (isLanding) {
        const osc = ac.createOscillator();
        const oscGain = ac.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(195 + Math.random() * 45, now);
        osc.frequency.exponentialRampToValueAtTime(88, now + 0.065);
        oscGain.gain.setValueAtTime(vol * 0.45, now);
        oscGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
        osc.connect(oscGain);
        oscGain.connect(ac.destination);
        osc.start(now);
        osc.stop(now + 0.085);
      }
    } catch (err) {
      // Ignore audio scheduling errors
    }
  }

  function playRollSequence(durationMs, diceCount, isRelax) {
    clearScheduled();
    vibrate(isRelax ? 12 : [16, 26, 12]);
    if (!enabled) return;
    unlock();

    const safeDur = Math.max(120, durationMs || 700);
    const hits = isRelax ? 3 : Math.min(7, 3 + Math.floor(diceCount / 2));
    const endWindow = safeDur * 0.78;

    for (let i = 0; i < hits; i++) {
      const ratio = i / Math.max(1, hits);
      const delay = Math.round(ratio * ratio * endWindow + Math.random() * 35);
      const t = setTimeout(() => {
        playClack(isRelax ? 0.06 : 0.09 + Math.random() * 0.05, 0.9 + Math.random() * 0.35, false);
      }, delay);
      activeTimers.push(t);
    }
  }

  function playStopSound(diceCount, isRelax) {
    vibrate(isRelax ? 10 : 22);
    if (!enabled) return;
    unlock();

    const landCount = Math.min(3, Math.max(1, diceCount));
    for (let i = 0; i < landCount; i++) {
      const t = setTimeout(() => {
        playClack(isRelax ? 0.09 : 0.16 - i * 0.025, 0.9 + i * 0.08, true);
      }, i * 42);
      activeTimers.push(t);
    }
  }

  function playTargetChime(matched) {
    if (!enabled) return;
    const ac = getContext();
    if (!ac || ac.state !== "running") return;
    try {
      const now = ac.currentTime + 0.06;
      const notes = matched ? [523.25, 659.25, 783.99] : [293.66, 246.94];
      notes.forEach((freq, idx) => {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = matched ? "sine" : "triangle";
        const start = now + idx * (matched ? 0.065 : 0.08);
        const dur = matched ? 0.22 : 0.14;
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(matched ? 0.065 : 0.035, start);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(start);
        osc.stop(start + dur + 0.02);
      });
    } catch (err) {
      // Ignore chime errors
    }
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) suspend();
  });

  root.DiceRollAudio = Object.freeze({
    unlock,
    setEnabled,
    setVibrationEnabled,
    playRollSequence,
    playStopSound,
    playTargetChime,
    clearScheduled
  });
})(window);
