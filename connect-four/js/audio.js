/* ============================================================================
   Connect Four — Gentle Web Audio Sound Effects
   Reuses shared window.GPG.audio AudioContext and respects game mute setting.
   Exposed on window.ConnectFourAudio.
   ============================================================================ */
(function (root) {
  "use strict";

  let fallbackCtx = null;

  function isEnabled() {
    if (root.ConnectFourStorage) {
      return Boolean(root.ConnectFourStorage.getState().settings.soundEnabled);
    }
    return true;
  }

  function getCtx() {
    if (root.GPG && root.GPG.audio && root.GPG.audio.getContext) {
      return root.GPG.audio.getContext();
    }
    if (fallbackCtx) return fallbackCtx;
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return null;
    try {
      fallbackCtx = new AC();
    } catch (err) {
      return null;
    }
    return fallbackCtx;
  }

  function unlock() {
    if (!isEnabled()) return;
    const ctx = getCtx();
    if (!ctx) return;
    if (ctx.state === "suspended") {
      try {
        ctx.resume().catch(() => {});
      } catch (err) {
        // Ignore gesture restrictions
      }
    }
  }

  function tone(freq, opts) {
    if (!isEnabled()) return;
    const ctx = getCtx();
    if (!ctx) return;
    if (ctx.state === "suspended") {
      try {
        ctx.resume().catch(() => {});
      } catch (err) {
        return;
      }
    }
    const o = opts || {};
    const now = ctx.currentTime + (o.delay || 0);
    const dur = Math.max(0.025, o.duration || 0.1);
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = o.type || "sine";
      osc.frequency.setValueAtTime(freq, now);
      if (o.slideTo) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, o.slideTo), now + dur);
      }
      const vol = Math.min(0.28, Math.max(0.002, o.volume || 0.065));
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    } catch (err) {
      // Ignore audio errors
    }
  }

  function playClick() {
    tone(520, { type: "triangle", duration: 0.055, volume: 0.04, slideTo: 390 });
  }

  function playHover() {
    tone(660, { type: "sine", duration: 0.032, volume: 0.018 });
  }

  function playDrop(row) {
    // Slightly deeper soft thud for lower rows (longer drop), pleasant wooden/plastic clack
    const base = 240 + (5 - Math.max(0, Math.min(5, row || 0))) * 18;
    tone(base * 1.45, { type: "triangle", duration: 0.085, volume: 0.075, slideTo: base * 0.62 });
    // Tiny secondary settle bounce
    tone(base * 1.05, { type: "sine", duration: 0.055, volume: 0.03, delay: 0.065, slideTo: base * 0.78 });
  }

  function playWin() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      tone(n, { type: "triangle", duration: 0.24, volume: 0.075, delay: idx * 0.085 });
    });
    // Gentle warm shimmer
    tone(1318.5, { type: "sine", duration: 0.38, volume: 0.045, delay: 0.34 });
  }

  function playLoss() {
    const notes = [392.0, 349.23, 311.13];
    notes.forEach((n, idx) => {
      tone(n, { type: "sine", duration: 0.22, volume: 0.055, delay: idx * 0.11, slideTo: n * 0.96 });
    });
  }

  function playDraw() {
    tone(440, { type: "triangle", duration: 0.18, volume: 0.055, delay: 0 });
    tone(440, { type: "triangle", duration: 0.24, volume: 0.05, delay: 0.14 });
  }

  root.ConnectFourAudio = {
    unlock,
    playClick,
    playHover,
    playDrop,
    playWin,
    playLoss,
    playDraw
  };
})(window);
