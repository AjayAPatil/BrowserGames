/* ============================================================================
   Jigsaw Puzzle — Relaxing Web Audio Sound Effects
   Reuses shared window.GPG.audio AudioContext when available.
   Supports mute toggle + smooth volume scaling.
   Exposed on window.JigsawAudio.
   ============================================================================ */
(function (root) {
  "use strict";

  let fallbackCtx = null;

  function getPrefs() {
    if (root.JigsawStorage) {
      const s = root.JigsawStorage.getMeta().settings;
      return { enabled: Boolean(s.soundEnabled), volume: Number.isFinite(s.volume) ? s.volume : 0.65 };
    }
    return { enabled: true, volume: 0.65 };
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
    const p = getPrefs();
    if (!p.enabled || p.volume <= 0.001) return;
    const ctx = getCtx();
    if (ctx && ctx.state === "suspended") {
      try { ctx.resume().catch(() => {}); } catch (err) { /* ignore */ }
    }
  }

  function tone(freq, opts) {
    const p = getPrefs();
    if (!p.enabled || p.volume <= 0.001) return;
    const ctx = getCtx();
    if (!ctx) return;
    if (ctx.state === "suspended") {
      try { ctx.resume().catch(() => {}); } catch (err) { return; }
    }
    const o = opts || {};
    const now = ctx.currentTime + (o.delay || 0);
    const dur = Math.max(0.025, o.duration || 0.1);
    const peak = Math.min(0.28, Math.max(0.001, (o.volume || 0.08) * p.volume));

    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = o.type || "sine";
      osc.frequency.setValueAtTime(freq, now);
      if (o.slideTo) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, o.slideTo), now + dur);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    } catch (err) {
      // Ignore audio engine edge cases
    }
  }

  root.JigsawAudio = {
    unlock,
    playClick() {
      tone(520, { type: "triangle", duration: 0.05, volume: 0.06, slideTo: 420 });
    },
    playPickup() {
      tone(340, { type: "sine", duration: 0.075, volume: 0.085, slideTo: 490 });
    },
    playPlace() {
      // Soft cardboard tap
      tone(220, { type: "triangle", duration: 0.08, volume: 0.09, slideTo: 145 });
    },
    playCorrect() {
      // Warm gentle wooden click + bell chime
      tone(440, { type: "triangle", duration: 0.09, volume: 0.1, slideTo: 560 });
      tone(659.25, { type: "sine", duration: 0.18, volume: 0.08, delay: 0.045 });
    },
    playRotate() {
      tone(420, { type: "sine", duration: 0.065, volume: 0.06, slideTo: 560 });
    },
    playUndo() {
      tone(460, { type: "sine", duration: 0.09, volume: 0.07, slideTo: 310 });
    },
    playHint() {
      tone(587.33, { type: "sine", duration: 0.16, volume: 0.08 });
      tone(880, { type: "sine", duration: 0.22, volume: 0.06, delay: 0.09 });
    },
    playComplete() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, idx) => {
        tone(n, { type: "triangle", duration: 0.28, volume: 0.09, delay: idx * 0.1 });
      });
      tone(1318.5, { type: "sine", duration: 0.45, volume: 0.055, delay: 0.42 });
    }
  };
})(window);
