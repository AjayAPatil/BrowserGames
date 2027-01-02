/* ============================================================================
   गायीचा खेळ (Gaayicha Khel) — Procedural Web Audio Sound Effects
   100% offline, zero external files. Reuses window.GPG.audio context if present.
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
      const vol = Math.min(0.28, Math.max(0.001, o.vol || 0.08));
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

  function seedNoise(dur, freq, q, vol, delay) {
    if (!enabled) return;
    const ac = getContext();
    if (!ac || ac.state !== "running") return;
    try {
      const now = ac.currentTime + (delay || 0);
      const count = Math.max(64, Math.floor(ac.sampleRate * dur));
      const buf = ac.createBuffer(1, count, ac.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < count; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp((-i / count) * 10);
      }
      const src = ac.createBufferSource();
      src.buffer = buf;
      const filter = ac.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(freq, now);
      filter.Q.setValueAtTime(q, now);
      const gain = ac.createGain();
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ac.destination);
      src.start(now);
    } catch (err) {
      // Ignore noise errors
    }
  }

  function playSelectBox() {
    if (!enabled) return;
    unlock();
    tone({ freq: 340, slideTo: 480, dur: 0.075, type: "triangle", vol: 0.07 });
    seedNoise(0.035, 1800, 2.5, 0.045, 0);
  }

  function playPickup() {
    if (!enabled) return;
    unlock();
    // Soft handful scoop of wooden beads/cowries
    for (let i = 0; i < 3; i++) {
      seedNoise(0.03, 1500 + i * 320, 2.2, 0.04, i * 0.025);
      tone({ freq: 290 + i * 75, slideTo: 360 + i * 80, dur: 0.055, type: "sine", vol: 0.035, delay: i * 0.025 });
    }
  }

  function playDrop(stepIndex) {
    if (!enabled) return;
    unlock();
    const scale = [392, 415.3, 440, 493.88, 523.25, 587.33, 659.25];
    const freq = scale[(stepIndex || 0) % scale.length];
    tone({ freq, slideTo: freq * 0.86, dur: 0.06, type: "triangle", vol: 0.055 });
    seedNoise(0.022, 2200 + ((stepIndex || 0) % 5) * 140, 3.0, 0.035, 0);
  }

  function playThreeCapture(count) {
    if (!enabled) return;
    unlock();
    const notes = [523.25, 659.25, 783.99];
    const stacks = Math.min(3, Math.max(1, count || 1));
    for (let s = 0; s < stacks; s++) {
      const baseDelay = s * 0.1;
      notes.forEach((f, idx) => {
        tone({ freq: f, dur: 0.22, type: "sine", vol: 0.075, delay: baseDelay + idx * 0.055 });
      });
    }
  }

  function playEmptyCapture() {
    if (!enabled) return;
    unlock();
    // Warm rising sweep symbolizing scooping the next pit's bonus seeds
    tone({ freq: 330, slideTo: 660, dur: 0.2, type: "triangle", vol: 0.085 });
    tone({ freq: 659.25, dur: 0.26, type: "sine", vol: 0.07, delay: 0.12 });
    tone({ freq: 987.77, dur: 0.28, type: "sine", vol: 0.055, delay: 0.19 });
  }

  function playTurnChange() {
    if (!enabled) return;
    unlock();
    tone({ freq: 293.66, slideTo: 329.63, dur: 0.09, type: "sine", vol: 0.045 });
  }

  function playInvalid() {
    if (!enabled) return;
    unlock();
    tone({ freq: 185, slideTo: 140, dur: 0.11, type: "square", vol: 0.04 });
  }

  function playGameComplete() {
    if (!enabled) return;
    unlock();
    const fanfare = [392.0, 523.25, 659.25, 783.99, 1046.5];
    fanfare.forEach((f, idx) => {
      tone({ freq: f, dur: idx === fanfare.length - 1 ? 0.52 : 0.24, type: "triangle", vol: 0.08, delay: idx * 0.09 });
    });
  }

  function setEnabled(next) {
    enabled = Boolean(next);
    if (enabled) unlock();
    return enabled;
  }

  function isEnabled() {
    return enabled;
  }

  root.GaayichaKhelAudio = {
    unlock,
    setEnabled,
    isEnabled,
    playSelectBox,
    playPickup,
    playDrop,
    playThreeCapture,
    playEmptyCapture,
    playTurnChange,
    playInvalid,
    playGameComplete
  };
})(window);
