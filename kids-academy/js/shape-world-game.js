/* ============================================================================
   Graph Paper Kids Academy — Game 5: Shape World (EN & मराठी)
   6 Shapes: Circle–वर्तुळ, Square–चौकोन, Triangle–त्रिकोण,
             Rectangle–आयत, Star–तारा, Heart–हृदय
   Modes: Learn | Identify & Match | Sort | Trace Shape | Find in Scene
   ============================================================================ */
(function () {
  "use strict";
  window.GPKA = window.GPKA || {};

  let mode = "learn"; // "learn" | "quiz" | "sort" | "trace" | "find"
  let activeIdx = 0;
  let activeTracer = null;
  let round = null;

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

  function shapes() { return window.GPKA.SHAPES_DATA || []; }
  function label(s) { return window.GPKA.lang.pick(s.nameEn, s.nameMr); }

  function newQuiz() {
    const list = shapes();
    const target = shuffle(list)[0];
    const distractors = shuffle(list.filter((s) => s.id !== target.id)).slice(0, 2);
    round = { target, options: shuffle([target, ...distractors]), answered: false };
  }

  function newSort() {
    const list = shapes();
    const target = shuffle(list)[0];
    const isRound = target.sides === 0;
    round = { target, answer: isRound ? "round" : "corners", answered: false };
  }

  function newFind() {
    const list = shapes();
    const target = shuffle(list)[0];
    const items = [];
    for (let i = 0; i < 2; i++) items.push({ id: "t" + i, shapeId: target.id, icon: target.icon, name: label(target), found: false });
    const others = shuffle(list.filter((s) => s.id !== target.id)).slice(0, 4);
    others.forEach((o, idx) => items.push({ id: "o" + idx, shapeId: o.id, icon: o.icon, name: label(o), found: false }));
    round = { target, items: shuffle(items), foundCount: 0, done: false };
  }

  function render(fresh) {
    const root = document.getElementById("screen-shape-world");
    if (!root) return;
    destroyTracer();
    const t = window.GPKA.lang.t;
    const lang = window.GPKA.lang.getLang();
    const list = shapes();
    if (!list.length) return;

    let body = "";

    if (mode === "learn") {
      const s = list[activeIdx] || list[0];
      const infoText = s.sides > 0 ? t("sidesLabel", { n: window.GPKA.lang.num(s.sides) }) : t("roundLabel");
      body = `
        <div class="hero-display-card" style="border-color:${s.color}">
          <div style="display:flex;gap:7px;flex-wrap:wrap;justify-content:center">
            ${list.map((it, i) => `
              <button type="button" class="filter-pill ${i === activeIdx ? "active" : ""}" data-si="${i}" style="padding:4px 10px">
                ${lang === "mr" ? it.nameMr : it.nameEn}
              </button>
            `).join("")}
          </div>
          <button type="button" class="hero-art-box anim-bounce" id="sh-art">${window.GPKA.getSVG(s.icon)}</button>
          <div class="bilingual-word-box">
            <span class="word-en">${s.nameEn}</span>
            <span class="word-mr">${s.nameMr}</span>
            <span class="phonics-pill">${infoText} • ${window.GPKA.lang.pick(s.exampleEn, s.exampleMr)}</span>
          </div>
          <div class="audio-btn-row">
            <button type="button" class="pencil-btn pencil-btn-blue" id="sh-say-en">🔊 ${s.nameEn}</button>
            <button type="button" class="pencil-btn pencil-btn-orange" id="sh-say-mr">🔊 ${s.nameMr}</button>
          </div>
          <button type="button" class="pencil-btn pencil-btn-green pencil-btn-xl" id="sh-go-trace">✏️ ${t("tabTrace")} ➜</button>
        </div>
      `;
    } else if (mode === "quiz") {
      if (fresh || !round || !round.options) newQuiz();
      const target = round.target;
      body = `
        <div class="notebook-card">
          <div class="prompt-banner">
            <span>${t("pickShape")}: <strong style="color:${target.color}">${label(target)}</strong></span>
            <button type="button" class="pencil-btn pencil-btn-blue" id="sh-quiz-hear">🔊 ${label(target)}</button>
          </div>
          <div class="options-row-3">
            ${round.options.map((opt) => `
              <button type="button" class="choice-btn ${round.answered && opt.id === target.id ? "correct" : ""}" data-sq="${opt.id}" ${round.answered ? "disabled" : ""}>
                ${window.GPKA.getSVG(opt.icon)}
                <span class="choice-sub">${label(opt)}</span>
              </button>
            `).join("")}
          </div>
          <div class="feedback-strip ${round.answered ? "good" : ""}" id="sh-msg">${round.answered ? `🌟 ${t("greatJob")} ${label(target)}!` : t("tapToHear")}</div>
          <button type="button" class="pencil-btn pencil-btn-green ${round.answered ? "" : "hidden"}" id="sh-next">🔄 ${t("nextQuestion")}</button>
        </div>
      `;
    } else if (mode === "sort") {
      if (fresh || !round || !round.answer) newSort();
      const target = round.target;
      body = `
        <div class="notebook-card">
          <div class="prompt-banner">
            <div style="width:94px;height:94px">${window.GPKA.getSVG(target.icon)}</div>
            <strong>${label(target)}</strong>
          </div>
          <div class="sort-baskets-row">
            <button type="button" class="sort-basket-btn" style="background:#fff0f5;border-color:#d15674" data-ss="round" ${round.answered ? "disabled" : ""}>
              <span style="font-size:1.8rem">⭕</span>
              <span>${t("sortShapeRound")}</span>
            </button>
            <button type="button" class="sort-basket-btn" style="background:#eaf6ff;border-color:#2596be" data-ss="corners" ${round.answered ? "disabled" : ""}>
              <span style="font-size:1.8rem">🔷</span>
              <span>${t("sortShapeCorners")}</span>
            </button>
          </div>
          <div class="feedback-strip ${round.answered ? "good" : ""}" id="sh-msg">${round.answered ? `🌟 ${t("greatJob")}` : ""}</div>
          <button type="button" class="pencil-btn pencil-btn-green ${round.answered ? "" : "hidden"}" id="sh-next">🔄 ${t("nextQuestion")}</button>
        </div>
      `;
    } else if (mode === "trace") {
      const s = list[activeIdx] || list[0];
      body = `
        <div class="notebook-card" style="align-items:center">
          <div style="display:flex;gap:7px;flex-wrap:wrap;justify-content:center">
            ${list.map((it, i) => `
              <button type="button" class="filter-pill ${i === activeIdx ? "active" : ""}" data-si="${i}" style="padding:4px 10px">
                ${it.traceGlyph} ${lang === "mr" ? it.nameMr : it.nameEn}
              </button>
            `).join("")}
          </div>
          <div id="sh-tracer-mount" class="tracing-host"></div>
        </div>
      `;
    } else if (mode === "find") {
      if (fresh || !round || !round.items) newFind();
      body = `
        <div class="notebook-card">
          <div class="prompt-banner">
            <span>${t("findShapePrompt")}: <strong style="color:${round.target.color}">${label(round.target)}</strong></span>
            <span class="prompt-sub">${window.GPKA.lang.num(round.foundCount)} / ${window.GPKA.lang.num(2)}</span>
          </div>
          <div class="shape-scene-grid">
            ${round.items.map((it) => `
              <button type="button" class="shape-scene-item ${it.found ? "found" : ""}" data-sf="${it.id}" ${it.found ? "disabled" : ""}>
                ${window.GPKA.getSVG(it.icon)}
                <span>${it.found ? "✓ " : ""}${it.name}</span>
              </button>
            `).join("")}
          </div>
          <div class="feedback-strip ${round.done ? "good" : ""}" id="sh-msg">${round.done ? `🌟 ${t("greatJob")}` : t("tapToHear")}</div>
          <button type="button" class="pencil-btn pencil-btn-green ${round.done ? "" : "hidden"}" id="sh-next">🔄 ${t("nextQuestion")}</button>
        </div>
      `;
    }

    root.innerHTML = `
      <div class="sub-nav-row">
        <button type="button" class="small-back-btn" id="sh-home">◀ ${t("home")}</button>
        <strong class="sub-nav-title">🔷 ${t("shapeWorldTitle")}</strong>
      </div>
      <div class="activity-tabs tabs-5" role="tablist">
        <button type="button" class="activity-tab ${mode === "learn" ? "active" : ""}" data-sm="learn">🔊 ${t("tabLearn")}</button>
        <button type="button" class="activity-tab ${mode === "quiz" ? "active" : ""}" data-sm="quiz">🎯 ${t("tabMatch")}</button>
        <button type="button" class="activity-tab ${mode === "sort" ? "active" : ""}" data-sm="sort">🧺 ${t("tabSort")}</button>
        <button type="button" class="activity-tab ${mode === "trace" ? "active" : ""}" data-sm="trace">✏️ ${t("tabTrace")}</button>
        <button type="button" class="activity-tab ${mode === "find" ? "active" : ""}" data-sm="find">🔍 ${t("tabFind")}</button>
      </div>
      ${body}
    `;

    root.querySelector("#sh-home").addEventListener("click", () => {
      destroyTracer();
      window.GPKA.audio.playEffect("tap");
      window.GPKA.nav.go("home");
    });

    root.querySelectorAll("[data-sm]").forEach((btn) => {
      btn.addEventListener("click", () => {
        window.GPKA.audio.playEffect("tap");
        mode = btn.getAttribute("data-sm");
        round = null;
        render(true);
      });
    });

    const msg = root.querySelector("#sh-msg");
    const nextBtn = root.querySelector("#sh-next");
    if (nextBtn) nextBtn.addEventListener("click", () => { window.GPKA.audio.playEffect("pop"); render(true); });

    root.querySelectorAll("[data-si]").forEach((b) => {
      b.addEventListener("click", () => {
        activeIdx = parseInt(b.getAttribute("data-si"), 10);
        window.GPKA.progress.markShape(list[activeIdx].id, false, false);
        window.GPKA.audio.playEffect("pop");
        render(false);
      });
    });

    if (mode === "learn") {
      const s = list[activeIdx];
      root.querySelector("#sh-art").addEventListener("click", (e) => {
        window.GPKA.progress.markShape(s.id, false, false);
        window.GPKA.audio.speakPhrase(label(s), lang === "mr" ? "mr" : "en", e.currentTarget);
      });
      root.querySelector("#sh-say-en").addEventListener("click", (e) => window.GPKA.audio.speakPhrase(s.nameEn, "en", e.currentTarget));
      root.querySelector("#sh-say-mr").addEventListener("click", (e) => window.GPKA.audio.speakPhrase(s.nameMr, "mr", e.currentTarget));
      root.querySelector("#sh-go-trace").addEventListener("click", () => { mode = "trace"; render(false); });
    } else if (mode === "trace") {
      const s = list[activeIdx];
      const hasGuide = Boolean(window.GPKA.STROKE_GUIDES && window.GPKA.STROKE_GUIDES[s.traceGlyph]);
      activeTracer = window.GPKA.tracing.createTracer(root.querySelector("#sh-tracer-mount"), {
        glyph: s.traceGlyph,
        showArrows: hasGuide,
        color: s.color,
        onComplete: () => {
          const newly = window.GPKA.progress.markShape(s.id, true, false);
          if (newly.length) window.GPKA.app.notifyStickers(newly);
        }
      });
      const arrBtn = root.querySelector('[data-role="toggle-arrows"]');
      if (arrBtn && !hasGuide) arrBtn.hidden = true;
    } else if (mode === "quiz") {
      root.querySelector("#sh-quiz-hear").addEventListener("click", (e) => window.GPKA.audio.speakPhrase(label(round.target), lang === "mr" ? "mr" : "en", e.currentTarget));
      root.querySelectorAll("[data-sq]").forEach((b) => {
        b.addEventListener("click", () => {
          if (round.answered) return;
          if (b.getAttribute("data-sq") === round.target.id) {
            round.answered = true;
            window.GPKA.audio.playEffect("correct");
            window.GPKA.confetti.burst(34);
            const newly = window.GPKA.progress.markShape(round.target.id, false, true);
            if (newly.length) window.GPKA.app.notifyStickers(newly);
            render(false);
          } else {
            b.classList.add("wrong", "anim-wiggle");
            msg.className = "feedback-strip hint";
            msg.textContent = `💛 ${t("tryAgain")}`;
            window.GPKA.audio.playEffect("wrong");
            setTimeout(() => b.classList.remove("wrong", "anim-wiggle"), 600);
          }
        });
      });
    } else if (mode === "sort") {
      root.querySelectorAll("[data-ss]").forEach((b) => {
        b.addEventListener("click", () => {
          if (round.answered) return;
          if (b.getAttribute("data-ss") === round.answer) {
            round.answered = true;
            window.GPKA.audio.playEffect("correct");
            window.GPKA.confetti.burst(34);
            window.GPKA.progress.markShape(round.target.id, false, true);
            render(false);
          } else {
            b.classList.add("anim-wiggle");
            msg.className = "feedback-strip hint";
            msg.textContent = `💛 ${t("tryAgain")}`;
            window.GPKA.audio.playEffect("wrong");
            setTimeout(() => b.classList.remove("anim-wiggle"), 550);
          }
        });
      });
    } else if (mode === "find") {
      root.querySelectorAll("[data-sf]").forEach((b) => {
        b.addEventListener("click", () => {
          if (round.done) return;
          const it = round.items.find((x) => x.id === b.getAttribute("data-sf"));
          if (!it || it.found) return;
          if (it.shapeId === round.target.id) {
            it.found = true;
            round.foundCount += 1;
            window.GPKA.audio.playCountChime(round.foundCount);
            if (round.foundCount >= 2) {
              round.done = true;
              window.GPKA.audio.playEffect("correct");
              window.GPKA.confetti.burst(38);
              const newly = window.GPKA.progress.markShape(round.target.id, false, true);
              if (newly.length) window.GPKA.app.notifyStickers(newly);
            }
            render(false);
          } else {
            b.classList.add("wrong", "anim-wiggle");
            msg.className = "feedback-strip hint";
            msg.textContent = `💛 ${t("tryAgain")}`;
            window.GPKA.audio.playEffect("wrong");
            setTimeout(() => b.classList.remove("wrong", "anim-wiggle"), 550);
          }
        });
      });
    }
  }

  window.GPKA.shapeWorld = { destroyTracer, updateLang: () => render(false) };
  window.GPKA.nav.register("shape-world", () => render(false));
})();
