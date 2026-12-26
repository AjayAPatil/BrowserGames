/* ============================================================================
   Fruit Slice — Procedural Web Audio Module
   Gentle, relaxing synthesized SFX + optional ambient orchard pad.
   Strictly gesture-gated (AudioContext created only after user interaction).
   Zero external audio files; 100% offline.
   ============================================================================ */
(function (root) {
  "use strict";

  const NS = (root.FruitSlice = root.FruitSlice || {});

  const PENTATONIC = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];

  function createAudio(opts) {
    const options = opts || {};
    let soundEnabled = options.soundEnabled !== false;
    let musicEnabled = Boolean(options.musicEnabled);

    let ctx = null;
    let noiseBuffer = null;
    let musicTimer = null;
    let musicGain = null;
    let musicStep = 0;
    let lastSliceTime = 0;
    let unlocked = false;

    function ensureContext() {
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

    function getNoiseBuffer(ac) {
      if (noiseBuffer && noiseBuffer.sampleRate === ac.sampleRate) return noiseBuffer;
      const len = Math.floor(ac.sampleRate * 0.25);
      const buffer = ac.createBuffer(1, len, ac.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      noiseBuffer = buffer;
      return buffer;
    }

    function unlock() {
      unlocked = true;
      if (!soundEnabled && !musicEnabled) return Promise.resolve(false);
      const ac = ensureContext();
      if (!ac) return Promise.resolve(false);
      if (ac.state === "suspended") {
        return ac.resume().then(() => {
          if (musicEnabled) startAmbientLoop();
          return ac.state === "running";
        }).catch(() => false);
      }
      if (musicEnabled) startAmbientLoop();
      return Promise.resolve(ac.state === "running");
    }

    function suspend() {
      stopAmbientLoop();
      if (ctx && ctx.state === "running") {
        try {
          ctx.suspend().catch(() => {});
        } catch (err) {
          // Ignore suspend restrictions
        }
      }
    }

    function setSoundEnabled(next) {
      soundEnabled = Boolean(next);
      if (!soundEnabled && !musicEnabled) suspend();
      else if (soundEnabled && unlocked) unlock();
      return soundEnabled;
    }

    function setMusicEnabled(next) {
      musicEnabled = Boolean(next);
      if (musicEnabled && unlocked) {
        unlock().then((ok) => {
          if (ok && musicEnabled) startAmbientLoop();
        });
      } else {
        stopAmbientLoop();
      }
      return musicEnabled;
    }

    function canPlaySound() {
      return soundEnabled && unlocked && ctx && ctx.state === "running";
    }

    function playSoftTone(freq, slideTo, duration, volume, type, delay) {
      if (!canPlaySound()) return;
      try {
        const now = ctx.currentTime + (delay || 0);
        const dur = Math.max(0.03, duration || 0.14);
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type || "sine";
        osc.frequency.setValueAtTime(Math.max(40, freq), now);
        if (slideTo) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + dur);
        }
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(Math.min(0.18, volume || 0.06), now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + dur + 0.02);
      } catch (err) {
        // Ignore audio scheduling errors
      }
    }

    function playSlice(pitchShift) {
      if (!canPlaySound()) return;
      const nowMs = performance.now();
      if (nowMs - lastSliceTime < 38) return;
      lastSliceTime = nowMs;

      try {
        const now = ctx.currentTime;
        const shift = pitchShift || 1;

        // Soft filtered whoosh (crisp juicy swish, never harsh)
        const src = ctx.createBufferSource();
        src.buffer = getNoiseBuffer(ctx);
        const filter = ctx.createBiquadFilter();
        filter.type = "bandpass";
        filter.Q.setValueAtTime(1.8, now);
        filter.frequency.setValueAtTime(1750 * shift, now);
        filter.frequency.exponentialRampToValueAtTime(620 * shift, now + 0.11);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.09, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);

        src.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        src.start(now);
        src.stop(now + 0.14);

        // Gentle juicy pop harmonic
        playSoftTone(410 * shift, 560 * shift, 0.095, 0.045, "sine", 0);
      } catch (err) {
        // Ignore
      }
    }

    function playGolden() {
      if (!canPlaySound()) return;
      // Warm sparkling pentatonic arpeggio
      playSoftTone(523.25, 523.25, 0.34, 0.065, "triangle", 0);
      playSoftTone(659.25, 659.25, 0.36, 0.06, "sine", 0.055);
      playSoftTone(783.99, 783.99, 0.42, 0.06, "sine", 0.11);
      playSoftTone(1046.5, 1046.5, 0.52, 0.045, "sine", 0.17);
    }

    function playCombo(count) {
      if (!canPlaySound()) return;
      const idx = Math.min(PENTATONIC.length - 2, Math.max(0, (count || 2) - 2));
      const rootFreq = PENTATONIC[idx + 2] || 523.25;
      playSoftTone(rootFreq, rootFreq * 1.02, 0.22, 0.055, "triangle", 0.02);
      playSoftTone(rootFreq * 1.25, rootFreq * 1.26, 0.28, 0.05, "sine", 0.09);
    }

    function playClick() {
      if (!soundEnabled) return;
      if (!unlocked) {
        unlock().then((ok) => {
          if (ok) playSoftTone(480, 560, 0.06, 0.038, "sine", 0);
        });
        return;
      }
      playSoftTone(480, 560, 0.06, 0.038, "sine", 0);
    }

    function playSessionEnd() {
      if (!canPlaySound()) return;
      playSoftTone(392.0, 392.0, 0.4, 0.05, "sine", 0);
      playSoftTone(493.88, 493.88, 0.42, 0.045, "sine", 0.12);
      playSoftTone(587.33, 587.33, 0.55, 0.048, "sine", 0.24);
    }

    function scheduleAmbientChord() {
      if (!musicEnabled || !ctx || ctx.state !== "running") return;
      const chords = [
        [261.63, 329.63, 392.0], // C major
        [220.0, 261.63, 329.63], // A minor
        [174.61, 220.0, 261.63], // F major
        [196.0, 246.94, 293.66]  // G major
      ];
      const chord = chords[musicStep % chords.length];
      musicStep += 1;

      if (!musicGain) {
        musicGain = ctx.createGain();
        musicGain.gain.setValueAtTime(0.28, ctx.currentTime);
        musicGain.connect(ctx.destination);
      }

      const now = ctx.currentTime;
      chord.forEach((freq, i) => {
        try {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(freq, now + i * 0.06);
          g.gain.setValueAtTime(0.0001, now + i * 0.06);
          g.gain.linearRampToValueAtTime(0.028, now + 0.9 + i * 0.06);
          g.gain.linearRampToValueAtTime(0.0001, now + 3.6 + i * 0.06);
          osc.connect(g);
          g.connect(musicGain);
          osc.start(now + i * 0.06);
          osc.stop(now + 3.75 + i * 0.06);
        } catch (err) {
          // Ignore
        }
      });
    }

    function startAmbientLoop() {
      if (musicTimer || !musicEnabled || !ctx || ctx.state !== "running") return;
      scheduleAmbientChord();
      musicTimer = root.setInterval(scheduleAmbientChord, 3800);
    }

    function stopAmbientLoop() {
      if (musicTimer) {
        root.clearInterval(musicTimer);
        musicTimer = null;
      }
    }

    function destroy() {
      stopAmbientLoop();
      if (ctx) {
        try {
          ctx.close().catch(() => {});
        } catch (err) {
          // Ignore
        }
        ctx = null;
      }
      musicGain = null;
      noiseBuffer = null;
    }

    return {
      unlock,
      suspend,
      setSoundEnabled,
      setMusicEnabled,
      isSoundEnabled: () => soundEnabled,
      isMusicEnabled: () => musicEnabled,
      pauseMusic: stopAmbientLoop,
      resumeMusic: () => {
        if (musicEnabled && unlocked && ctx && ctx.state === "running") {
          startAmbientLoop();
        }
      },
      playSlice,
      playGolden,
      playCombo,
      playClick,
      playSessionEnd,
      destroy
    };
  }

  NS.createAudio = createAudio;
})(window);
