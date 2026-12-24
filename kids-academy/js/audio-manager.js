/* ============================================================================
   Graph Paper Kids Academy — Reusable Offline Audio Manager
   1. Local WAV effects in ./assets/audio/effects/
   2. Optional recorded voices in ./assets/audio/{english,marathi}/
   3. Offline Web Audio API synth cues + gentle animal sound synthesizer
   4. speechSynthesis fallback with Marathi voice availability detection
   5. Repeat-last-audio support & gentle background music-box toggle
   ============================================================================ */
(function () {
  "use strict";
  window.GPKA = window.GPKA || {};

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
  let lastSpoken = null; // { text, lang }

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

  function hasMarathiVoice() {
    const voices = cachedVoices.length ? cachedVoices : (("speechSynthesis" in window && window.speechSynthesis.getVoices()) || []);
    return voices.some((v) => {
      const l = (v.lang || "").toLowerCase();
      return l.startsWith("mr") || l.startsWith("hi");
    });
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

  function stopSpeech() {
    stopActiveVoice();
    if ("speechSynthesis" in window) {
      try { window.speechSynthesis.cancel(); } catch (e) {}
    }
  }

  function getAvailableVoices() {
    if (cachedVoices.length) return cachedVoices;
    if (!("speechSynthesis" in window)) return [];
    try {
      const v = window.speechSynthesis.getVoices() || [];
      if (v.length) cachedVoices = v;
      return v;
    } catch (e) {
      return [];
    }
  }

  function pickBestVoice(voices, langCode) {
    if (!voices || !voices.length) return { voice: null, exactMatch: false, isFallback: false };
    const normalized = (langCode || "en-IN").toLowerCase();
    const prefix = normalized.split("-")[0];

    // 1. Exact locale match (local voice preferred first)
    let v = voices.find((it) => it.localService && (it.lang || "").toLowerCase() === normalized);
    if (!v) v = voices.find((it) => (it.lang || "").toLowerCase() === normalized);
    if (v) return { voice: v, exactMatch: true, isFallback: false };

    // 2. Same language prefix (e.g. mr-*, en-GB, en-US)
    v = voices.find((it) => it.localService && (it.lang || "").toLowerCase().startsWith(prefix));
    if (!v) v = voices.find((it) => (it.lang || "").toLowerCase().startsWith(prefix));
    if (v) return { voice: v, exactMatch: prefix === "mr", isFallback: prefix !== "mr" && normalized === "en-in" };

    // 3. For Marathi, fall back gracefully to Hindi (Devanagari script) if available
    if (prefix === "mr") {
      v = voices.find((it) => it.localService && (it.lang || "").toLowerCase().startsWith("hi-in"));
      if (!v) v = voices.find((it) => (it.lang || "").toLowerCase().startsWith("hi"));
      if (v) return { voice: v, exactMatch: false, isFallback: true };
    }

    return { voice: null, exactMatch: false, isFallback: false };
  }

  function getVoiceInfo(langCode) {
    if (!("speechSynthesis" in window)) {
      return { supported: false, loaded: true, exactMatch: false, isFallback: false, matchedLang: "", voiceName: "" };
    }
    const voices = getAvailableVoices();
    if (!voices.length) {
      return { supported: true, loaded: false, exactMatch: false, isFallback: false, matchedLang: "", voiceName: "" };
    }
    const picked = pickBestVoice(voices, langCode);
    return {
      supported: true,
      loaded: true,
      exactMatch: picked.exactMatch,
      isFallback: picked.isFallback,
      matchedLang: picked.voice ? (picked.voice.lang || "") : "",
      voiceName: picked.voice ? (picked.voice.name || "") : ""
    };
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

  function synthTone(freq, dur, type, vol, delay, endFreq) {
    const ctx = ensureContext();
    if (!ctx) return;
    const start = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), start + dur);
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
    const notes = [392, 440, 493.88, 523.25, 587.33, 659.25, 783.99, 880];
    const f = notes[(Math.max(1, n) - 1) % notes.length];
    synthTone(f, 0.16, "triangle", 0.13);
  }

  // Synthesized cute offline animal sounds (zero external files!)
  function playAnimalSound(animalId) {
    if (!isSoundOn()) return;
    ensureContext();
    switch (animalId) {
      case "cow":
        synthTone(190, 0.48, "sawtooth", 0.08, 0, 155);
        synthTone(165, 0.42, "sawtooth", 0.07, 0.32, 130);
        break;
      case "dog":
        synthTone(320, 0.12, "triangle", 0.14, 0, 190);
        synthTone(340, 0.14, "triangle", 0.14, 0.2, 180);
        break;
      case "cat":
        synthTone(520, 0.22, "sine", 0.12, 0, 740);
        synthTone(720, 0.26, "sine", 0.11, 0.18, 460);
        break;
      case "elephant":
        synthTone(240, 0.38, "sawtooth", 0.09, 0, 620);
        break;
      case "lion":
        synthTone(140, 0.38, "sawtooth", 0.1, 0, 95);
        synthTone(120, 0.35, "triangle", 0.11, 0.12, 75);
        break;
      case "tiger":
        synthTone(160, 0.3, "sawtooth", 0.09, 0, 105);
        synthTone(135, 0.28, "sawtooth", 0.09, 0.22, 90);
        break;
      case "rabbit":
        synthTone(680, 0.09, "sine", 0.12, 0, 920);
        synthTone(780, 0.09, "sine", 0.11, 0.14, 1040);
        break;
      case "monkey":
        synthTone(520, 0.12, "triangle", 0.12, 0, 780);
        synthTone(560, 0.12, "triangle", 0.12, 0.16, 840);
        synthTone(760, 0.14, "triangle", 0.11, 0.32, 490);
        break;
      default:
        synthFallback("pop");
    }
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

  function speakLocalTTS(text, langCode, opts) {
    lastSpoken = { text, lang: langCode };
    if (!("speechSynthesis" in window)) {
      if (!opts || !opts.silentFallback) synthFallback("pop");
      return false;
    }
    try {
      stopSpeech();
      const voices = getAvailableVoices();
      const picked = pickBestVoice(voices, langCode);
      const prefix = (langCode || "en-IN").split("-")[0].toLowerCase();
      if (!opts || !opts.noChime) {
        synthTone(prefix === "mr" ? 659.25 : 587.33, 0.11, "sine", 0.08);
      }
      if (voices.length > 0 && !picked.voice) return false;
      const utt = new SpeechSynthesisUtterance(text);
      if (picked.voice) {
        utt.voice = picked.voice;
        utt.lang = picked.voice.lang || langCode;
      } else {
        utt.lang = langCode;
      }
      utt.rate = (opts && typeof opts.rate === "number") ? opts.rate : 0.85;
      utt.pitch = (opts && typeof opts.pitch === "number") ? opts.pitch : 1.05;
      window.speechSynthesis.speak(utt);
      return true;
    } catch (e) {
      if (!opts || !opts.silentFallback) synthFallback("pop");
      return false;
    }
  }

  function speakMemoryCard(payload) {
    if (!payload || !payload.text) return;
    lastSpoken = { text: payload.text, lang: payload.lang || "en-IN" };
    if (!isSoundOn()) return;
    ensureContext();
    // Always cancel any existing speech or audio first to avoid overlap during rapid taps
    stopSpeech();
    const langCode = payload.lang || "en-IN";
    if (payload.audioFolder && payload.audioFile) {
      if (tryLocalVoiceFile(payload.audioFolder, payload.audioFile, () => speakLocalTTS(payload.text, langCode, { noChime: true, silentFallback: true }))) {
        return;
      }
    }
    speakLocalTTS(payload.text, langCode, { noChime: true, silentFallback: true });
  }

  function repeatLast(btnEl) {
    pulseButton(btnEl);
    if (!isSoundOn()) return;
    ensureContext();
    if (lastSpoken) {
      speakLocalTTS(lastSpoken.text, lastSpoken.lang);
    } else {
      playEffect("pop");
    }
  }

  function speakLetter(item, btnEl) {
    pulseButton(btnEl);
    if (!isSoundOn()) return;
    ensureContext();
    const file = `letter-${item.audioEn}.mp3`;
    if (!tryLocalVoiceFile("english", file, () => speakLocalTTS(`${item.letter}`, "en-IN"))) {
      speakLocalTTS(`${item.letter}`, "en-IN");
    }
  }

  function speakWordEn(item, btnEl) {
    pulseButton(btnEl);
    if (!isSoundOn()) return;
    ensureContext();
    const file = `word-${item.audioWord}.mp3`;
    if (!tryLocalVoiceFile("english", file, () => speakLocalTTS(`${item.letter} for ${item.word}`, "en-IN"))) {
      speakLocalTTS(`${item.letter} for ${item.word}`, "en-IN");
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

  function speakMarathiChar(item, btnEl) {
    pulseButton(btnEl);
    if (!isSoundOn()) return;
    ensureContext();
    const file = `${item.audioKey}.mp3`;
    if (!tryLocalVoiceFile("marathi", file, () => speakLocalTTS(`${item.letter}, ${item.wordMr}`, "mr-IN"))) {
      speakLocalTTS(`${item.letter}, ${item.wordMr}`, "mr-IN");
    }
  }

  function speakNumberEn(item, btnEl) {
    pulseButton(btnEl);
    if (!isSoundOn()) return;
    ensureContext();
    const file = `num-${item.value}.mp3`;
    if (!tryLocalVoiceFile("english", file, () => speakLocalTTS(item.en, "en-IN"))) {
      speakLocalTTS(item.en, "en-IN");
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
    const code = lang === "mr" ? "mr-IN" : "en-IN";
    speakLocalTTS(text, code);
  }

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
    playAnimalSound,
    speakLetter,
    speakWordEn,
    speakWordMr,
    speakMarathiChar,
    speakNumberEn,
    speakNumberMr,
    speakPhrase,
    speakMemoryCard,
    stopSpeech,
    repeatLast,
    hasMarathiVoice,
    getVoiceInfo,
    syncMusic,
    unlockAudio: ensureContext
  };
})();
