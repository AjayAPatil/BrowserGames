/* ============================================================================
   Graph Paper Kids Academy — Reusable Offline Audio Manager
   1. Plays locally stored WAV effects in ./assets/audio/effects/
   2. Supports optional recorded voice files in ./assets/audio/{english,marathi}/
   3. Falls back cleanly to Web Audio API synth + offline speechSynthesis
      (zero 404 console errors, zero online API dependency!)
   4. Optional gentle background music-box loop controlled by Parent Settings
   ============================================================================ */
(function () {
  "use strict";
  window.GPKA = window.GPKA || {};

  // Register any local voice recordings placed inside assets/audio/english or marathi
  // Example: english: ["letter-a.mp3", "word-apple.mp3", "num-1.mp3"]
  window.GPKA.AUDIO_FILES = {
    english: [],
    marathi: []
  };

  const EFFECT_FILES = {
    tap: "./assets/audio/effects/tap.wav",
    pop: "./assets/audio/effects/pop.wav",
    correct: "./assets/audio/effects/correct.wav",
    wrong: "./assets/audio/effects/wrong.wav",
    star: "./assets/audio/effects/star.wav",
    win: "./assets/audio/effects/win.wav"
  };

  const effectCache = {};
  const pulseTimers = new WeakMap();
  let cachedVoices = [];
  let activeVoiceAudio = null;
  let audioCtx = null;
  let musicTimer = null;
  let musicStep = 0;

  function refreshVoices() {
    if (!("speechSynthesis" in window)) return;
    try {
      cachedVoices = window.speechSynthesis.getVoices() || [];
    } catch (e) {}
  }

  if ("speechSynthesis" in window) {
    refreshVoices();
    if ("onvoiceschanged" in window.speechSynthesis) {
      window.speechSynthesis.onvoiceschanged = refreshVoices;
    }
  }

  function stopActiveVoice() {
    if (activeVoiceAudio) {
      try {
        activeVoiceAudio.pause();
        activeVoiceAudio.currentTime = 0;
      } catch (e) {}
      activeVoiceAudio = null;
    }
  }

  function ensureContext() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function isSoundOn() {
    return Boolean(window.GPKA.progress.getState().sound);
  }

  function isMusicOn() {
    return Boolean(window.GPKA.progress.getState().music);
  }

  function preloadEffects() {
    Object.keys(EFFECT_FILES).forEach((name) => {
      try {
        const a = new Audio();
        a.preload = "auto";
        a.src = EFFECT_FILES[name];
        effectCache[name] = a;
      } catch (e) {}
    });
  }

  function synthTone(freq, dur, type, vol, delay) {
    const ctx = ensureContext();
    if (!ctx) return;
    const start = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(vol || 0.14, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  function synthFallback(name) {
    switch (name) {
      case "tap":
        synthTone(560, 0.07, "sine", 0.09);
        break;
      case "pop":
        synthTone(440, 0.08, "triangle", 0.12);
        synthTone(660, 0.09, "sine", 0.09, 0.03);
        break;
      case "correct":
        synthTone(523.25, 0.14, "triangle", 0.14, 0);
        synthTone(659.25, 0.14, "triangle", 0.14, 0.09);
        synthTone(783.99, 0.28, "sine", 0.16, 0.18);
        break;
      case "wrong":
        synthTone(310, 0.16, "sine", 0.10, 0);
        synthTone(260, 0.20, "sine", 0.09, 0.12);
        break;
      case "star":
        synthTone(587.33, 0.12, "sine", 0.13, 0);
        synthTone(783.99, 0.12, "sine", 0.14, 0.08);
        synthTone(1046.5, 0.28, "triangle", 0.16, 0.16);
        break;
      case "win":
        [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
          synthTone(f, idx === 3 ? 0.36 : 0.14, "triangle", 0.15, idx * 0.10);
        });
        break;
      default:
        synthTone(520, 0.09, "sine", 0.1);
    }
  }

  function playEffect(name) {
    if (!isSoundOn()) return;
    ensureContext();
    const cached = effectCache[name];
    if (cached && cached.readyState >= 2) {
      try {
        cached.currentTime = 0;
        const p = cached.play();
        if (p && typeof p.catch === "function") {
          p.catch(() => synthFallback(name));
        }
        return;
      } catch (e) {}
    }
    synthFallback(name);
  }

  function playCountChime(n) {
    if (!isSoundOn()) return;
    // Gentle ascending pentatonic note for each tapped object
    const notes = [392, 440, 493.88, 523.25, 587.33, 659.25, 783.99, 880];
    const f = notes[(Math.max(1, n) - 1) % notes.length];
    synthTone(f, 0.16, "triangle", 0.13);
  }

  function pulseButton(el) {
    if (!el) return;
    const prev = pulseTimers.get(el);
    if (prev) clearTimeout(prev);
    el.classList.remove("speaking");
    void el.offsetWidth;
    el.classList.add("speaking");
    const timer = setTimeout(() => {
      el.classList.remove("speaking");
      pulseTimers.delete(el);
    }, 1250);
    pulseTimers.set(el, timer);
  }

  function tryLocalVoiceFile(folder, fileName, onFail) {
    const list = (window.GPKA.AUDIO_FILES && window.GPKA.AUDIO_FILES[folder]) || [];
    if (!list.includes(fileName)) return false;
    try {
      stopActiveVoice();
      const a = new Audio(`./assets/audio/${folder}/${fileName}`);
      activeVoiceAudio = a;
      a.addEventListener("ended", () => {
        if (activeVoiceAudio === a) activeVoiceAudio = null;
      }, { once: true });
      const p = a.play();
      if (p && typeof p.catch === "function") {
        p.catch(() => {
          if (activeVoiceAudio === a) activeVoiceAudio = null;
          if (onFail) onFail();
        });
      }
      return true;
    } catch (e) {
      activeVoiceAudio = null;
      return false;
    }
  }

  function speakLocalTTS(text, langCode) {
    if (!("speechSynthesis" in window)) {
      synthFallback("pop");
      return;
    }
    try {
      stopActiveVoice();
      window.speechSynthesis.cancel();
      const voices = cachedVoices.length ? cachedVoices : (window.speechSynthesis.getVoices() || []);
      if (voices.length && !cachedVoices.length) cachedVoices = voices;
      const prefix = langCode.split("-")[0].toLowerCase();
      // Prefer a local/offline voice matching the language
      let match = voices.find((v) => v.localService && v.lang.toLowerCase().startsWith(prefix));
      if (!match) match = voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
      if (!match && prefix === "mr") {
        // Marathi Devanagari fallback to Hindi voice if installed on Android
        match = voices.find((v) => v.lang.toLowerCase().startsWith("hi"));
      }
      // Always provide a soft musical cue first so kids hear instant feedback
      synthTone(prefix === "mr" ? 659.25 : 587.33, 0.11, "sine", 0.08);
      if (voices.length > 0 && !match) return;
      const utt = new SpeechSynthesisUtterance(text);
      if (match) {
        utt.voice = match;
        utt.lang = match.lang || langCode;
      } else {
        utt.lang = langCode;
      }
      utt.rate = 0.85; // Gentle slow pace for 4-5 year olds
      utt.pitch = 1.08;
      window.speechSynthesis.speak(utt);
    } catch (e) {
      synthFallback("pop");
    }
  }

  function speakLetter(item, btnEl) {
    pulseButton(btnEl);
    if (!isSoundOn()) return;
    ensureContext();
    const file = `letter-${item.audioEn}.mp3`;
    if (!tryLocalVoiceFile("english", file, () => speakLocalTTS(`${item.letter}`, "en-US"))) {
      speakLocalTTS(`${item.letter}`, "en-US");
    }
  }

  function speakWordEn(item, btnEl) {
    pulseButton(btnEl);
    if (!isSoundOn()) return;
    ensureContext();
    const file = `word-${item.audioWord}.mp3`;
    if (!tryLocalVoiceFile("english", file, () => speakLocalTTS(`${item.letter} for ${item.word}`, "en-US"))) {
      speakLocalTTS(`${item.letter} for ${item.word}`, "en-US");
    }
  }

  function speakWordMr(item, btnEl) {
    pulseButton(btnEl);
    if (!isSoundOn()) return;
    ensureContext();
    const file = `word-${item.audioMr}.mp3`;
    if (!tryLocalVoiceFile("marathi", file, () => speakLocalTTS(item.marathi, "mr-IN"))) {
      speakLocalTTS(item.marathi, "mr-IN");
    }
  }

  function speakNumberEn(item, btnEl) {
    pulseButton(btnEl);
    if (!isSoundOn()) return;
    ensureContext();
    const file = `num-${item.value}.mp3`;
    if (!tryLocalVoiceFile("english", file, () => speakLocalTTS(item.en, "en-US"))) {
      speakLocalTTS(item.en, "en-US");
    }
  }

  function speakNumberMr(item, btnEl) {
    pulseButton(btnEl);
    if (!isSoundOn()) return;
    ensureContext();
    const file = `num-${item.value}.mp3`;
    if (!tryLocalVoiceFile("marathi", file, () => speakLocalTTS(item.mr, "mr-IN"))) {
      speakLocalTTS(item.mr, "mr-IN");
    }
  }

  function speakPhrase(text, lang, btnEl) {
    pulseButton(btnEl);
    if (!isSoundOn()) return;
    ensureContext();
    speakLocalTTS(text, lang === "mr" ? "mr-IN" : "en-US");
  }

  // Gentle music-box loop (off by default, toggleable in Parent Settings)
  const MELODY = [523.25, 0, 659.25, 0, 783.99, 659.25, 587.33, 0, 523.25, 0, 392, 0, 440, 523.25, 587.33, 0];

  function startMusic() {
    if (musicTimer || !isMusicOn()) return;
    musicTimer = setInterval(() => {
      if (!isMusicOn() || !isSoundOn()) return;
      const f = MELODY[musicStep % MELODY.length];
      musicStep++;
      if (f > 0) synthTone(f, 0.42, "sine", 0.028);
    }, 520);
  }

  function stopMusic() {
    if (musicTimer) {
      clearInterval(musicTimer);
      musicTimer = null;
    }
  }

  function syncMusic() {
    if (!document.hidden && isMusicOn() && isSoundOn()) startMusic();
    else stopMusic();
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      stopMusic();
      stopActiveVoice();
      if ("speechSynthesis" in window) {
        try { window.speechSynthesis.cancel(); } catch (e) {}
      }
    } else {
      syncMusic();
    }
  });

  preloadEffects();

  window.GPKA.audio = {
    playEffect,
    playCountChime,
    speakLetter,
    speakWordEn,
    speakWordMr,
    speakNumberEn,
    speakNumberMr,
    speakPhrase,
    syncMusic,
    unlockAudio: ensureContext
  };
})();
