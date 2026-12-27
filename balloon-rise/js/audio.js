/* ============================================================================
   Balloon Rise — Procedural Web Audio Engine
   Zero external assets. Separate Music & SFX volume + mute toggles.
   ============================================================================ */
(function (root) {
  "use strict";

  let ctx = null;
  let musicGain = null;
  let sfxGain = null;
  let musicTimer = null;
  let stepIdx = 0;
  let isRelaxedMusic = false;
  let unlocked = false;

  const settings = {
    musicEnabled: true,
    sfxEnabled: true,
    musicVolume: 0.45,
    sfxVolume: 0.7
  };

  // Cheerful major pentatonic melody & warm bass (Hz)
  const MELODY_NORMAL = [523.25, 659.25, 783.99, 659.25, 587.33, 659.25, 523.25, 392.0, 440.0, 523.25, 659.25, 783.99, 880.0, 783.99, 659.25, 523.25];
  const MELODY_RELAXED = [392.0, 440.0, 523.25, 587.33, 523.25, 440.0, 392.0, 329.63, 392.0, 523.25, 659.25, 587.33, 523.25, 440.0, 392.0, 329.63];
  const BASS_CHORDS = [130.81, 164.81, 174.61, 196.0];

  function ensureContext() {
    if (ctx) return ctx;
    const AudioCtx = root.AudioContext || root.webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      ctx = new AudioCtx();
      musicGain = ctx.createGain();
      sfxGain = ctx.createGain();
      musicGain.gain.value = settings.musicEnabled ? settings.musicVolume * 0.28 : 0;
      sfxGain.gain.value = settings.sfxEnabled ? settings.sfxVolume * 0.65 : 0;
      musicGain.connect(ctx.destination);
      sfxGain.connect(ctx.destination);
    } catch (err) {
      return null;
    }
    return ctx;
  }

  function applySettings(s) {
    if (!s) return;
    settings.musicEnabled = !!s.musicEnabled;
    settings.sfxEnabled = !!s.sfxEnabled;
    if (typeof s.musicVolume === "number") settings.musicVolume = Math.max(0, Math.min(1, s.musicVolume));
    if (typeof s.sfxVolume === "number") settings.sfxVolume = Math.max(0, Math.min(1, s.sfxVolume));
    if (musicGain && ctx) {
      musicGain.gain.setTargetAtTime(settings.musicEnabled ? settings.musicVolume * 0.28 : 0, ctx.currentTime, 0.05);
    }
    if (sfxGain && ctx) {
      sfxGain.gain.setTargetAtTime(settings.sfxEnabled ? settings.sfxVolume * 0.65 : 0, ctx.currentTime, 0.03);
    }
  }

  function unlock() {
    const c = ensureContext();
    if (!c) return;
    if (c.state === "suspended") {
      c.resume().catch(() => {});
    }
    unlocked = true;
  }

  function playTone(freq, duration, type, volume, endFreq, dest, delay) {
    const c = ensureContext();
    if (!c || !dest) return;
    const now = c.currentTime + (delay || 0);
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq && endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(volume, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(dest);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playNoise(duration, volume, filterFreq, delay) {
    const c = ensureContext();
    if (!c || !sfxGain) return;
    const now = c.currentTime + (delay || 0);
    const len = Math.max(1, Math.floor(c.sampleRate * duration));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = filterFreq || 1200;
    const g = c.createGain();
    g.gain.setValueAtTime(volume, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter);
    filter.connect(g);
    g.connect(sfxGain);
    src.start(now);
  }

  function startMusic(relaxed) {
    isRelaxedMusic = !!relaxed;
    if (musicTimer) return;
    const tickMs = isRelaxedMusic ? 560 : 390;
    musicTimer = setInterval(() => {
      if (!unlocked || !settings.musicEnabled || !ctx || ctx.state !== "running") return;
      const notes = isRelaxedMusic ? MELODY_RELAXED : MELODY_NORMAL;
      const n = notes[stepIdx % notes.length];
      playTone(n, isRelaxedMusic ? 0.55 : 0.34, "sine", isRelaxedMusic ? 0.22 : 0.16, n * 0.998, musicGain, 0);
      if (stepIdx % 4 === 0) {
        const bass = BASS_CHORDS[Math.floor(stepIdx / 4) % BASS_CHORDS.length];
        playTone(bass, isRelaxedMusic ? 1.5 : 1.0, "triangle", 0.16, bass, musicGain, 0);
      }
      if (isRelaxedMusic && stepIdx % 2 === 1) {
        playTone(n * 1.5, 0.38, "sine", 0.06, n * 1.5, musicGain, 0.08);
      }
      stepIdx++;
    }, tickMs);
  }

  function stopMusic() {
    if (musicTimer) {
      clearInterval(musicTimer);
      musicTimer = null;
    }
  }

  function switchMusicMode(relaxed) {
    if (isRelaxedMusic === !!relaxed && musicTimer) return;
    stopMusic();
    startMusic(relaxed);
  }

  const sfx = {
    coin(combo) {
      if (!settings.sfxEnabled) return;
      const pitch = 1 + Math.min(0.6, (combo || 0) * 0.06);
      playTone(784 * pitch, 0.09, "sine", 0.28, 988 * pitch, sfxGain, 0);
      playTone(1046.5 * pitch, 0.14, "sine", 0.22, 1318 * pitch, sfxGain, 0.055);
    },
    star() {
      if (!settings.sfxEnabled) return;
      [659.25, 880, 1174.66, 1567.98].forEach((f, i) => {
        playTone(f, 0.16, "triangle", 0.24, f * 1.02, sfxGain, i * 0.05);
      });
    },
    balloon() {
      if (!settings.sfxEnabled) return;
      playTone(380, 0.15, "sine", 0.28, 720, sfxGain, 0);
      playTone(580, 0.18, "triangle", 0.2, 920, sfxGain, 0.06);
    },
    pop() {
      if (!settings.sfxEnabled) return;
      playTone(260, 0.09, "sawtooth", 0.38, 65, sfxGain, 0);
      playNoise(0.14, 0.45, 1600, 0);
    },
    breakBox(kind) {
      if (!settings.sfxEnabled) return;
      if (kind === "glass_block" || kind === "ice_block") {
        playTone(1450, 0.09, "triangle", 0.26, 620, sfxGain, 0);
        playNoise(0.12, 0.26, 3600, 0);
      } else if (kind === "bubble_wall") {
        playTone(620, 0.08, "sine", 0.22, 1180, sfxGain, 0);
      } else if (kind === "paper_wall") {
        playNoise(0.11, 0.25, 2200, 0);
      } else {
        playTone(220, 0.11, "square", 0.18, 95, sfxGain, 0);
        playNoise(0.13, 0.28, 700, 0);
      }
    },
    bounce() {
      if (!settings.sfxEnabled) return;
      playTone(280, 0.16, "sine", 0.22, 520, sfxGain, 0);
    },
    powerup() {
      if (!settings.sfxEnabled) return;
      [440, 554.37, 659.25, 880].forEach((f, i) => {
        playTone(f, 0.16, "triangle", 0.24, f * 1.05, sfxGain, i * 0.045);
      });
    },
    shield() {
      if (!settings.sfxEnabled) return;
      playTone(330, 0.25, "sine", 0.24, 660, sfxGain, 0);
      playTone(660, 0.3, "triangle", 0.16, 990, sfxGain, 0.08);
    },
    colourOrb() {
      if (!settings.sfxEnabled) return;
      playTone(523.25, 0.12, "sine", 0.22, 783.99, sfxGain, 0);
      playTone(783.99, 0.16, "sine", 0.22, 1046.5, sfxGain, 0.06);
    },
    float() {
      if (!settings.sfxEnabled) return;
      playTone(240, 0.1, "sine", 0.06, 310, sfxGain, 0);
    },
    checkpoint() {
      if (!settings.sfxEnabled) return;
      [523.25, 659.25, 783.99].forEach((f, i) => {
        playTone(f, 0.2, "triangle", 0.25, f, sfxGain, i * 0.07);
      });
    },
    levelComplete() {
      if (!settings.sfxEnabled) return;
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
        playTone(f, 0.26, "triangle", 0.28, f, sfxGain, i * 0.085);
      });
    },
    gameOver() {
      if (!settings.sfxEnabled) return;
      [440, 392, 349.23, 293.66].forEach((f, i) => {
        playTone(f, 0.28, "triangle", 0.22, f * 0.94, sfxGain, i * 0.11);
      });
    },
    click() {
      if (!settings.sfxEnabled) return;
      playTone(620, 0.055, "sine", 0.14, 740, sfxGain, 0);
    },
    thunder() {
      if (!settings.sfxEnabled) return;
      playNoise(0.35, 0.22, 340, 0);
    },
    mystery() {
      if (!settings.sfxEnabled) return;
      [493.88, 659.25, 783.99, 987.77, 1318.5].forEach((f, i) => {
        playTone(f, 0.14, "sine", 0.22, f * 1.03, sfxGain, i * 0.05);
      });
    },
    evolve() {
      if (!settings.sfxEnabled) return;
      [392, 523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach((f, i) => {
        playTone(f, 0.28, "triangle", 0.26, f * 1.04, sfxGain, i * 0.065);
      });
    },
    portal() {
      if (!settings.sfxEnabled) return;
      playTone(220, 0.42, "sine", 0.24, 880, sfxGain, 0);
      playTone(440, 0.38, "triangle", 0.2, 1320, sfxGain, 0.08);
    },
    island() {
      if (!settings.sfxEnabled) return;
      [523.25, 659.25, 783.99, 987.77, 1046.5].forEach((f, i) => {
        playTone(f, 0.24, "sine", 0.24, f * 1.01, sfxGain, i * 0.075);
      });
    },
    missionComplete() {
      if (!settings.sfxEnabled) return;
      [587.33, 739.99, 880, 1174.66].forEach((f, i) => {
        playTone(f, 0.22, "triangle", 0.25, f, sfxGain, i * 0.07);
      });
    }
  };

  root.BalloonAudio = {
    applySettings,
    unlock,
    startMusic,
    stopMusic,
    switchMusicMode,
    sfx
  };
})(window);
