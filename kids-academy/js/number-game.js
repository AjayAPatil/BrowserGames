/* ============================================================================
   Graph Paper Kids Academy — Number Explorer (1–20 Full Learning & 21–100 Names)
   Supports English digits, Devanagari digits (मराठी मोड), and Bilingual mode!
   Activities:
     1. 1–20 Grid, Learn & Count, Trace, Quiz, Order, Missing Number
     2. 21–100 Number Recognition & Number Names (EN + MR + Audio)
   ============================================================================ */
(function () {
  "use strict";
  window.GPKA = window.GPKA || {};

  let view = "grid"; // "grid" | "hundred" | "detail" | "order" | "missing"
  let stageFilter = 0; // 0=All, 1..4
  let activeIndex = 0;
  let activeTab = "learn";
  let activeTracer = null;
  let quizState = null;
  let orderState = null;
  let missingState = null;
  let learnCountedMap = new Map();
  let learnCountedFor = null;
  let selected100 = 21;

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

  function fmt(n) {
    return window.GPKA.lang.num(n);
  }

  function renderGrid(root) {
    destroyTracer();
    const t = window.GPKA.lang.t;
    const lang = window.GPKA.lang.getLang();
    const data = window.GPKA.NUMBER_DATA;
    const filtered = stageFilter === 0 ? data : data.filter((d) => d.stage === stageFilter);

    root.innerHTML = `
      <div class="sub-nav-row">
        <button type="button" class="small-back-btn" id="num-home-back">◀ ${t("home")}</button>
        <strong class="sub-nav-title">${t("numbersTitle")} (${window.GPKA.progress.getMasteredNumbersCount()}/20 ⭐)</strong>
      </div>

      <div class="activity-tabs tabs-2">
        <button type="button" class="activity-tab active" id="num-tab-20">🔢 ${t("tabNum1_20")}</button>
        <button type="button" class="activity-tab" id="num-tab-100">💯 ${t("tabNum21_100")}</button>
      </div>

      <div class="audio-btn-row">
        <button type="button" class="pencil-btn pencil-btn-purple" id="num-open-order">
          🔢 ${t("tabOrder")} (${fmt(1)}→${fmt(20)})
        </button>
        <button type="button" class="pencil-btn pencil-btn-orange" id="num-open-missing">
          ❓ ${t("tabMissing")}
        </button>
      </div>

      <div class="stage-filter-row">
        <button type="button" class="filter-pill ${stageFilter === 0 ? "active" : ""}" data-stage="0">${t("all")} (${fmt(1)}–${fmt(20)})</button>
        <button type="button" class="filter-pill ${stageFilter === 1 ? "active" : ""}" data-stage="1">${fmt(1)}–${fmt(5)}</button>
        <button type="button" class="filter-pill ${stageFilter === 2 ? "active" : ""}" data-stage="2">${fmt(6)}–${fmt(10)}</button>
        <button type="button" class="filter-pill ${stageFilter === 3 ? "active" : ""}" data-stage="3">${fmt(11)}–${fmt(15)}</button>
        <button type="button" class="filter-pill ${stageFilter === 4 ? "active" : ""}" data-stage="4">${fmt(16)}–${fmt(20)}</button>
      </div>

      <div class="letter-grid">
        ${filtered.map((item) => {
          const idx = data.indexOf(item);
          const mastered = window.GPKA.progress.isNumberMastered(item.value);
          const bigTxt = lang === "mr" ? item.mrDigit : String(item.value);
          const subTxt = lang === "mr" ? item.mr : lang === "bi" ? `${item.mrDigit} • ${item.mr}` : item.en;
          return `
            <button type="button" class="tile-btn ${mastered ? "mastered" : ""}" data-idx="${idx}"
              style="border-color:${mastered ? "var(--mint-dark)" : item.color}">
              ${mastered ? '<span class="tile-star">⭐</span>' : ""}
              <span class="tile-big" style="color:${item.color}">${bigTxt}</span>
              <span class="tile-small">${subTxt}</span>
            </button>
          `;
        }).join("")}
      </div>
    `;

    root.querySelector("#num-home-back").addEventListener("click", () => {
      window.GPKA.audio.playEffect("tap");
      window.GPKA.nav.go("home");
    });
    root.querySelector("#num-tab-100").addEventListener("click", () => {
      window.GPKA.audio.playEffect("pop");
      view = "hundred";
      renderHundred(root);
    });
    root.querySelector("#num-open-order").addEventListener("click", () => {
      window.GPKA.audio.playEffect("pop");
      view = "order";
      renderOrderGame(root, true);
    });
    root.querySelector("#num-open-missing").addEventListener("click", () => {
      window.GPKA.audio.playEffect("pop");
      view = "missing";
      renderMissingGame(root, true);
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
        window.GPKA.progress.markNumber(data[activeIndex].value, "learned");
        renderDetail(root);
      });
    });
  }

  // 21–100 Recognition & Number Names (English & Marathi)
  function renderHundred(root) {
    destroyTracer();
    const t = window.GPKA.lang.t;
    const lang = window.GPKA.lang.getLang();
    const all100 = window.GPKA.MARATHI_NUMBERS_100 || [];
    const list = all100.slice(20); // 21..100
    const cur = all100[selected100 - 1] || list[0];

    root.innerHTML = `
      <div class="sub-nav-row">
        <button type="button" class="small-back-btn" id="h-home-back">◀ ${t("home")}</button>
        <strong class="sub-nav-title">${t("tabNum21_100")}</strong>
      </div>

      <div class="activity-tabs tabs-2">
        <button type="button" class="activity-tab" id="h-tab-20">🔢 ${t("tabNum1_20")}</button>
        <button type="button" class="activity-tab active">💯 ${t("tabNum21_100")}</button>
      </div>

      <div class="hero-display-card" id="h-preview-card" style="border-color:var(--lavender-dark)">
        <div class="big-glyph-pair">
          <span class="glyph-number" style="color:var(--coral)">${lang === "mr" ? cur.mrDigit : cur.value}</span>
          <span class="glyph-lower" style="color:var(--ink-soft)">${lang === "mr" ? cur.value : cur.mrDigit}</span>
        </div>
        <div class="bilingual-word-box">
          <span class="word-mr">${cur.mr}</span>
          <span class="word-en" style="font-size:1.15rem">${cur.en}</span>
        </div>
        <div class="audio-btn-row">
          <button type="button" class="pencil-btn pencil-btn-blue" id="h-say-en">🔊 ${cur.en}</button>
          <button type="button" class="pencil-btn pencil-btn-orange" id="h-say-mr">🔊 ${cur.mr}</button>
        </div>
      </div>

      <div class="number-100-grid">
        ${list.map((it) => `
          <button type="button" class="tile-btn ${it.value === cur.value ? "mastered" : ""}" style="min-height:36px;padding:2px;border-width:2px;border-color:${it.value === cur.value ? "var(--coral)" : "var(--grid-major)"}" data-hval="${it.value}">
            <span class="tile-big" style="font-size:0.92rem;color:${it.value === cur.value ? "var(--coral-dark)" : "var(--ink)"}">${lang === "mr" ? it.mrDigit : it.value}</span>
            <span class="tile-small" style="font-size:0.55rem">${lang === "mr" ? it.value : it.mrDigit}</span>
          </button>
        `).join("")}
      </div>
    `;

    root.querySelector("#h-home-back").addEventListener("click", () => {
      window.GPKA.audio.playEffect("tap");
      window.GPKA.nav.go("home");
    });
    root.querySelector("#h-tab-20").addEventListener("click", () => {
      window.GPKA.audio.playEffect("tap");
      view = "grid";
      renderGrid(root);
    });
    root.querySelector("#h-say-en").addEventListener("click", (e) => window.GPKA.audio.speakNumberEn(cur, e.currentTarget));
    root.querySelector("#h-say-mr").addEventListener("click", (e) => window.GPKA.audio.speakNumberMr(cur, e.currentTarget));

    root.querySelectorAll("[data-hval]").forEach((btn) => {
      btn.addEventListener("click", () => {
        selected100 = parseInt(btn.getAttribute("data-hval"), 10);
        window.GPKA.progress.markMarathiNumberLearned(selected100);
        const picked = all100[selected100 - 1];
        if (picked) {
          if (lang === "mr") window.GPKA.audio.speakNumberMr(picked);
          else window.GPKA.audio.speakNumberEn(picked);
        }
        renderHundred(root);
      });
    });
  }

  function renderDetail(root) {
    destroyTracer();
    const t = window.GPKA.lang.t;
    const lang = window.GPKA.lang.getLang();
    const data = window.GPKA.NUMBER_DATA;
    const item = data[activeIndex];
    const rec = window.GPKA.progress.getState().numbers[String(item.value)] || {};
    let tabBody = "";

    if (activeTab === "learn") {
      if (learnCountedFor !== item.value) {
        learnCountedFor = item.value;
        learnCountedMap.clear();
      }
      const itemsHtml = Array.from({ length: item.value }, (_, i) => {
        const order = learnCountedMap.get(String(i + 1));
        return `
        <button type="button" class="garden-obj${order ? " counted" : ""}" data-obj="${i + 1}" aria-label="${i + 1}">
          ${window.GPKA.getSVG(item.icon)}${order ? `<span class="count-chip">${lang === "mr" ? window.GPKA.marathiUtils.toDevanagariDigits(order) : order}</span>` : ""}
        </button>
      `;
      }).join("");

      tabBody = `
        <div class="hero-display-card" style="border-color:${item.color}">
          <div class="big-glyph-pair">
            <span class="glyph-number" style="color:${item.color}">${lang === "mr" ? item.mrDigit : item.value}</span>
            <span class="glyph-lower" style="color:var(--ink-soft);font-size:2.9rem">${lang === "mr" ? item.value : item.mrDigit}</span>
          </div>
          <div class="bilingual-word-box">
            <span class="word-en">${item.en}</span>
            <span class="word-mr">${item.mr}</span>
          </div>
          <div class="garden-arena ${item.value > 10 ? "many-items" : ""}" id="num-tap-arena">
            ${itemsHtml}
          </div>
          <div class="audio-btn-row">
            <button type="button" class="pencil-btn pencil-btn-blue" id="num-say-en">🔊 ${t("listenNumber")} (${item.en})</button>
            <button type="button" class="pencil-btn pencil-btn-orange" id="num-say-mr">🔊 ${t("listenMarathiNum")} (${item.mr})</button>
          </div>
          <button type="button" class="pencil-btn pencil-btn-green pencil-btn-xl" id="num-go-trace">
            ✏️ ${t("tabTrace")} ${lang === "mr" ? item.mrDigit : item.value} ➜
          </button>
        </div>
      `;
    } else if (activeTab === "trace") {
      tabBody = `
        <div class="notebook-card" style="align-items:center">
          <div id="num-tracer-mount" class="tracing-host"></div>
          <button type="button" class="pencil-btn pencil-btn-purple pencil-btn-xl" id="num-go-quiz">
            🎯 ${t("tabMatch")} ➜
          </button>
        </div>
      `;
    } else if (activeTab === "quiz") {
      if (!quizState || quizState.value !== item.value) {
        const distractors = shuffle(data.filter((d) => d.value !== item.value)).slice(0, 2);
        quizState = { value: item.value, options: shuffle([item, ...distractors]), answered: false };
      }
      const opts = quizState.options;
      const hasNext = activeIndex < data.length - 1;
      const nextLabel = hasNext ? `${fmt(data[activeIndex + 1].value)} ➜` : `${fmt(1)}–${fmt(20)} ➜`;
      tabBody = `
        <div class="notebook-card">
          <div class="prompt-banner">
            <span>${t("pickNumber")}: <strong style="color:${item.color}">${window.GPKA.lang.pick(item.en, item.mr)}</strong></span>
            <button type="button" class="pencil-btn pencil-btn-blue" id="num-quiz-hear">
              🔊 ${window.GPKA.lang.pick(item.en, item.mr)}
            </button>
          </div>
          <div class="options-row-3">
            ${opts.map((opt) => {
              const isCorrect = quizState.answered && opt.value === item.value;
              return `
              <button type="button" class="choice-btn${isCorrect ? " correct" : ""}" data-val="${opt.value}" ${quizState.answered ? "disabled" : ""}>
                <span style="color:${opt.color}">${lang === "mr" ? opt.mrDigit : opt.value}</span>
                <span class="choice-sub">${lang === "mr" ? opt.value : opt.mrDigit}</span>
              </button>
            `;
            }).join("")}
          </div>
          <div class="feedback-strip${quizState.answered ? " good clickable" : ""}" id="num-quiz-fb">${quizState.answered ? `🌟 ${t("greatJob")} ${item.en} (${item.mr})! • ${nextLabel}` : t("tapToHear")}</div>
        </div>
      `;
    }

    root.innerHTML = `
      <div class="sub-nav-row">
        <button type="button" class="small-back-btn" id="num-grid-back">◀ ${fmt(1)}–${fmt(20)}</button>
        <strong class="sub-nav-title">${lang === "mr" ? item.mrDigit : item.value} • ${window.GPKA.lang.pick(item.en, item.mr)}</strong>
        <div style="display:flex;gap:6px">
          <button type="button" class="small-back-btn" id="num-prev" ${activeIndex === 0 ? "disabled" : ""}>←</button>
          <button type="button" class="small-back-btn" id="num-next" ${activeIndex === data.length - 1 ? "disabled" : ""}>→</button>
        </div>
      </div>

      <div class="activity-tabs">
        <button type="button" class="activity-tab ${activeTab === "learn" ? "active" : ""} ${rec.learned ? "done-tab" : ""}" data-tab="learn">🔊 ${t("tabLearn")}</button>
        <button type="button" class="activity-tab ${activeTab === "trace" ? "active" : ""} ${rec.traced ? "done-tab" : ""}" data-tab="trace">✏️ ${t("tabTrace")}</button>
        <button type="button" class="activity-tab ${activeTab === "quiz" ? "active" : ""} ${rec.quizzed ? "done-tab" : ""}" data-tab="quiz">🎯 ${t("tabMatch")}</button>
      </div>

      ${tabBody}
    `;

    root.querySelector("#num-grid-back").addEventListener("click", () => {
      window.GPKA.audio.playEffect("tap");
      view = "grid";
      renderGrid(root);
    });
    root.querySelector("#num-prev").addEventListener("click", () => {
      if (activeIndex > 0) {
        window.GPKA.audio.playEffect("pop");
        activeIndex--;
        activeTab = "learn";
        window.GPKA.progress.markNumber(data[activeIndex].value, "learned");
        renderDetail(root);
      }
    });
    root.querySelector("#num-next").addEventListener("click", () => {
      if (activeIndex < data.length - 1) {
        window.GPKA.audio.playEffect("pop");
        activeIndex++;
        activeTab = "learn";
        window.GPKA.progress.markNumber(data[activeIndex].value, "learned");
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
      let c = learnCountedMap.size;
      root.querySelectorAll(".garden-obj").forEach((el) => {
        el.addEventListener("click", () => {
          const id = el.getAttribute("data-obj");
          if (!learnCountedMap.has(id)) {
            c++;
            learnCountedMap.set(id, c);
            el.classList.add("counted", "anim-bounce");
            const chip = document.createElement("span");
            chip.className = "count-chip";
            chip.textContent = lang === "mr" ? window.GPKA.marathiUtils.toDevanagariDigits(c) : String(c);
            el.appendChild(chip);
            window.GPKA.audio.playCountChime(c);
          } else {
            window.GPKA.audio.playEffect("pop");
          }
        });
      });
      root.querySelector("#num-say-en").addEventListener("click", (e) => window.GPKA.audio.speakNumberEn(item, e.currentTarget));
      root.querySelector("#num-say-mr").addEventListener("click", (e) => window.GPKA.audio.speakNumberMr(item, e.currentTarget));
      root.querySelector("#num-go-trace").addEventListener("click", () => {
        window.GPKA.audio.playEffect("pop");
        activeTab = "trace";
        renderDetail(root);
      });
    } else if (activeTab === "trace") {
      const glyph = lang === "mr" ? item.mrDigit : String(item.value);
      const hasGuide = lang !== "mr" && Boolean(window.GPKA.STROKE_GUIDES && window.GPKA.STROKE_GUIDES[glyph]);
      activeTracer = window.GPKA.tracing.createTracer(root.querySelector("#num-tracer-mount"), {
        glyph,
        showArrows: hasGuide,
        color: item.color,
        onComplete: () => {
          const res = window.GPKA.progress.markNumber(item.value, "traced");
          if (res.earnedStar) window.GPKA.app.showToast(t("itemMasteredToast", { item: glyph }));
          if (res.newly.length) window.GPKA.app.notifyStickers(res.newly);
        }
      });
      const arrowsPill = root.querySelector('[data-role="toggle-arrows"]');
      if (arrowsPill && !hasGuide) arrowsPill.hidden = true;
      root.querySelector("#num-go-quiz").addEventListener("click", () => {
        window.GPKA.audio.playEffect("pop");
        quizState = null;
        activeTab = "quiz";
        renderDetail(root);
      });
    } else if (activeTab === "quiz") {
      const fb = root.querySelector("#num-quiz-fb");
      const hasNext = activeIndex < data.length - 1;
      const goNextNumber = () => {
        window.GPKA.audio.playEffect("pop");
        quizState = null;
        if (hasNext) {
          activeIndex++;
          activeTab = "learn";
          window.GPKA.progress.markNumber(data[activeIndex].value, "learned");
          renderDetail(root);
        } else {
          view = "grid";
          renderGrid(root);
        }
      };
      if (quizState && quizState.answered) {
        fb.addEventListener("click", goNextNumber, { once: true });
      }
      root.querySelector("#num-quiz-hear").addEventListener("click", (e) => {
        if (lang === "mr") window.GPKA.audio.speakNumberMr(item, e.currentTarget);
        else window.GPKA.audio.speakNumberEn(item, e.currentTarget);
      });
      root.querySelectorAll("[data-val]").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (quizState && quizState.answered) return;
          const val = parseInt(btn.getAttribute("data-val"), 10);
          if (val === item.value) {
            quizState.answered = true;
            btn.classList.add("correct", "anim-bounce");
            const nextLabel = hasNext ? `${fmt(data[activeIndex + 1].value)} ➜` : `${fmt(1)}–${fmt(20)} ➜`;
            fb.className = "feedback-strip good clickable anim-bounce";
            fb.textContent = `🌟 ${t("greatJob")} ${item.en} (${item.mr})! • ${nextLabel}`;
            fb.addEventListener("click", goNextNumber, { once: true });
            window.GPKA.audio.playEffect("correct");
            window.GPKA.confetti.burst(34);
            const res = window.GPKA.progress.markNumber(item.value, "quizzed");
            if (res.earnedStar) window.GPKA.app.showToast(t("itemMasteredToast", { item: fmt(item.value) }));
            if (res.newly.length) window.GPKA.app.notifyStickers(res.newly);
            root.querySelectorAll("[data-val]").forEach((b) => (b.disabled = true));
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

  function renderOrderGame(root, fresh) {
    destroyTracer();
    const t = window.GPKA.lang.t;
    const lang = window.GPKA.lang.getLang();
    const disp = (n) => (lang === "mr" ? window.GPKA.marathiUtils.toDevanagariDigits(n) : String(n));
    if (fresh || !orderState) {
      const start = Math.floor(Math.random() * 17) + 1;
      const targetSeq = [start, start + 1, start + 2, start + 3];
      orderState = { targetSeq, choices: shuffle(targetSeq), nextIdx: 0, completed: false };
    }
    const { targetSeq, choices } = orderState;

    root.innerHTML = `
      <div class="sub-nav-row">
        <button type="button" class="small-back-btn" id="ord-back">◀ ${fmt(1)}–${fmt(20)}</button>
        <strong class="sub-nav-title">${t("tabOrder")}</strong>
      </div>
      <div class="notebook-card">
        <div class="prompt-banner">${t("arrangeOrder")}</div>
        <div class="sequence-row" id="ord-slots">
          ${targetSeq.map((n, i) => {
            const filled = i < orderState.nextIdx;
            return `<div class="seq-slot ${filled ? "filled" : "empty"}" data-slot="${i}">${filled ? disp(n) : "?"}</div>`;
          }).join("")}
        </div>
        <div class="options-row-4">
          ${choices.map((num) => {
            const used = targetSeq.slice(0, orderState.nextIdx).includes(num);
            return `<button type="button" class="choice-btn" style="${used ? "opacity:0.35" : ""}" data-pick="${num}" ${used ? "disabled" : ""}>${disp(num)}</button>`;
          }).join("")}
        </div>
        <div class="feedback-strip${orderState.completed ? " good" : ""}" id="ord-fb">${orderState.completed ? `🌟 ${t("greatJob")} ${targetSeq.map(disp).join(" → ")}!` : ""}</div>
        <button type="button" class="pencil-btn pencil-btn-green${orderState.completed ? "" : " hidden"}" id="ord-next">🔄 ${t("nextQuestion")}</button>
      </div>
    `;

    root.querySelector("#ord-back").addEventListener("click", () => {
      window.GPKA.audio.playEffect("tap");
      view = "grid";
      orderState = null;
      renderGrid(root);
    });
    const fb = root.querySelector("#ord-fb");
    const nextBtn = root.querySelector("#ord-next");
    nextBtn.addEventListener("click", () => {
      window.GPKA.audio.playEffect("pop");
      renderOrderGame(root, true);
    });

    root.querySelectorAll("[data-pick]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (orderState.completed) return;
        const val = parseInt(btn.getAttribute("data-pick"), 10);
        if (val === targetSeq[orderState.nextIdx]) {
          const slot = root.querySelector(`[data-slot="${orderState.nextIdx}"]`);
          slot.textContent = disp(val);
          slot.classList.remove("empty");
          slot.classList.add("filled", "anim-bounce");
          btn.disabled = true;
          btn.style.opacity = "0.35";
          window.GPKA.audio.playCountChime(orderState.nextIdx + 1);
          orderState.nextIdx++;
          if (orderState.nextIdx === targetSeq.length) {
            orderState.completed = true;
            fb.className = "feedback-strip good";
            fb.textContent = `🌟 ${t("greatJob")} ${targetSeq.map(disp).join(" → ")}!`;
            window.GPKA.audio.playEffect("correct");
            window.GPKA.confetti.burst(38);
            window.GPKA.progress.addStars(1);
            nextBtn.classList.remove("hidden");
          }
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

  function renderMissingGame(root, fresh) {
    destroyTracer();
    const t = window.GPKA.lang.t;
    const lang = window.GPKA.lang.getLang();
    const disp = (n) => (lang === "mr" ? window.GPKA.marathiUtils.toDevanagariDigits(n) : String(n));
    if (fresh || !missingState) {
      const start = Math.floor(Math.random() * 17) + 1;
      const seq = [start, start + 1, start + 2, start + 3];
      const missPos = Math.floor(Math.random() * seq.length);
      const answer = seq[missPos];
      const pool = window.GPKA.NUMBER_DATA.map((d) => d.value).filter((v) => v !== answer);
      missingState = { seq, missPos, answer, options: shuffle([answer, ...shuffle(pool).slice(0, 2)]), answered: false };
    }
    const { seq, missPos, answer, options } = missingState;

    root.innerHTML = `
      <div class="sub-nav-row">
        <button type="button" class="small-back-btn" id="mis-back">◀ ${fmt(1)}–${fmt(20)}</button>
        <strong class="sub-nav-title">${t("tabMissing")}</strong>
      </div>
      <div class="notebook-card">
        <div class="prompt-banner">${t("findMissing")}</div>
        <div class="sequence-row">
          ${seq.map((n, i) => `
            <div class="seq-slot ${i === missPos ? (missingState.answered ? "filled" : "empty") : ""}" id="mis-slot-${i}">
              ${i === missPos && !missingState.answered ? "?" : disp(n)}
            </div>
          `).join("")}
        </div>
        <div class="options-row-3">
          ${options.map((n) => `
            <button type="button" class="choice-btn${missingState.answered && n === answer ? " correct" : ""}" data-ans="${n}" ${missingState.answered ? "disabled" : ""}>${disp(n)}</button>
          `).join("")}
        </div>
        <div class="feedback-strip${missingState.answered ? " good" : ""}" id="mis-fb">${missingState.answered ? `🌟 ${t("greatJob")} ${seq.map(disp).join(", ")}!` : ""}</div>
        <button type="button" class="pencil-btn pencil-btn-green${missingState.answered ? "" : " hidden"}" id="mis-next">🔄 ${t("nextQuestion")}</button>
      </div>
    `;

    root.querySelector("#mis-back").addEventListener("click", () => {
      window.GPKA.audio.playEffect("tap");
      view = "grid";
      missingState = null;
      renderGrid(root);
    });
    const fb = root.querySelector("#mis-fb");
    const nextBtn = root.querySelector("#mis-next");
    nextBtn.addEventListener("click", () => {
      window.GPKA.audio.playEffect("pop");
      renderMissingGame(root, true);
    });

    root.querySelectorAll("[data-ans]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (missingState.answered) return;
        const val = parseInt(btn.getAttribute("data-ans"), 10);
        if (val === answer) {
          missingState.answered = true;
          btn.classList.add("correct", "anim-bounce");
          const slot = root.querySelector("#mis-slot-" + missPos);
          slot.textContent = disp(answer);
          slot.classList.remove("empty");
          slot.classList.add("filled", "anim-bounce");
          fb.className = "feedback-strip good";
          fb.textContent = `🌟 ${t("greatJob")} ${seq.map(disp).join(", ")}!`;
          window.GPKA.audio.playEffect("correct");
          window.GPKA.confetti.burst(34);
          window.GPKA.progress.addStars(1);
          root.querySelectorAll("[data-ans]").forEach((b) => (b.disabled = true));
          nextBtn.classList.remove("hidden");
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

  function updateLang() {
    const root = document.getElementById("screen-numbers");
    if (!root) return;
    if (view === "detail") renderDetail(root);
    else if (view === "hundred") renderHundred(root);
    else if (view === "order") renderOrderGame(root, false);
    else if (view === "missing") renderMissingGame(root, false);
    else renderGrid(root);
  }

  function render(params) {
    const root = document.getElementById("screen-numbers");
    if (!root) return;
    if (params && params.stage !== undefined) {
      stageFilter = params.stage;
      view = "grid";
    }
    if (params && params.view === "hundred") view = "hundred";
    if (view === "detail") renderDetail(root);
    else if (view === "hundred") renderHundred(root);
    else if (view === "order") renderOrderGame(root, false);
    else if (view === "missing") renderMissingGame(root, false);
    else renderGrid(root);
  }

  window.GPKA.numbers = { updateLang, destroyTracer };
  window.GPKA.nav.register("numbers", render);
})();
