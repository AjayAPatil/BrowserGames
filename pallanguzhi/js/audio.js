/* ============================================================================
   Pallanguzhi (पल्लांगुळी) — Procedural Wooden Seed Audio (Zero Assets)
   Uses Web Audio API with soft wooden clacks & gentle chimes.
   ============================================================================ */
(function (root) {
  "use strict";

  let enabled = true;
  let localCtx = null;

  function getContext() {
    if (root.GPG && root.GPG.audio && typeof root.GPG.audio.getContext === "function") {
      return root.GPG.audio.getContext();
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
    if (root.GPG && root.GPG.audio && typeof root.GPG.audio.unlock === "function") {
      root.GPG.audio.unlock();
      return;
    }
    const ctx = getContext();
    if (ctx && ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
  }

  function setEnabled(val) {
    enabled = Boolean(val);
    return enabled;
  }

  function isEnabled() {
    return enabled;
  }

  function tone(freq, duration, opts) {
    if (!enabled) return;
    const o = opts || {};
    const ctx = getContext();
    if (!ctx || ctx.state !== "running") return;
    try {
      const now = ctx.currentTime + (o.delay || 0);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = o.type || "triangle";
      osc.frequency.setValueAtTime(freq, now);
      if (o.slideTo) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, o.slideTo), now + duration);
      }
      const vol = Math.min(0.22, Math.max(0.001, o.volume || 0.08));
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch (err) {
      // Ignore audio scheduling errors cleanly
    }
  }

  function playPickup() {
    unlock();
    tone(310, 0.075, { type: "triangle", slideTo: 520, volume: 0.07 });
  }

  function playDrop(seedIndex) {
    const pitch = 240 + ((seedIndex || 0) % 7) * 26;
    tone(pitch, 0.055, { type: "triangle", slideTo: pitch * 0.68, volume: 0.065 });
  }

  function playRelay() {
    tone(380, 0.09, { type: "sine", slideTo: 610, volume: 0.075 });
  }

  function playPasu() {
    tone(523.25, 0.18, { type: "sine", volume: 0.09, delay: 0 });
    tone(659.25, 0.2, { type: "sine", volume: 0.085, delay: 0.08 });
    tone(783.99, 0.28, { type: "sine", volume: 0.095, delay: 0.16 });
  }

  function playCapture() {
    tone(392, 0.14, { type: "triangle", slideTo: 587, volume: 0.095, delay: 0 });
    tone(587.33, 0.2, { type: "triangle", slideTo: 784, volume: 0.09, delay: 0.09 });
  }

  function playRoundEnd() {
    tone(440, 0.16, { type: "sine", volume: 0.085, delay: 0 });
    tone(554.37, 0.16, { type: "sine", volume: 0.085, delay: 0.1 });
    tone(659.25, 0.26, { type: "sine", volume: 0.09, delay: 0.2 });
  }

  function playWin() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      tone(n, idx === notes.length - 1 ? 0.42 : 0.16, {
        type: "triangle",
        volume: 0.09,
        delay: idx * 0.1
      });
    });
  }

  function playInvalid() {
    tone(160, 0.11, { type: "sawtooth", slideTo: 120, volume: 0.04 });
  }

  root.PallanguzhiAudio = {
    unlock,
    setEnabled,
    isEnabled,
    playPickup,
    playDrop,
    playRelay,
    playPasu,
    playCapture,
    playRoundEnd,
    playWin,
    playInvalid
  };
})(window);
