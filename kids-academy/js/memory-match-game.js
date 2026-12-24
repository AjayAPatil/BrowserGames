/* ============================================================================
   Graph Paper Kids Academy — Memory Match Mini Game (Ages 4–5)
   - Categories: English Alphabet (A–Z), Marathi Alphabet (स्वर & व्यंजन), Numbers (0–20)
   - Language: English & मराठी (synced with Kids Academy language settings)
   - Difficulty: Easy (4 cards / 2 pairs), Medium (8 / 4), Advanced (12 / 6)
   - Zero countdown timers or pressure — relaxing educational play!
   - Immediate spoken pronunciation on every revealed card with no overlap
   - Matching strictly by underlying character/number ID
   - Full cleanup of timers and speech on screen exit
   ============================================================================ */
(function () {
  "use strict";
  window.GPKA = window.GPKA || {};

  const MISMATCH_DELAY_MS = 1050;
  const MATCH_CHIME_DELAY_MS = 280;
  const WIN_MODAL_DELAY_MS = 520;

  const CARD_BACK_COLORS = [
    "mm-back-coral",
    "mm-back-sky",
    "mm-back-mint",
    "mm-back-lavender",
    "mm-back-sunny",
    "mm-back-pink"
  ];

  let category = "english";    // "english" | "marathi" | "numbers"
  let difficulty = "easy";     // "easy" | "medium" | "advanced"
  let deck = [];
  let firstIdx = null;
  let secondIdx = null;
  let locked = false;
  let matchedPairs = 0;
  let totalPairs = 2;
  let completed = false;
  let lastSpokenInfo = null;
  let activeTimers = [];
  let cardUidCounter = 0;

  function schedule(fn, ms) {
    const id = setTimeout(() => {
      activeTimers = activeTimers.filter((t) => t !== id);
      fn();
    }, ms);
    activeTimers.push(id);
    return id;
  }

  function clearAllTimers() {
    activeTimers.forEach((id) => clearTimeout(id));
    activeTimers = [];
  }

  function cleanup() {
    clearAllTimers();
    locked = false;
    if (window.GPKA.audio && typeof window.GPKA.audio.stopSpeech === "function") {
      window.GPKA.audio.stopSpeech();
    }
  }

  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function getDiffConfig() {
    const list = window.GPKA.MEMORY_DIFFICULTIES || [
      { id: "easy", cards: 4, pairs: 2 },
      { id: "medium", cards: 8, pairs: 4 },
      { id: "advanced", cards: 12, pairs: 6 }
    ];
    return list.find((d) => d.id === difficulty) || list[0];
  }

  function getPool() {
    if (category === "marathi") {
      return window.GPKA.MEMORY_MARATHI_ALPHABET || [];
    }
    if (category === "numbers") {
      return window.GPKA.MEMORY_NUMBERS_0_20 || [];
    }
    return window.GPKA.MEMORY_ENGLISH_ALPHABET || [];
  }

  function getActiveSpeechLang() {
    if (category === "marathi") return "mr-IN";
    return window.GPKA.lang.isMr() ? "mr-IN" : "en-IN";
  }

  function getCardDisplay(item) {
    const lang = window.GPKA.lang.getLang();
    if (category === "numbers") {
      if (lang === "mr") return item.displayMr;
      return item.displayEn;
    }
    return lang === "mr" ? item.displayMr : item.displayEn;
  }

  function getCardSubtitle(item) {
    const isMr = window.GPKA.lang.isMr();
    if (category === "english") {
      return isMr ? item.spokenMr : item.wordEn;
    }
    if (category === "marathi") {
      return item.wordMr || "";
    }
    return isMr ? item.spokenMr : item.spokenEn;
  }

  function getCardSpeechPayload(item) {
    const isMr = window.GPKA.lang.isMr();
    if (category === "marathi") {
      return {
        text: item.spokenMr,
        lang: "mr-IN",
        audioFolder: "marathi",
        audioFile: item.audioFile
      };
    }
    if (category === "numbers") {
      return {
        text: isMr ? item.spokenMr : item.spokenEn,
        lang: isMr ? "mr-IN" : "en-IN",
        audioFolder: isMr ? "marathi" : "english",
        audioFile: item.audioFile
      };
    }
    // English Alphabet
    return {
      text: isMr ? item.spokenMr : item.spokenEn,
      lang: isMr ? "mr-IN" : "en-IN",
      audioFolder: "english",
      audioFile: item.audioFile
    };
  }

  function speakCard(item) {
    const payload = getCardSpeechPayload(item);
    lastSpokenInfo = {
      id: item.id,
      text: payload.text,
      lang: payload.lang
    };
    if (window.GPKA.audio && typeof window.GPKA.audio.speakMemoryCard === "function") {
      window.GPKA.audio.speakMemoryCard(payload);
    } else if (window.GPKA.audio && typeof window.GPKA.audio.speakPhrase === "function") {
      window.GPKA.audio.speakPhrase(payload.text, payload.lang === "mr-IN" ? "mr" : "en");
    }
  }

  function buildDeck() {
    clearAllTimers();
    const diff = getDiffConfig();
    const pool = getPool();
    totalPairs = Math.min(diff.pairs, pool.length);
    const picked = shuffle(pool).slice(0, totalPairs);

    const pairs = [];
    picked.forEach((item, idx) => {
      const backCls = CARD_BACK_COLORS[idx % CARD_BACK_COLORS.length];
      pairs.push({
        uid: `c-${++cardUidCounter}`,
        matchId: item.id,
        item,
        backCls,
        flipped: false,
        matched: false,
        mismatch: false
      });
      pairs.push({
        uid: `c-${++cardUidCounter}`,
        matchId: item.id,
        item,
        backCls,
        flipped: false,
        matched: false,
        mismatch: false
      });
    });

    deck = shuffle(pairs);
    firstIdx = null;
    secondIdx = null;
    locked = false;
    matchedPairs = 0;
    completed = false;
    lastSpokenInfo = null;
  }

  function getVoiceNotice() {
    if (!window.GPKA.audio || typeof window.GPKA.audio.getVoiceInfo !== "function") return "";
    const langCode = getActiveSpeechLang();
    if (langCode !== "mr-IN") return "";
    const info = window.GPKA.audio.getVoiceInfo("mr-IN");
    if (!info.supported) return window.GPKA.lang.t("mmNoSpeechSupport");
    if (info.loaded && !info.exactMatch && !info.isFallback) {
      return window.GPKA.lang.t("voiceUnavailable");
    }
    if (info.loaded && info.isFallback) {
      return window.GPKA.lang.t("mmMarathiFallback");
    }
    return "";
  }

  function syncCardElement(root, idx) {
    const card = deck[idx];
    if (!card) return;
    const btn = root.querySelector(`[data-mm-idx="${idx}"]`);
    if (!btn) return;
    btn.classList.toggle("is-flipped", card.flipped || card.matched);
    btn.classList.toggle("is-matched", card.matched);
    btn.classList.toggle("is-mismatch", card.mismatch);
    btn.setAttribute("aria-pressed", String(card.flipped || card.matched));
    if (card.matched) {
      btn.setAttribute("aria-disabled", "true");
    } else {
      btn.removeAttribute("aria-disabled");
    }
  }

  function syncFeedback(root, text, cls) {
    const fb = root.querySelector("#mm-feedback");
    if (!fb) return;
    fb.className = `feedback-strip ${cls || ""}`;
    fb.textContent = text;
  }

  function syncProgressPill(root) {
    const prog = root.querySelector("#mm-pairs-pill");
    if (prog) {
      const t = window.GPKA.lang.t;
      prog.textContent = `${t("mmPairs")}: ${window.GPKA.lang.num(matchedPairs)}/${window.GPKA.lang.num(totalPairs)}`;
    }
  }

  function syncSoundButton(root) {
    const btn = root.querySelector("#mm-sound-btn");
    if (!btn) return;
    const on = Boolean(window.GPKA.progress.getState().sound);
    btn.textContent = on ? "🔊" : "🔇";
    btn.setAttribute("aria-pressed", String(on));
    btn.setAttribute("aria-label", on ? window.GPKA.lang.t("soundOn") : window.GPKA.lang.t("soundOff"));
  }

  function handleCardTap(root, idx) {
    if (locked || completed) return;
    const card = deck[idx];
    if (!card || card.matched || card.flipped) return;
    if (idx === firstIdx) return;

    if (window.GPKA.audio && typeof window.GPKA.audio.unlockAudio === "function") {
      window.GPKA.audio.unlockAudio();
    }

    // Flip card immediately & speak its content immediately
    card.flipped = true;
    card.mismatch = false;
    syncCardElement(root, idx);
    speakCard(card.item);

    if (firstIdx === null) {
      firstIdx = idx;
      const disp = getCardDisplay(card.item);
      syncFeedback(root, `${disp} — ${window.GPKA.lang.t("mmPickSecond")}`, "");
      return;
    }

    // Second card flipped
    secondIdx = idx;
    const a = deck[firstIdx];
    const b = deck[secondIdx];

    // Match strictly by underlying character/number ID
    if (a.matchId === b.matchId) {
      a.matched = true;
      b.matched = true;
      matchedPairs += 1;
      const idxA = firstIdx;
      const idxB = secondIdx;
      firstIdx = null;
      secondIdx = null;

      syncCardElement(root, idxA);
      syncCardElement(root, idxB);
      syncProgressPill(root);

      const disp = getCardDisplay(a.item);
      syncFeedback(root, `🌟 ${window.GPKA.lang.t("mmMatched")} (${disp})`, "good");

      schedule(() => {
        if (window.GPKA.audio) window.GPKA.audio.playEffect("correct");
      }, MATCH_CHIME_DELAY_MS);

      if (matchedPairs >= totalPairs) {
        completed = true;
        const newly = window.GPKA.progress.addMemoryMatchWin
          ? window.GPKA.progress.addMemoryMatchWin()
          : window.GPKA.progress.addStars(1);
        if (newly && newly.length && window.GPKA.app) {
          window.GPKA.app.notifyStickers(newly);
        }
        schedule(() => {
          if (window.GPKA.confetti) window.GPKA.confetti.burst(70);
          if (window.GPKA.audio) window.GPKA.audio.playEffect("win");
          const winBox = root.querySelector("#mm-win-banner");
          if (winBox) winBox.classList.remove("hidden");
          syncFeedback(root, `🎉 ${window.GPKA.lang.t("mmWinTitle")}`, "good");
        }, WIN_MODAL_DELAY_MS);
      }
      return;
    }

    // Mismatch: lock briefly so child can see & hear both cards, then flip back
    locked = true;
    a.mismatch = true;
    b.mismatch = true;
    const idxA = firstIdx;
    const idxB = secondIdx;
    syncCardElement(root, idxA);
    syncCardElement(root, idxB);
    syncFeedback(root, `💛 ${window.GPKA.lang.t("mmTryAgain")}`, "hint");

    schedule(() => {
      if (!deck[idxA] || !deck[idxB]) {
        locked = false;
        return;
      }
      deck[idxA].flipped = false;
      deck[idxA].mismatch = false;
      deck[idxB].flipped = false;
      deck[idxB].mismatch = false;
      syncCardElement(root, idxA);
      syncCardElement(root, idxB);
      firstIdx = null;
      secondIdx = null;
      locked = false;
      syncFeedback(root, window.GPKA.lang.t("mmTapPrompt"), "");
    }, MISMATCH_DELAY_MS);
  }

  function render(fresh) {
    const root = document.getElementById("screen-memory-match");
    if (!root) return;
    if (fresh || !deck.length) {
      buildDeck();
    }

    const t = window.GPKA.lang.t;
    const curLang = window.GPKA.lang.getLang();
    const isMrMode = curLang === "mr";
    const diff = getDiffConfig();
    const soundOn = Boolean(window.GPKA.progress.getState().sound);
    const voiceNotice = getVoiceNotice();
    const cats = window.GPKA.MEMORY_CATEGORIES || [];
    const diffs = window.GPKA.MEMORY_DIFFICULTIES || [];

    const gridClass = `mm-grid mm-grid-${diff.id}`;

    root.innerHTML = `
      <div class="sub-nav-row mm-topbar">
        <button type="button" class="small-back-btn" id="mm-home-btn">◀ ${t("home")}</button>
        <strong class="sub-nav-title">🃏 ${t("memoryMatchTitle")}</strong>
        <div class="mm-top-tools">
          <button type="button" class="mm-tool-btn" id="mm-restart-btn" aria-label="${t("playAgain")}" title="${t("playAgain")}">🔄</button>
          <button type="button" class="mm-tool-btn" id="mm-sound-btn" aria-pressed="${soundOn}" aria-label="${soundOn ? t("soundOn") : t("soundOff")}">${soundOn ? "🔊" : "🔇"}</button>
        </div>
      </div>

      <div class="mm-controls-card">
        <div class="mm-control-row" role="group" aria-label="${t("mmCategoryLabel")}">
          ${cats.map((c) => `
            <button type="button" class="filter-pill mm-cat-pill ${category === c.id ? "active" : ""}" data-mm-cat="${c.id}">
              <span>${t(c.labelKey)}</span>
            </button>
          `).join("")}
        </div>

        <div class="mm-control-row mm-control-split">
          <div class="mm-pill-group" role="group" aria-label="${t("mmDifficultyLabel")}">
            ${diffs.map((d) => `
              <button type="button" class="filter-pill mm-diff-pill ${difficulty === d.id ? "active" : ""}" data-mm-diff="${d.id}">
                ${t(d.labelKey)} (${window.GPKA.lang.num(d.cards)})
              </button>
            `).join("")}
          </div>

          <div class="mm-lang-group" role="group" aria-label="${t("languageSetting")}">
            <button type="button" class="mm-lang-chip ${!isMrMode ? "active" : ""}" data-mm-lang="en">English</button>
            <button type="button" class="mm-lang-chip ${isMrMode ? "active" : ""}" data-mm-lang="mr">मराठी</button>
          </div>
        </div>
      </div>

      <div class="notebook-card mm-board-card">
        <div class="mm-status-row">
          <span class="mini-tag tag-blue" id="mm-pairs-pill">${t("mmPairs")}: ${window.GPKA.lang.num(matchedPairs)}/${window.GPKA.lang.num(totalPairs)}</span>
          <span class="mm-gentle-note">${t("mmNoTimerNote")}</span>
        </div>

        ${voiceNotice ? `<div class="mm-voice-notice" role="status">${voiceNotice}</div>` : ""}

        <div class="${gridClass}" id="mm-card-grid" role="group" aria-label="${t("memoryMatchTitle")}">
          ${deck.map((card, idx) => {
            const disp = getCardDisplay(card.item);
            const sub = getCardSubtitle(card.item);
            const isShown = card.flipped || card.matched;
            const iconSvg = card.item.icon ? window.GPKA.getSVG(card.item.icon) : "";
            return `
              <button type="button"
                class="mm-card ${isShown ? "is-flipped" : ""} ${card.matched ? "is-matched" : ""} ${card.mismatch ? "is-mismatch" : ""}"
                data-mm-idx="${idx}"
                data-mm-id="${card.matchId}"
                aria-label="${t("mmCardLabel")} ${idx + 1}"
                aria-pressed="${isShown}"
                ${card.matched ? 'aria-disabled="true"' : ""}>
                <span class="mm-card-inner">
                  <span class="mm-card-face mm-card-back ${card.backCls}">
                    <span class="mm-back-star" aria-hidden="true">★</span>
                    <span class="mm-back-q" aria-hidden="true">?</span>
                  </span>
                  <span class="mm-card-face mm-card-front" style="--mm-accent:${card.item.color}">
                    <span class="mm-front-char">${disp}</span>
                    ${sub ? `<span class="mm-front-sub">${sub}</span>` : ""}
                    ${iconSvg ? `<span class="mm-front-icon" aria-hidden="true">${iconSvg}</span>` : ""}
                    <span class="mm-match-check" aria-hidden="true">✓</span>
                  </span>
                </span>
              </button>
            `;
          }).join("")}
        </div>

        <div class="feedback-strip ${completed ? "good" : ""}" id="mm-feedback">
          ${completed ? `🎉 ${t("mmWinTitle")}` : t("mmTapPrompt")}
        </div>

        <div id="mm-win-banner" class="mm-win-banner ${completed ? "" : "hidden"}">
          <div class="mm-win-emoji" aria-hidden="true">🎉⭐🎉</div>
          <strong>${t("mmWinTitle")}</strong>
          <p>${t("mmWinMsg")}</p>
          <button type="button" class="pencil-btn pencil-btn-green pencil-btn-xl" id="mm-play-again">
            🔄 ${t("playAgain")}
          </button>
        </div>
      </div>
    `;

    root.querySelector("#mm-home-btn").addEventListener("click", () => {
      cleanup();
      window.GPKA.audio.playEffect("tap");
      window.GPKA.nav.go("home");
    });

    root.querySelector("#mm-restart-btn").addEventListener("click", () => {
      cleanup();
      window.GPKA.audio.playEffect("pop");
      render(true);
    });

    const playAgainBtn = root.querySelector("#mm-play-again");
    if (playAgainBtn) {
      playAgainBtn.addEventListener("click", () => {
        cleanup();
        window.GPKA.audio.playEffect("pop");
        render(true);
      });
    }

    root.querySelector("#mm-sound-btn").addEventListener("click", () => {
      const next = !window.GPKA.progress.getState().sound;
      window.GPKA.progress.setSetting("sound", next);
      if (!next && window.GPKA.audio && typeof window.GPKA.audio.stopSpeech === "function") {
        window.GPKA.audio.stopSpeech();
      }
      if (next && window.GPKA.audio) {
        window.GPKA.audio.playEffect("tap");
      }
      syncSoundButton(root);
      // Sync header icons as well
      const icon = next ? "🔊" : "🔇";
      ["header-sound-icon", "welcome-sound-icon"].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.textContent = icon;
      });
      ["btn-header-sound", "btn-welcome-sound"].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.setAttribute("aria-pressed", String(next));
      });
      if (window.GPKA.audio) window.GPKA.audio.syncMusic();
    });

    root.querySelectorAll("[data-mm-cat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextCat = btn.getAttribute("data-mm-cat");
        if (nextCat === category && deck.length) return;
        cleanup();
        category = nextCat;
        window.GPKA.audio.playEffect("tap");
        render(true);
      });
    });

    root.querySelectorAll("[data-mm-diff]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextDiff = btn.getAttribute("data-mm-diff");
        if (nextDiff === difficulty && deck.length) return;
        cleanup();
        difficulty = nextDiff;
        window.GPKA.audio.playEffect("tap");
        render(true);
      });
    });

    root.querySelectorAll("[data-mm-lang]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const chosen = btn.getAttribute("data-mm-lang");
        window.GPKA.audio.playEffect("tap");
        window.GPKA.lang.setLang(chosen);
      });
    });

    root.querySelectorAll("[data-mm-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = parseInt(btn.getAttribute("data-mm-idx"), 10);
        handleCardTap(root, idx);
      });
    });
  }

  function updateLang() {
    // Re-render in place without resetting the active shuffled deck or matched pairs!
    if (deck.length) {
      render(false);
    }
  }

  function getDebugState() {
    return {
      category,
      difficulty,
      totalCards: deck.length,
      totalPairs,
      matchedPairs,
      completed,
      locked,
      lastSpokenInfo,
      deck: deck.map((c) => ({
        matchId: c.matchId,
        flipped: c.flipped,
        matched: c.matched
      }))
    };
  }

  window.GPKA.memoryMatch = {
    updateLang,
    cleanup,
    restart: () => render(true),
    getDebugState
  };
  window.GPKA.nav.register("memory-match", () => render(true));
})();
