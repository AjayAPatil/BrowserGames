/* ============================================================================
   Typing Master — Audio & Speech Module (js/audio.js)
   100% offline synthesized Web Audio tones + SpeechSynthesis pronunciation
   supporting English and Marathi with safe browser fallbacks.
   ============================================================================ */
(function (window) {
  "use strict";

  let ctx = null;
  let soundEnabled = true;
  let voiceEnabled = true;

  function ensureContext() {
    if (!soundEnabled) return null;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!ctx) ctx = new AudioCtx();
      if (ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }
      return ctx;
    } catch (_) {
      return null;
    }
  }

  function playTone(freq, duration, type, volume, delay, endFreq) {
    const audioCtx = ensureContext();
    if (!audioCtx) return;
    try {
      const now = audioCtx.currentTime + (delay || 0);
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type || "sine";
      osc.frequency.setValueAtTime(freq, now);
      if (typeof endFreq === "number") {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(volume || 0.08, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch (_) {
      // Ignore Web Audio autoplay/device errors silently
    }
  }

  const TMAudio = {
    setSoundEnabled(flag) {
      soundEnabled = Boolean(flag);
    },
    setVoiceEnabled(flag) {
      voiceEnabled = Boolean(flag);
      if (!voiceEnabled) this.stopSpeech();
    },
    isSoundEnabled() {
      return soundEnabled;
    },
    isVoiceEnabled() {
      return voiceEnabled;
    },

    click() {
      playTone(420, 0.04, "triangle", 0.03, 0, 260);
    },

    correct() {
      playTone(587.33, 0.11, "sine", 0.08, 0);
      playTone(880, 0.16, "sine", 0.09, 0.065);
    },

    incorrect() {
      playTone(210, 0.14, "sawtooth", 0.055, 0, 145);
      playTone(160, 0.16, "triangle", 0.05, 0.08, 120);
    },

    tick() {
      playTone(760, 0.05, "square", 0.025, 0);
    },

    lessonComplete() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, idx) => {
        playTone(n, idx === 3 ? 0.36 : 0.14, "triangle", 0.09, idx * 0.09);
      });
    },

    achievement() {
      const notes = [659.25, 783.99, 987.77, 1318.51];
      notes.forEach((n, idx) => {
        playTone(n, idx === 3 ? 0.42 : 0.12, "sine", 0.1, idx * 0.08);
      });
    },

    stopSpeech() {
      try {
        if ("speechSynthesis" in window) {
          window.speechSynthesis.cancel();
        }
      } catch (_) {}
    },

    speak(text, lang) {
      if (!voiceEnabled || !text) return;
      if (!("speechSynthesis" in window) || typeof window.SpeechSynthesisUtterance !== "function") {
        return;
      }
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(String(text));
        const targetLang = lang === "mr" ? "mr-IN" : "en-US";
        utter.lang = targetLang;
        utter.rate = lang === "mr" ? 0.92 : 0.95;
        utter.pitch = 1.02;

        const voices = window.speechSynthesis.getVoices() || [];
        if (voices.length) {
          const exact = voices.find((v) => v.lang && v.lang.toLowerCase() === targetLang.toLowerCase());
          const prefix = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith(lang === "mr" ? "mr" : "en"));
          const hiFallback = lang === "mr" ? voices.find((v) => v.lang && v.lang.toLowerCase().startsWith("hi")) : null;
          if (exact || prefix || hiFallback) {
            utter.voice = exact || prefix || hiFallback;
          }
        }
        window.speechSynthesis.speak(utter);
      } catch (_) {
        // Ignore speech synthesis errors on unsupported browsers
      }
    },

    speakKey(label, descMr, includeMarathi) {
      if (!voiceEnabled) return;
      this.speak(label, "en");
      if (includeMarathi && descMr) {
        // Queue a short Marathi explanation only if a Marathi/Hindi voice is available
        try {
          if (!("speechSynthesis" in window)) return;
          const voices = window.speechSynthesis.getVoices() || [];
          const hasMr = voices.some((v) => v.lang && (v.lang.toLowerCase().startsWith("mr") || v.lang.toLowerCase().startsWith("hi")));
          if (hasMr) {
            const u = new SpeechSynthesisUtterance(descMr);
            u.lang = "mr-IN";
            const mrVoice = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith("mr"))
              || voices.find((v) => v.lang && v.lang.toLowerCase().startsWith("hi"));
            if (mrVoice) u.voice = mrVoice;
            u.rate = 0.92;
            window.speechSynthesis.speak(u);
          }
        } catch (_) {}
      }
    }
  };

  window.TMAudio = TMAudio;
})(window);
