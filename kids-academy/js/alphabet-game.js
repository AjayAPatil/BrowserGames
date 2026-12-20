/* ============================================================================
   Graph Paper Kids Academy — Alphabet Adventure (A–Z)
   Configurable from window.GPKA.ALPHABET_DATA
   Activities: Listen & Learn | Finger Trace (ABC/abc) | 3-Option Match Quiz
   ============================================================================ */
(function () {
  "use strict";
  window.GPKA = window.GPKA || {};

  let view = "grid"; // "grid" | "detail"
  let stageFilter = 0; // 0 = All, 1..5 = Stage
  let activeIndex = 0;
  let activeTab = "learn"; // "learn" | "trace" | "quiz"
  let traceCase = "upper"; // "upper" | "lower"
  let activeTracer = null;
  let quizState = null; // { letter, options, answered }

  function destroyTracer() {
    if (activeTracer && typeof activeTracer.destroy === "function") {
      activeTracer.destroy();
    }
    activeTracer = null;
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function buildQuizOptions(correctItem) {
    const pool = window.GPKA.ALPHABET_DATA.filter((d) => d.letter !== correctItem.letter);
    const distractors = shuffle(pool).slice(0, 2);
    return shuffle([correctItem, ...distractors]);
  }

  function renderGrid(root) {
    destroyTracer();
    const t = window.GPKA.lang.t;
    const data = window.GPKA.ALPHABET_DATA;
    const filtered = stageFilter === 0 ? data : data.filter((d) => d.stage === stageFilter);

    root.innerHTML = `
      <div class="sub-nav-row">
        <button type="button" class="small-back-btn" id="abc-home-back">◀ ${t("home")}</button>
        <strong style="font-size:1.15rem">${t("alphabetTitle")} (${window.GPKA.progress.getMasteredLettersCount()}/26 ⭐)</strong>
      </div>

      <div class="stage-filter-row" role="tablist" aria-label="Filter by stage">
        <button type="button" role="tab" aria-selected="${stageFilter === 0}" class="filter-pill ${stageFilter === 0 ? "active" : ""}" data-stage="0">${t("all")} (A–Z)</button>
        ${window.GPKA.STAGES_DATA.map((st) => `
          <button type="button" role="tab" aria-selected="${stageFilter === st.id}" class="filter-pill ${stageFilter === st.id ? "active" : ""}" data-stage="${st.id}">
            ${t("stage")} ${st.id} (${st.letters[0]}–${st.letters[st.letters.length - 1]})
          </button>
        `).join("")}
      </div>

      <div class="letter-grid">
        ${filtered.map((item) => {
          const idx = data.indexOf(item);
          const mastered = window.GPKA.progress.isLetterMastered(item.letter);
          return `
            <button type="button" class="tile-btn ${mastered ? "mastered" : ""}" data-idx="${idx}"
              style="border-color:${mastered ? "var(--mint-dark)" : item.color}">
              ${mastered ? '<span class="tile-star" aria-label="Mastered">⭐</span>' : ""}
              <span class="tile-big" style="color:${item.color}">${item.letter}${item.lower}</span>
              <span class="tile-small">${window.GPKA.lang.getLang() === "mr" ? item.marathi : item.word}</span>
            </button>
          `;
        }).join("")}
      </div>
    `;

    root.querySelector("#abc-home-back").addEventListener("click", () => {
      window.GPKA.audio.playEffect("tap");
      window.GPKA.nav.go("home");
    });

    root.querySelectorAll("[data-stage]").forEach((btn) => {
      btn.addEventListener("click", () => {
        window.GPKA.audio.playEffect("tap");
        stageFilter = parseInt(btn.getAttribute("data-stage"), 10);
        renderGrid(root);
      });
    });

    root.querySelectorAll("[data-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        window.GPKA.audio.playEffect("pop");
        activeIndex = parseInt(btn.getAttribute("data-idx"), 10);
        activeTab = "learn";
        view = "detail";
        window.GPKA.progress.markLetter(window.GPKA.ALPHABET_DATA[activeIndex].letter, "learned");
        renderDetail(root);
      });
    });
  }

  function renderDetail(root) {
    destroyTracer();
    const t = window.GPKA.lang.t;
    const data = window.GPKA.ALPHABET_DATA;
    const item = data[activeIndex];
    const rec = window.GPKA.progress.getState().letters[item.letter] || {};
    let tabBody = "";

    if (activeTab === "learn") {
      tabBody = `
        <div class="hero-display-card" style="border-color:${item.color}">
          <div class="big-glyph-pair">
            <span class="glyph-upper" style="color:${item.color}">${item.letter}</span>
            <span class="glyph-lower">${item.lower}</span>
          </div>
          <button type="button" class="hero-art-box anim-bounce" id="abc-art-btn" title="${t("tapToHear")}" aria-label="${t("tapToHear")}">
            ${window.GPKA.getSVG(item.icon)}
          </button>
          <div class="bilingual-word-box">
            <span class="word-en">${item.word}</span>
            <span class="word-mr">${item.marathi}</span>
            <span class="phonics-pill">${t("letterSays", { letter: item.letter, sound: item.sound })}</span>
          </div>
          <div class="audio-btn-row">
            <button type="button" class="pencil-btn pencil-btn-blue" id="abc-say-letter">🔊 ${t("listenLetter")}</button>
            <button type="button" class="pencil-btn pencil-btn-yellow" id="abc-say-en">🔊 ${t("listenWord")}</button>
            <button type="button" class="pencil-btn pencil-btn-orange" id="abc-say-mr">🔊 ${t("listenMarathi")}</button>
          </div>
          <button type="button" class="pencil-btn pencil-btn-green pencil-btn-xl" id="abc-go-trace">
            ✏️ ${t("tabTrace")} ${item.letter} ➜
          </button>
        </div>
      `;
    } else if (activeTab === "trace") {
      tabBody = `
        <div class="notebook-card" style="align-items:center">
          <div class="lang-toggle-group" role="group" aria-label="Case toggle" style="flex:0 0 auto">
            <button type="button" class="lang-chip ${traceCase === "upper" ? "active" : ""}" data-case="upper">${item.letter} (${t("uppercase")})</button>
            <button type="button" class="lang-chip ${traceCase === "lower" ? "active" : ""}" data-case="lower">${item.lower} (${t("lowercase")})</button>
          </div>
          <div id="abc-tracer-mount" class="tracing-host"></div>
          <button type="button" class="pencil-btn pencil-btn-purple pencil-btn-xl" id="abc-go-quiz" style="flex:0 0 auto">
            🎯 ${t("tabMatch")} ➜
          </button>
        </div>
      `;
    } else if (activeTab === "quiz") {
      if (!quizState || quizState.letter !== item.letter) {
        quizState = { letter: item.letter, options: buildQuizOptions(item), answered: false };
      }
      const options = quizState.options;
      const hasNext = activeIndex < data.length - 1;
      const nextLabel = hasNext ? `${data[activeIndex + 1].letter} ➜` : "A–Z ➜";
      tabBody = `
        <div class="notebook-card">
          <div class="prompt-banner">
            <div style="width:104px;height:96px;margin:0 auto">${window.GPKA.getSVG(item.icon)}</div>
            <span>${t("pickLetter")}: <strong>${item.word} / ${item.marathi}</strong></span>
            <button type="button" class="pencil-btn pencil-btn-blue" id="abc-quiz-hear" style="min-height:44px;padding:6px 18px;font-size:0.95rem">
              🔊 ${item.letter} – ${item.word}
            </button>
          </div>
          <div class="options-row-3">
            ${options.map((opt) => {
              const isCorrect = quizState.answered && opt.letter === item.letter;
              return `
              <button type="button" class="choice-btn${isCorrect ? " correct" : ""}" data-opt="${opt.letter}" ${quizState.answered ? "disabled" : ""}>
                <span style="color:${opt.color}">${opt.letter}</span>
                <span class="choice-sub">${opt.lower}</span>
              </button>
            `;
            }).join("")}
          </div>
          <div class="feedback-strip${quizState.answered ? " good clickable" : ""}" id="abc-quiz-fb">${quizState.answered ? `🌟 ${t("greatJob")} ${item.letter} – ${item.word} (${item.marathi})!  •  ${nextLabel}` : t("tapToHear")}</div>
        </div>
      `;
    }

    root.innerHTML = `
      <div class="sub-nav-row">
        <button type="button" class="small-back-btn" id="abc-grid-back">◀ A–Z</button>
        <strong style="font-size:1.15rem">${item.letter} ${item.lower} • ${item.word}</strong>
        <div style="display:flex;gap:6px">
          <button type="button" class="small-back-btn" id="abc-prev" ${activeIndex === 0 ? "disabled" : ""} aria-label="Previous letter">←</button>
          <button type="button" class="small-back-btn" id="abc-next" ${activeIndex === data.length - 1 ? "disabled" : ""} aria-label="Next letter">→</button>
        </div>
      </div>

      <div class="activity-tabs" role="tablist">
        <button type="button" role="tab" aria-selected="${activeTab === "learn"}" class="activity-tab ${activeTab === "learn" ? "active" : ""} ${rec.learned ? "done-tab" : ""}" data-tab="learn">🔊 ${t("tabLearn")}</button>
        <button type="button" role="tab" aria-selected="${activeTab === "trace"}" class="activity-tab ${activeTab === "trace" ? "active" : ""} ${rec.traced ? "done-tab" : ""}" data-tab="trace">✏️ ${t("tabTrace")}</button>
        <button type="button" role="tab" aria-selected="${activeTab === "quiz"}" class="activity-tab ${activeTab === "quiz" ? "active" : ""} ${rec.quizzed ? "done-tab" : ""}" data-tab="quiz">🎯 ${t("tabMatch")}</button>
      </div>

      ${tabBody}
    `;

    root.querySelector("#abc-grid-back").addEventListener("click", () => {
      window.GPKA.audio.playEffect("tap");
      view = "grid";
      renderGrid(root);
    });
    root.querySelector("#abc-prev").addEventListener("click", () => {
      if (activeIndex > 0) {
        window.GPKA.audio.playEffect("pop");
        activeIndex--;
        activeTab = "learn";
        window.GPKA.progress.markLetter(data[activeIndex].letter, "learned");
        renderDetail(root);
      }
    });
    root.querySelector("#abc-next").addEventListener("click", () => {
      if (activeIndex < data.length - 1) {
        window.GPKA.audio.playEffect("pop");
        activeIndex++;
        activeTab = "learn";
        window.GPKA.progress.markLetter(data[activeIndex].letter, "learned");
        renderDetail(root);
      }
    });

    root.querySelectorAll("[data-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        window.GPKA.audio.playEffect("tap");
        const nextTab = btn.getAttribute("data-tab");
        if (nextTab === "quiz" && activeTab !== "quiz") quizState = null;
        activeTab = nextTab;
        renderDetail(root);
      });
    });

    if (activeTab === "learn") {
      root.querySelector("#abc-art-btn").addEventListener("click", (e) => window.GPKA.audio.speakWordEn(item, e.currentTarget));
      root.querySelector("#abc-say-letter").addEventListener("click", (e) => window.GPKA.audio.speakLetter(item, e.currentTarget));
      root.querySelector("#abc-say-en").addEventListener("click", (e) => window.GPKA.audio.speakWordEn(item, e.currentTarget));
      root.querySelector("#abc-say-mr").addEventListener("click", (e) => window.GPKA.audio.speakWordMr(item, e.currentTarget));
      root.querySelector("#abc-go-trace").addEventListener("click", () => {
        window.GPKA.audio.playEffect("pop");
        activeTab = "trace";
        renderDetail(root);
      });
    } else if (activeTab === "trace") {
      activeTracer = window.GPKA.tracing.createTracer(root.querySelector("#abc-tracer-mount"), {
        glyph: traceCase === "upper" ? item.letter : item.lower,
        showArrows: traceCase === "upper",
        color: item.color,
        onComplete: () => {
          const res = window.GPKA.progress.markLetter(item.letter, "traced");
          if (res.earnedStar) window.GPKA.app.showToast(t("itemMasteredToast", { item: item.letter }));
          if (res.newly.length) window.GPKA.app.notifyStickers(res.newly);
        }
      });
      root.querySelectorAll("[data-case]").forEach((btn) => {
        btn.addEventListener("click", () => {
          window.GPKA.audio.playEffect("tap");
          traceCase = btn.getAttribute("data-case");
          root.querySelectorAll("[data-case]").forEach((b) => b.classList.remove("active"));
          btn.classList.add("active");
          activeTracer.setGlyph(traceCase === "upper" ? item.letter : item.lower, traceCase === "upper");
        });
      });
      root.querySelector("#abc-go-quiz").addEventListener("click", () => {
        window.GPKA.audio.playEffect("pop");
        quizState = null;
        activeTab = "quiz";
        renderDetail(root);
      });
    } else if (activeTab === "quiz") {
      const fb = root.querySelector("#abc-quiz-fb");
      const hasNext = activeIndex < data.length - 1;
      const goNextLetter = () => {
        window.GPKA.audio.playEffect("pop");
        quizState = null;
        if (hasNext) {
          activeIndex++;
          activeTab = "learn";
          window.GPKA.progress.markLetter(data[activeIndex].letter, "learned");
          renderDetail(root);
        } else {
          view = "grid";
          renderGrid(root);
        }
      };
      if (quizState && quizState.answered) {
        fb.setAttribute("role", "button");
        fb.setAttribute("tabindex", "0");
        fb.setAttribute("aria-label", hasNext ? `Next letter ${data[activeIndex + 1].letter}` : "Back to A to Z");
        fb.addEventListener("click", goNextLetter, { once: true });
        fb.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            goNextLetter();
          }
        }, { once: true });
      }
      root.querySelector("#abc-quiz-hear").addEventListener("click", (e) => window.GPKA.audio.speakWordEn(item, e.currentTarget));
      root.querySelectorAll("[data-opt]").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (quizState && quizState.answered) return;
          const picked = btn.getAttribute("data-opt");
          if (picked === item.letter) {
            if (quizState) quizState.answered = true;
            btn.classList.add("correct", "anim-bounce");
            const nextLabel = hasNext ? `${data[activeIndex + 1].letter} ➜` : "A–Z ➜";
            fb.className = "feedback-strip good clickable anim-bounce";
            fb.setAttribute("role", "button");
            fb.setAttribute("tabindex", "0");
            fb.setAttribute("aria-label", hasNext ? `Next letter ${data[activeIndex + 1].letter}` : "Back to A to Z");
            fb.textContent = `🌟 ${t("greatJob")} ${item.letter} – ${item.word} (${item.marathi})!  •  ${nextLabel}`;
            fb.addEventListener("click", goNextLetter, { once: true });
            fb.addEventListener("keydown", (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                goNextLetter();
              }
            }, { once: true });
            window.GPKA.audio.playEffect("correct");
            window.GPKA.confetti.burst(34);
            const res = window.GPKA.progress.markLetter(item.letter, "quizzed");
            if (res.earnedStar) window.GPKA.app.showToast(t("itemMasteredToast", { item: item.letter }));
            if (res.newly.length) window.GPKA.app.notifyStickers(res.newly);
            root.querySelectorAll("[data-opt]").forEach((b) => (b.disabled = true));
          } else {
            btn.classList.add("wrong", "anim-wiggle");
            fb.className = "feedback-strip hint";
            fb.textContent = `💛 ${t("tryAgain")}`;
            window.GPKA.audio.playEffect("wrong");
            setTimeout(() => btn.classList.remove("wrong", "anim-wiggle"), 700);
          }
        });
      });
    }
  }

  function updateLang() {
    const root = document.getElementById("screen-alphabet");
    if (!root) return;
    if (view === "detail" && activeTab === "trace" && activeTracer) {
      const t = window.GPKA.lang.t;
      const item = window.GPKA.ALPHABET_DATA[activeIndex];
      const learnTab = root.querySelector('[data-tab="learn"]');
      const traceTab = root.querySelector('[data-tab="trace"]');
      const quizTab = root.querySelector('[data-tab="quiz"]');
      if (learnTab) learnTab.textContent = `🔊 ${t("tabLearn")}`;
      if (traceTab) traceTab.textContent = `✏️ ${t("tabTrace")}`;
      if (quizTab) quizTab.textContent = `🎯 ${t("tabMatch")}`;
      const upperBtn = root.querySelector('[data-case="upper"]');
      const lowerBtn = root.querySelector('[data-case="lower"]');
      if (upperBtn) upperBtn.textContent = `${item.letter} (${t("uppercase")})`;
      if (lowerBtn) lowerBtn.textContent = `${item.lower} (${t("lowercase")})`;
      const goQuiz = root.querySelector("#abc-go-quiz");
      if (goQuiz) goQuiz.textContent = `🎯 ${t("tabMatch")} ➜`;
      activeTracer.updateLabels();
      return;
    }
    if (view === "detail") renderDetail(root);
    else renderGrid(root);
  }

  function render(params) {
    const root = document.getElementById("screen-alphabet");
    if (!root) return;
    if (params && params.stage !== undefined) {
      stageFilter = params.stage;
      view = "grid";
    }
    if (params && params.letter) {
      const idx = window.GPKA.ALPHABET_DATA.findIndex((d) => d.letter === params.letter.toUpperCase());
      if (idx >= 0) {
        activeIndex = idx;
        activeTab = "learn";
        view = "detail";
      }
    }
    if (view === "detail") renderDetail(root);
    else renderGrid(root);
  }

  window.GPKA.alphabet = { updateLang, destroyTracer };
  window.GPKA.nav.register("alphabet", render);
})();
