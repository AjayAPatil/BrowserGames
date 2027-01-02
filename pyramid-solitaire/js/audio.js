/* ============================================================================
   Pyramid Solitaire — Procedural Web Audio SFX
   Zero external audio files. Gesture-gated, lightweight, optional (off-safe).
   ============================================================================ */
(function (root) {
  "use strict";

  let ctx = null;
  let enabled = false;

  function getCtx() {
    if (ctx) return ctx;
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
    } catch (e) {
      return null;
    }
    return ctx;
  }

  function unlock() {
    if (!enabled) return;
    const ac = getCtx();
    if (!ac) return;
    if (ac.state === "suspended") {
      ac.resume().catch(function () {});
    }
  }

  function setEnabled(val) {
    enabled = Boolean(val);
    if (enabled) unlock();
  }

  function isEnabled() {
    return enabled;
  }

  function tone(freq, duration, opts) {
    if (!enabled) return;
    const ac = getCtx();
    if (!ac) return;
    if (ac.state === "suspended") {
      ac.resume().catch(function () {});
    }
    if (ac.state !== "running") return;
    const o = opts || {};
    const start = ac.currentTime + (o.delay || 0);
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = o.type || "sine";
    osc.frequency.setValueAtTime(freq, start);
    if (o.slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, o.slideTo), start + duration);
    }
    const vol = o.volume || 0.06;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(vol, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  function playSelect() {
    tone(540, 0.07, { type: "triangle", slideTo: 660, volume: 0.045 });
  }

  function playDeal() {
    tone(290, 0.06, { type: "triangle", slideTo: 420, volume: 0.035 });
  }

  function playStockDraw() {
    tone(360, 0.08, { type: "sine", slideTo: 480, volume: 0.045 });
  }

  function playRecycle() {
    tone(420, 0.07, { type: "triangle", slideTo: 300, volume: 0.04 });
    tone(520, 0.09, { type: "triangle", slideTo: 680, volume: 0.04, delay: 0.06 });
  }

  function playRemove() {
    tone(523.25, 0.1, { type: "sine", volume: 0.06 });
    tone(659.25, 0.14, { type: "sine", volume: 0.06, delay: 0.05 });
  }

  function playKingRemove() {
    tone(440, 0.1, { type: "triangle", volume: 0.065 });
    tone(554.37, 0.11, { type: "triangle", volume: 0.065, delay: 0.055 });
    tone(659.25, 0.16, { type: "triangle", volume: 0.065, delay: 0.11 });
  }

  function playInvalid() {
    tone(220, 0.11, { type: "sawtooth", slideTo: 165, volume: 0.035 });
  }

  function playHint() {
    tone(740, 0.09, { type: "sine", volume: 0.04 });
    tone(880, 0.14, { type: "sine", volume: 0.04, delay: 0.07 });
  }

  function playUndo() {
    tone(480, 0.08, { type: "sine", slideTo: 320, volume: 0.04 });
  }

  function playVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    for (let i = 0; i < notes.length; i++) {
      tone(notes[i], 0.24, { type: "triangle", volume: 0.07, delay: i * 0.09 });
    }
  }

  root.PyramidAudio = {
    unlock: unlock,
    setEnabled: setEnabled,
    isEnabled: isEnabled,
    playSelect: playSelect,
    playDeal: playDeal,
    playStockDraw: playStockDraw,
    playRecycle: playRecycle,
    playRemove: playRemove,
    playKingRemove: playKingRemove,
    playInvalid: playInvalid,
    playHint: playHint,
    playUndo: playUndo,
    playVictory: playVictory
  };
})(typeof window !== "undefined" ? window : globalThis);
