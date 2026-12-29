/* ============================================================================
   Bridge Constructor — Procedural Web Audio Synthesizer
   Zero external audio files — works 100% offline.
   Respects user mute setting, gesture-unlocks safely, and throttles overlaps.
   ============================================================================ */
(function (root) {
  "use strict";

  const BC = (root.BC = root.BC || {});

  let ctx = null;
  let enabled = true;
  let engineNode = null;
  let engineGain = null;
  const lastAt = new Map();

  function getAC() {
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
    if (!enabled) return;
    const ac = getAC();
    if (!ac) return;
    if (ac.state === "suspended") {
      ac.resume().catch(() => {});
    }
  }

  function setEnabled(next) {
    enabled = Boolean(next);
    if (!enabled) stopEngine();
  }

  function isEnabled() {
    return enabled;
  }

  function canPlay(id, minMs) {
    if (!enabled) return false;
    const now = performance.now();
    const prev = lastAt.get(id) || 0;
    if (now - prev < (minMs || 40)) return false;
    lastAt.set(id, now);
    return true;
  }

  function tone(freq, opts) {
    if (!enabled) return;
    const o = opts || {};
    const ac = getAC();
    if (!ac || ac.state !== "running") return;
    try {
      const now = ac.currentTime + (o.delay || 0);
      const dur = Math.max(0.02, o.dur || 0.1);
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = o.type || "triangle";
      osc.frequency.setValueAtTime(Math.max(25, freq), now);
      if (o.slideTo) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(25, o.slideTo), now + dur);
      }
      const vol = Math.min(0.28, Math.max(0.001, o.vol || 0.08));
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    } catch (err) {
      // ignore audio restrictions
    }
  }

  function noiseBurst(dur, filterFreq, vol) {
    if (!enabled) return;
    const ac = getAC();
    if (!ac || ac.state !== "running") return;
    try {
      const sampleCount = Math.max(256, Math.floor(ac.sampleRate * dur));
      const buffer = ac.createBuffer(1, sampleCount, ac.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < sampleCount; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleCount * 0.4));
      }
      const src = ac.createBufferSource();
      src.buffer = buffer;
      const filter = ac.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = filterFreq || 600;
      filter.Q.value = 1.2;
      const gain = ac.createGain();
      gain.gain.value = Math.min(0.26, vol || 0.12);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ac.destination);
      src.start();
    } catch (err) {
      // ignore
    }
  }

  function playNodePlace() {
    if (!canPlay("node", 35)) return;
    unlock();
    tone(520, { type: "sine", dur: 0.06, slideTo: 690, vol: 0.07 });
  }

  function playBeamConnect(material) {
    if (!canPlay("beam", 45)) return;
    unlock();
    const pitchMap = {
      road: 240,
      wood: 320,
      steel: 520,
      cable: 740,
      concrete: 150,
      rope: 420
    };
    const f = pitchMap[material] || 320;
    const type = material === "steel" || material === "cable" ? "triangle" : "sine";
    tone(f, { type, dur: 0.09, slideTo: f * 1.18, vol: 0.09 });
    tone(f * 1.5, { type: "sine", dur: 0.06, delay: 0.03, vol: 0.04 });
  }

  function playDelete() {
    if (!canPlay("del", 50)) return;
    unlock();
    tone(280, { type: "triangle", dur: 0.08, slideTo: 130, vol: 0.07 });
  }

  function playError() {
    if (!canPlay("err", 120)) return;
    unlock();
    tone(190, { type: "sawtooth", dur: 0.11, slideTo: 140, vol: 0.05 });
  }

  function playBeamBreak(material) {
    if (!canPlay("break", 70)) return;
    const freq = material === "steel" || material === "cable" ? 1350 : material === "concrete" ? 280 : 620;
    noiseBurst(0.22, freq, 0.14);
    tone(material === "steel" ? 310 : 180, { type: "sawtooth", dur: 0.14, slideTo: 65, vol: 0.09 });
  }

  function playSplash() {
    if (!canPlay("splash", 200)) return;
    noiseBurst(0.45, 520, 0.16);
    tone(190, { type: "sine", dur: 0.25, slideTo: 70, vol: 0.08 });
  }

  function playVehicleCross() {
    if (!canPlay("cross", 120)) return;
    tone(523.25, { type: "triangle", dur: 0.12, vol: 0.09 });
    tone(659.25, { type: "triangle", dur: 0.14, delay: 0.08, vol: 0.09 });
  }

  function playSuccess() {
    if (!canPlay("win", 250)) return;
    stopEngine();
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      tone(n, { type: "triangle", dur: 0.26, delay: i * 0.09, vol: 0.1 });
    });
  }

  function playFailure() {
    if (!canPlay("fail", 250)) return;
    stopEngine();
    tone(293.66, { type: "sawtooth", dur: 0.22, slideTo: 220, vol: 0.07 });
    tone(196, { type: "sawtooth", dur: 0.34, delay: 0.16, slideTo: 120, vol: 0.08 });
  }

  function startEngine(heavy) {
    if (!enabled) return;
    const ac = getAC();
    if (!ac || ac.state !== "running") return;
    stopEngine();
    try {
      const osc = ac.createOscillator();
      const filter = ac.createBiquadFilter();
      const gain = ac.createGain();
      osc.type = "sawtooth";
      osc.frequency.value = heavy ? 52 : 76;
      filter.type = "lowpass";
      filter.frequency.value = heavy ? 170 : 260;
      gain.gain.value = 0.022;
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ac.destination);
      osc.start();
      engineNode = osc;
      engineGain = gain;
    } catch (err) {
      // ignore
    }
  }

  function updateEngine(speedRatio) {
    if (!engineNode || !ctx || ctx.state !== "running") return;
    try {
      const base = 54;
      engineNode.frequency.setTargetAtTime(base + Math.max(0, Math.min(1, speedRatio)) * 42, ctx.currentTime, 0.08);
    } catch (err) {
      // ignore
    }
  }

  function stopEngine() {
    if (engineNode) {
      try {
        engineNode.stop();
        engineNode.disconnect();
      } catch (err) {
        // ignore
      }
      engineNode = null;
    }
    if (engineGain) {
      try {
        engineGain.disconnect();
      } catch (err) {
        // ignore
      }
      engineGain = null;
    }
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopEngine();
  });

  root.addEventListener("pointerdown", () => unlock(), { once: true, passive: true });
  root.addEventListener("keydown", () => unlock(), { once: true, passive: true });

  BC.audio = {
    unlock,
    setEnabled,
    isEnabled,
    playNodePlace,
    playBeamConnect,
    playDelete,
    playError,
    playBeamBreak,
    playSplash,
    playVehicleCross,
    playSuccess,
    playFailure,
    startEngine,
    updateEngine,
    stopEngine
  };
})(window);
