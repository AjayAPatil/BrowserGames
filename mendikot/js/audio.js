/* ============================================================================
   Mendikot — Procedural Web Audio Sound Effects & Gentle Ambient Music
   100% offline, zero external files, disabled by default until user enables.
   ============================================================================ */
(function (root) {
  "use strict";

  let ctx = null;
  let soundEnabled = false;
  let musicEnabled = false;
  let musicTimer = null;
  let musicStep = 0;

  // Soft calming pentatonic notes inspired by gentle Indian raga mood (C, D, E, G, A)
  const AMBIENT_NOTES = [261.63, 293.66, 329.63, 392.0, 440.0, 392.0, 329.63, 293.66];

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
    if (!soundEnabled && !musicEnabled) return;
    const ac = getContext();
    if (!ac) return;
    if (ac.state === "suspended") {
      ac.resume().catch(() => {});
    }
  }

  function suspend() {
    stopMusicLoop();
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
        data[i] = (Math.random() * 2 - 1) * Math.exp((-i / count) * 7.5);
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
      // Ignore audio errors
    }
  }

  function playTone(freq, dur, type, volume, delay, slideTo) {
    if (!soundEnabled && !musicEnabled) return;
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
      // Ignore audio errors
    }
  }

  function playCardPlace() {
    if (!soundEnabled) return;
    unlock();
    playNoiseBurst(0.065, 1650 + Math.random() * 350, 1.8, 0.12);
    playTone(170, 0.055, "triangle", 0.05, 0, 95);
  }

  function playCardShuffle() {
    if (!soundEnabled) return;
    unlock();
    for (let i = 0; i < 6; i++) {
      setTimeout(() => {
        playNoiseBurst(0.04, 1400 + i * 160, 2.2, 0.055);
      }, i * 38);
    }
  }

  function playTrickWin(isOurTeam) {
    if (!soundEnabled) return;
    unlock();
    if (isOurTeam) {
      playTone(392.0, 0.14, "sine", 0.06, 0);
      playTone(523.25, 0.19, "sine", 0.07, 0.07);
    } else {
      playTone(293.66, 0.13, "triangle", 0.045, 0);
      playTone(246.94, 0.18, "triangle", 0.04, 0.07);
    }
  }

  function playTenCaptured(isOurTeam) {
    if (!soundEnabled) return;
    unlock();
    const notes = isOurTeam ? [523.25, 659.25, 783.99, 1046.5] : [349.23, 311.13, 261.63];
    notes.forEach((f, idx) => {
      playTone(f, 0.24, "sine", isOurTeam ? 0.07 : 0.045, idx * 0.06);
    });
  }

  function playTrumpReveal() {
    if (!soundEnabled) return;
    unlock();
    playTone(330, 0.18, "triangle", 0.065, 0, 440);
    playTone(659.25, 0.34, "sine", 0.075, 0.09);
  }

  function playInvalid() {
    if (!soundEnabled) return;
    unlock();
    playTone(185, 0.1, "square", 0.025, 0, 145);
  }

  function playVictory(won) {
    if (!soundEnabled) return;
    unlock();
    const notes = won
      ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
      : [392.0, 349.23, 329.63, 261.63];
    notes.forEach((f, idx) => {
      playTone(f, 0.32, "sine", 0.07, idx * 0.09);
    });
  }

  function startMusicLoop() {
    if (musicTimer || !musicEnabled || document.hidden) return;
    const playStep = () => {
      if (!musicEnabled || document.hidden) {
        stopMusicLoop();
        return;
      }
      const ac = getContext();
      if (!ac || ac.state !== "running") return;
      const note = AMBIENT_NOTES[musicStep % AMBIENT_NOTES.length];
      musicStep += 1;
      // Gentle soft drone base on beat 1
      if (musicStep % 4 === 1) {
        playTone(130.81, 2.4, "sine", 0.016, 0);
        playTone(196.0, 2.2, "sine", 0.012, 0.05);
      }
      playTone(note, 1.4, "sine", 0.015, 0.02);
    };
    musicTimer = setInterval(playStep, 1800);
    playStep();
  }

  function stopMusicLoop() {
    if (musicTimer) {
      clearInterval(musicTimer);
      musicTimer = null;
    }
  }

  function setSoundEnabled(next, fromGesture) {
    soundEnabled = Boolean(next);
    if (soundEnabled && fromGesture) unlock();
    else if (!soundEnabled && !musicEnabled) suspend();
  }

  function setMusicEnabled(next, fromGesture) {
    musicEnabled = Boolean(next);
    if (musicEnabled) {
      if (fromGesture) unlock();
      startMusicLoop();
    } else {
      stopMusicLoop();
      if (!soundEnabled) suspend();
    }
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      suspend();
    } else if (musicEnabled) {
      unlock();
      startMusicLoop();
    }
  });

  root.MendikotAudio = Object.freeze({
    unlock,
    setSoundEnabled,
    setMusicEnabled,
    playCardPlace,
    playCardShuffle,
    playTrickWin,
    playTenCaptured,
    playTrumpReveal,
    playInvalid,
    playVictory
  });
})(window);
