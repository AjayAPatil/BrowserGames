/* ============================================================================
   Graph Paper Kids Academy — Marathi Alphabet Learning (स्वर & व्यंजन)
   Separate dedicated Devanagari writing-system module:
   - स्वर (13 Vowels): अ, आ, इ, ई, उ, ऊ, ऋ, ए, ऐ, ओ, औ, अं, अः
   - व्यंजन (36 Consonants): क–ज्ञ
   Each letter: Large glyph | Pronunciation | Word | Local SVG | Audio | Trace | Quiz
   ============================================================================ */
(function () {
  "use strict";
  window.GPKA = window.GPKA || {};

  let section = "swar"; // "swar" | "vyanjan"
  let view = "grid";    // "grid" | "detail"
  let activeIndex = 0;
  let activeTab = "learn"; // "learn" | "trace" | "quiz"
  let activeTracer = null;
  let quizState = null;

  function destroyTracer() {
    if (activeTracer && typeof activeTracer.destroy === "function") {
      activeTracer.destroy();
    }
    activeTracer = null;
  }

  function getList() {
    return section === "swar"
      ? (window.GPKA.MARATHI_VOWELS || [])
      : (window.GPKA.MARATHI_CONSONANTS || []);
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function renderGrid(root) {
    destroyTracer();
    const t = window.GPKA.lang.t;
    const list = getList();
    const swarCount = window.GPKA.progress.getMarathiSwarLearnedCount();
    const vyanCount = window.GPKA.progress.getMarathiVyanjanLearnedCount();
    const hasVoice = window.GPKA.audio.hasMarathiVoice();

    root.innerHTML = `
      <div class="sub-nav-row">
        <button type="button" class="small-back-btn" id="mr-home-back">◀ ${t("home")}</button>
        <strong class="sub-nav-title">${t("marathiAbcTitle")}</strong>
      </div>

      <div class="activity-tabs tabs-2" role="tablist">
        <button type="button" role="tab" aria-selected="${section === "swar"}" class="activity-tab ${section === "swar" ? "active" : ""}" data-sec="swar">
          अ–अः ${t("tabSwar")} (${swarCount}/13)
        </button>
        <button type="button" role="tab" aria-selected="${section === "vyanjan"}" class="activity-tab ${section === "vyanjan" ? "active" : ""}" data-sec="vyanjan">
          क–ज्ञ ${t("tabVyanjan")} (${vyanCount}/36)
        </button>
      </div>

      ${!hasVoice ? `<div class="voice-hint-pill" style="text-align:center">ℹ️ ${t("voiceUnavailable")}</div>` : ""}

      <div class="letter-grid">
        ${list.map((item, idx) => {
          const mastered = window.GPKA.progress.isMarathiLetterMastered(item.letter);
          const rec = window.GPKA.progress.getState().marathiLetters[item.letter];
          const learned = rec && rec.learned;
          return `
            <button type="button" class="tile-btn ${mastered ? "mastered" : ""}" data-idx="${idx}"
              style="border-color:${mastered ? "var(--mint-dark)" : item.color}">
              ${mastered ? '<span class="tile-star">⭐</span>' : learned ? '<span class="tile-star">✓</span>' : ""}
              <span class="tile-big" style="color:${item.color}">${item.letter}</span>
              <span class="tile-small">${item.wordMr}</span>
            </button>
          `;
        }).join("")}
      </div>
    `;

    root.querySelector("#mr-home-back").addEventListener("click", () => {
      window.GPKA.audio.playEffect("tap");
      window.GPKA.nav.go("home");
    });

    root.querySelectorAll("[data-sec]").forEach((btn) => {
      btn.addEventListener("click", () => {
        window.GPKA.audio.playEffect("tap");
        section = btn.getAttribute("data-sec");
        activeIndex = 0;
        renderGrid(root);
      });
    });

    root.querySelectorAll("[data-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        window.GPKA.audio.playEffect("pop");
        activeIndex = parseInt(btn.getAttribute("data-idx"), 10);
        activeTab = "learn";
        view = "detail";
        const item = getList()[activeIndex];
        if (item) {
          const res = window.GPKA.progress.markMarathiLetter(item.letter, "learned");
          if (res.newly.length) window.GPKA.app.notifyStickers(res.newly);
        }
        renderDetail(root);
      });
    });
  }

  function renderDetail(root) {
    destroyTracer();
    const t = window.GPKA.lang.t;
    const list = getList();
    const item = list[activeIndex] || list[0];
    const rec = window.GPKA.progress.getState().marathiLetters[item.letter] || {};
    const hasVoice = window.GPKA.audio.hasMarathiVoice();

    let tabBody = "";

    if (activeTab === "learn") {
      tabBody = `
        <div class="hero-display-card" style="border-color:${item.color}">
          <span class="mini-tag tag-orange">${item.group}</span>
          <div class="big-glyph-pair">
            <span class="glyph-upper" style="color:${item.color};font-size:clamp(3.6rem,13vw,5.6rem)">${item.letter}</span>
          </div>
          <button type="button" class="hero-art-box anim-bounce" id="mr-art-btn" aria-label="${t("tapToHear")}">
            ${window.GPKA.getSVG(item.icon)}
          </button>
          <div class="bilingual-word-box">
            <span class="word-mr" style="font-size:clamp(1.45rem,4.5vw,2rem)">${item.letter} – ${item.wordMr}</span>
            <span class="word-en" style="font-size:1.1rem;color:var(--ink-soft)">${item.wordEn}</span>
            <span class="phonics-pill">${item.pronounce}</span>
          </div>
          ${!hasVoice ? `<span class="voice-hint-pill">ℹ️ ${t("voiceUnavailable")}</span>` : ""}
          <div class="audio-btn-row">
            <button type="button" class="pencil-btn pencil-btn-orange" id="mr-say-char">🔊 ${t("listenMarathi")}</button>
            <button type="button" class="pencil-btn pencil-btn-blue" id="mr-say-en">🔊 ${item.wordEn}</button>
          </div>
          <button type="button" class="pencil-btn pencil-btn-green pencil-btn-xl" id="mr-go-trace">
            ✏️ ${t("tabTrace")} ${item.letter} ➜
          </button>
        </div>
      `;
    } else if (activeTab === "trace") {
      tabBody = `
        <div class="notebook-card" style="align-items:center">
          <strong style="font-size:1.05rem">${item.letter} – ${item.wordMr} (${item.wordEn})</strong>
          <div id="mr-tracer-mount" class="tracing-host"></div>
          <button type="button" class="pencil-btn pencil-btn-purple pencil-btn-xl" id="mr-go-quiz">
            🎯 ${t("tabMatch")} ➜
          </button>
        </div>
      `;
    } else if (activeTab === "quiz") {
      if (!quizState || quizState.letter !== item.letter) {
        const distractors = shuffle(list.filter((d) => d.letter !== item.letter)).slice(0, 2);
        quizState = { letter: item.letter, options: shuffle([item, ...distractors]), answered: false };
      }
      const hasNext = activeIndex < list.length - 1;
      tabBody = `
        <div class="notebook-card">
          <div class="prompt-banner">
            <div style="width:94px;height:88px;margin:0 auto">${window.GPKA.getSVG(item.icon)}</div>
            <span>${t("pickLetter")}: <strong style="color:${item.color}">${item.wordMr}</strong> (${item.wordEn})</span>
            <button type="button" class="pencil-btn pencil-btn-orange" id="mr-quiz-hear">🔊 ${item.letter} – ${item.wordMr}</button>
          </div>
          <div class="options-row-3">
            ${quizState.options.map((opt) => {
              const isCorrect = quizState.answered && opt.letter === item.letter;
              return `
                <button type="button" class="choice-btn${isCorrect ? " correct" : ""}" data-opt="${opt.letter}" ${quizState.answered ? "disabled" : ""}>
                  <span style="color:${opt.color}">${opt.letter}</span>
                  <span class="choice-sub">${opt.roman}</span>
                </button>
              `;
            }).join("")}
          </div>
          <div class="feedback-strip${quizState.answered ? " good clickable" : ""}" id="mr-quiz-fb">
            ${quizState.answered ? `🌟 ${t("greatJob")} ${item.letter} – ${item.wordMr}! • ${hasNext ? list[activeIndex + 1].letter + " ➜" : "↩"}` : t("tapToHear")}
          </div>
        </div>
      `;
    }

    root.innerHTML = `
      <div class="sub-nav-row">
        <button type="button" class="small-back-btn" id="mr-grid-back">◀ ${section === "swar" ? t("tabSwar") : t("tabVyanjan")}</button>
        <strong class="sub-nav-title">${item.letter} • ${item.wordMr}</strong>
        <div style="display:flex;gap:6px">
          <button type="button" class="small-back-btn" id="mr-prev" ${activeIndex === 0 ? "disabled" : ""}>←</button>
          <button type="button" class="small-back-btn" id="mr-next" ${activeIndex === list.length - 1 ? "disabled" : ""}>→</button>
        </div>
      </div>

      <div class="activity-tabs" role="tablist">
        <button type="button" role="tab" aria-selected="${activeTab === "learn"}" class="activity-tab ${activeTab === "learn" ? "active" : ""} ${rec.learned ? "done-tab" : ""}" data-tab="learn">🔊 ${t("tabLearn")}</button>
        <button type="button" role="tab" aria-selected="${activeTab === "trace"}" class="activity-tab ${activeTab === "trace" ? "active" : ""} ${rec.traced ? "done-tab" : ""}" data-tab="trace">✏️ ${t("tabTrace")}</button>
        <button type="button" role="tab" aria-selected="${activeTab === "quiz"}" class="activity-tab ${activeTab === "quiz" ? "active" : ""} ${rec.quizzed ? "done-tab" : ""}" data-tab="quiz">🎯 ${t("tabMatch")}</button>
      </div>

      ${tabBody}
    `;

    root.querySelector("#mr-grid-back").addEventListener("click", () => {
      window.GPKA.audio.playEffect("tap");
      view = "grid";
      renderGrid(root);
    });
    root.querySelector("#mr-prev").addEventListener("click", () => {
      if (activeIndex > 0) {
        window.GPKA.audio.playEffect("pop");
        activeIndex--;
        activeTab = "learn";
        quizState = null;
        window.GPKA.progress.markMarathiLetter(list[activeIndex].letter, "learned");
        renderDetail(root);
      }
    });
    root.querySelector("#mr-next").addEventListener("click", () => {
      if (activeIndex < list.length - 1) {
        window.GPKA.audio.playEffect("pop");
        activeIndex++;
        activeTab = "learn";
        quizState = null;
        window.GPKA.progress.markMarathiLetter(list[activeIndex].letter, "learned");
        renderDetail(root);
      }
    });
    root.querySelectorAll("[data-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        window.GPKA.audio.playEffect("tap");
        activeTab = btn.getAttribute("data-tab");
        if (activeTab === "quiz") quizState = null;
        renderDetail(root);
      });
    });

    if (activeTab === "learn") {
      root.querySelector("#mr-art-btn").addEventListener("click", (e) => window.GPKA.audio.speakMarathiChar(item, e.currentTarget));
      root.querySelector("#mr-say-char").addEventListener("click", (e) => window.GPKA.audio.speakMarathiChar(item, e.currentTarget));
      root.querySelector("#mr-say-en").addEventListener("click", (e) => window.GPKA.audio.speakPhrase(item.wordEn, "en", e.currentTarget));
      root.querySelector("#mr-go-trace").addEventListener("click", () => {
        window.GPKA.audio.playEffect("pop");
        activeTab = "trace";
        renderDetail(root);
      });
    } else if (activeTab === "trace") {
      activeTracer = window.GPKA.tracing.createTracer(root.querySelector("#mr-tracer-mount"), {
        glyph: item.letter,
        showArrows: false,
        color: item.color,
        onComplete: () => {
          const res = window.GPKA.progress.markMarathiLetter(item.letter, "traced");
          if (res.earnedStar) window.GPKA.app.showToast(t("itemMasteredToast", { item: item.letter }));
          if (res.newly.length) window.GPKA.app.notifyStickers(res.newly);
        }
      });
      const arrowsBtn = root.querySelector('[data-role="toggle-arrows"]');
      if (arrowsBtn) arrowsBtn.hidden = true;
      root.querySelector("#mr-go-quiz").addEventListener("click", () => {
        window.GPKA.audio.playEffect("pop");
        quizState = null;
        activeTab = "quiz";
        renderDetail(root);
      });
    } else if (activeTab === "quiz") {
      const fb = root.querySelector("#mr-quiz-fb");
      const hasNext = activeIndex < list.length - 1;
      const goNext = () => {
        window.GPKA.audio.playEffect("pop");
        quizState = null;
        if (hasNext) {
          activeIndex++;
          activeTab = "learn";
          window.GPKA.progress.markMarathiLetter(list[activeIndex].letter, "learned");
          renderDetail(root);
        } else {
          view = "grid";
          renderGrid(root);
        }
      };
      if (quizState.answered) {
        fb.addEventListener("click", goNext, { once: true });
      }
      root.querySelector("#mr-quiz-hear").addEventListener("click", (e) => window.GPKA.audio.speakMarathiChar(item, e.currentTarget));
      root.querySelectorAll("[data-opt]").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (quizState.answered) return;
          if (btn.getAttribute("data-opt") === item.letter) {
            quizState.answered = true;
            btn.classList.add("correct", "anim-bounce");
            fb.className = "feedback-strip good clickable anim-bounce";
            fb.textContent = `🌟 ${t("greatJob")} ${item.letter} – ${item.wordMr}! • ${hasNext ? list[activeIndex + 1].letter + " ➜" : "↩"}`;
            fb.addEventListener("click", goNext, { once: true });
            window.GPKA.audio.playEffect("correct");
            window.GPKA.confetti.burst(34);
            const res = window.GPKA.progress.markMarathiLetter(item.letter, "quizzed");
            if (res.earnedStar) window.GPKA.app.showToast(t("itemMasteredToast", { item: item.letter }));
            if (res.newly.length) window.GPKA.app.notifyStickers(res.newly);
            root.querySelectorAll("[data-opt]").forEach((b) => (b.disabled = true));
          } else {
            btn.classList.add("wrong", "anim-wiggle");
            fb.className = "feedback-strip hint";
            fb.textContent = `💛 ${t("tryAgain")}`;
            window.GPKA.audio.playEffect("wrong");
            setTimeout(() => btn.classList.remove("wrong", "anim-wiggle"), 650);
          }
        });
      });
    }
  }

  function render(params) {
    const root = document.getElementById("screen-marathi-abc");
    if (!root) return;
    if (params && params.section) {
      section = params.section;
      view = "grid";
    }
    if (view === "detail") renderDetail(root);
    else renderGrid(root);
  }

  function updateLang() {
    const root = document.getElementById("screen-marathi-abc");
    if (!root) return;
    if (view === "detail") renderDetail(root);
    else renderGrid(root);
  }

  window.GPKA.marathiAbc = { destroyTracer, updateLang };
  window.GPKA.nav.register("marathi-abc", render);
})();
