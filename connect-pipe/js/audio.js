/* ============================================================================
   Connect Pipe — Relaxing Procedural Web Audio SFX
   Zero external audio assets. Gesture-gated and throttled.
   Exposed on window.ConnectPipeAudio.
   ============================================================================ */
(function (root) {
  "use strict";

  let ctx = null;
  let enabled = true;
  let lastPlay = {};

  function getContext() {
    if (!enabled) return null;
    if (!ctx) {
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      try {
        ctx = new AC();
      } catch (err) {
        return null;
      }
    }
    if (ctx && ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function canPlay(id, minGapMs) {
    const now = performance && performance.now ? performance.now() : Date.now();
    const prev = lastPlay[id] || 0;
    if (now - prev < minGapMs) return false;
    lastPlay[id] = now;
    return true;
  }

  function tone(freq, endFreq, dur, type, gainPeak, delay) {
    const ac = getContext();
    if (!ac) return;
    const t0 = ac.currentTime + (delay || 0);
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, t0);
    if (typeof endFreq === "number" && endFreq > 0) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, t0 + dur);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(gainPeak || 0.08, t0 + Math.min(0.015, dur * 0.3));
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noiseBurst(dur, filterFreq, gainPeak) {
    const ac = getContext();
    if (!ac) return;
    const len = Math.max(1, Math.floor(ac.sampleRate * dur));
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = filterFreq || 900;
    filter.Q.value = 1.6;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(gainPeak || 0.05, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    src.start();
  }

  function setEnabled(val) {
    enabled = Boolean(val);
  }

  function isEnabled() {
    return enabled;
  }

  function unlock() {
    if (enabled) getContext();
  }

  function playPlace() {
    if (!canPlay("place", 45)) return;
    tone(240, 180, 0.08, "triangle", 0.08);
    tone(520, 420, 0.05, "sine", 0.04, 0.01);
  }

  function playConnect() {
    if (!canPlay("connect", 60)) return;
    tone(480, 720, 0.09, "sine", 0.07);
    tone(720, 960, 0.11, "sine", 0.05, 0.04);
  }

  function playRotate() {
    if (!canPlay("rotate", 45)) return;
    tone(360, 460, 0.06, "triangle", 0.05);
  }

  function playCut() {
    if (!canPlay("cut", 60)) return;
    noiseBurst(0.09, 2400, 0.07);
    tone(780, 320, 0.08, "triangle", 0.05);
  }

  function playDelete() {
    if (!canPlay("del", 45)) return;
    tone(320, 160, 0.09, "sine", 0.06);
  }

  function playValve(isOpen) {
    if (!canPlay("valve", 70)) return;
    if (isOpen) {
      tone(290, 440, 0.09, "triangle", 0.065);
    } else {
      tone(420, 260, 0.09, "triangle", 0.065);
    }
  }

  function playFlowStart() {
    if (!canPlay("flow", 180)) return;
    noiseBurst(0.28, 650, 0.055);
    tone(220, 330, 0.18, "sine", 0.05);
    tone(330, 440, 0.22, "sine", 0.04, 0.07);
  }

  function playDrop() {
    if (!canPlay("drop", 95)) return;
    tone(560, 980, 0.09, "sine", 0.055);
  }

  function playLeak() {
    if (!canPlay("leak", 280)) return;
    noiseBurst(0.16, 1500, 0.06);
    tone(240, 190, 0.14, "sawtooth", 0.03);
  }

  function playError() {
    if (!canPlay("err", 120)) return;
    tone(210, 155, 0.14, "triangle", 0.07);
  }

  function playHint() {
    if (!canPlay("hint", 160)) return;
    tone(660, 660, 0.14, "sine", 0.055);
    tone(880, 880, 0.18, "sine", 0.045, 0.08);
  }

  function playWin() {
    if (!canPlay("win", 500)) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      tone(f, f, 0.28, "sine", 0.065, idx * 0.08);
    });
  }

  root.ConnectPipeAudio = {
    setEnabled,
    isEnabled,
    unlock,
    playPlace,
    playConnect,
    playRotate,
    playCut,
    playDelete,
    playValve,
    playFlowStart,
    playDrop,
    playLeak,
    playError,
    playHint,
    playWin
  };
})(window);
