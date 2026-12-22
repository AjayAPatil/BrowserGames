/* ============================================================================
   Graph Paper Kids Academy — Game 1: Fruit Basket (EN & मराठी)
   8 Fruits: Apple–सफरचंद, Mango–आंबा, Banana–केळी, Orange–संत्रे,
             Grapes–द्राक्षे, Watermelon–कलिंगड, Guava–पेरू, Papaya–पपई
   Modes: Learn | Quiz (Identify/Match) | Sort Baskets | Color | Count
   ============================================================================ */
(function () {
  "use strict";
  window.GPKA = window.GPKA || {};

  let mode = "learn"; // "learn" | "quiz" | "sort" | "color" | "count"
  let activeIdx = 0;
  let round = null;
  let countedMap = new Map();

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function fruits() { return window.GPKA.FRUITS_DATA || []; }
  function label(f) { return window.GPKA.lang.pick(f.nameEn, f.nameMr); }
  function colorLabel(f) { return window.GPKA.lang.pick(f.colorEn, f.colorMr); }

  function newQuiz() {
    const list = fruits();
    const target = shuffle(list)[0];
    const distractors = shuffle(list.filter((f) => f.id !== target.id)).slice(0, 2);
    round = { target, options: shuffle([target, ...distractors]), answered: false };
  }

  function newSort() {
    const list = fruits();
    const target = shuffle(list)[0];
    const isWarm = target.colorKey === "red" || target.colorKey === "orange";
    round = { target, answer: isWarm ? "warm" : "cool", answered: false };
  }

  function newColor() {
    const list = fruits();
    const target = shuffle(list)[0];
    const pool = ["red", "yellow", "orange", "purple", "green"].filter((c) => c !== target.colorKey);
    const map = {
      red: { en: "Red", mr: "लाल", hex: "#ff5a4a" },
      yellow: { en: "Yellow", mr: "पिवळा", hex: "#ffc312" },
      orange: { en: "Orange", mr: "नारिंगी", hex: "#ff922b" },
      purple: { en: "Purple", mr: "जांभळा", hex: "#9b7ede" },
      green: { en: "Green", mr: "हिरवा", hex: "#26b36e" }
    };
    const opts = shuffle([target.colorKey, ...shuffle(pool).slice(0, 2)]).map((k) => ({ key: k, ...map[k] }));
    round = { target, options: opts, answered: false };
  }

  function newCount() {
    const target = shuffle(fruits())[0];
    const count = 2 + Math.floor(Math.random() * 6); // 2..7
    const opts = new Set([count]);
    while (opts.size < 3) {
      const c = Math.max(1, Math.min(9, count + (Math.random() < 0.5 ? -1 : 1) * (1 + Math.floor(Math.random() * 2))));
      opts.add(c);
    }
    countedMap.clear();
    round = { target, count, options: shuffle(Array.from(opts)), answered: false };
  }

  function render(fresh) {
    const root = document.getElementById("screen-fruit-basket");
    if (!root) return;
    const t = window.GPKA.lang.t;
    const lang = window.GPKA.lang.getLang();
    const disp = (n) => (lang === "mr" ? window.GPKA.marathiUtils.toDevanagariDigits(n) : String(n));
    const list = fruits();
    if (!list.length) return;

    let body = "";

    if (mode === "learn") {
      const f = list[activeIdx] || list[0];
      body = `
        <div class="hero-display-card" style="border-color:${f.colorHex}">
          <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center">
            ${list.map((it, i) => `
              <button type="button" class="filter-pill ${i === activeIdx ? "active" : ""}" data-fi="${i}" style="padding:4px 10px">
                ${lang === "mr" ? it.nameMr : it.nameEn}
              </button>
            `).join("")}
          </div>
          <button type="button" class="hero-art-box anim-bounce" id="fb-art">${window.GPKA.getSVG(f.icon)}</button>
          <div class="bilingual-word-box">
            <span class="word-en">${f.nameEn}</span>
            <span class="word-mr">${f.nameMr}</span>
            <span class="phonics-pill" style="background:${f.colorHex}22;border-color:${f.colorHex}">${colorLabel(f)}</span>
          </div>
          <div class="audio-btn-row">
            <button type="button" class="pencil-btn pencil-btn-blue" id="fb-say-en">🔊 ${f.nameEn}</button>
            <button type="button" class="pencil-btn pencil-btn-orange" id="fb-say-mr">🔊 ${f.nameMr}</button>
          </div>
        </div>
      `;
    } else if (mode === "quiz") {
      if (fresh || !round || !round.options) newQuiz();
      const target = round.target;
      body = `
        <div class="notebook-card">
          <div class="prompt-banner">
            <span>${t("pickFruit")}: <strong style="color:${target.colorHex}">${label(target)}</strong></span>
            <button type="button" class="pencil-btn pencil-btn-blue" id="fb-quiz-hear">🔊 ${label(target)}</button>
          </div>
          <div class="options-row-3">
            ${round.options.map((opt) => `
              <button type="button" class="choice-btn ${round.answered && opt.id === target.id ? "correct" : ""}" data-fq="${opt.id}" ${round.answered ? "disabled" : ""}>
                ${window.GPKA.getSVG(opt.icon)}
                <span class="choice-sub">${label(opt)}</span>
              </button>
            `).join("")}
          </div>
          <div class="feedback-strip ${round.answered ? "good" : ""}" id="fb-msg">${round.answered ? `🌟 ${t("greatJob")} ${label(target)}!` : t("tapToHear")}</div>
          <button type="button" class="pencil-btn pencil-btn-green ${round.answered ? "" : "hidden"}" id="fb-next">🔄 ${t("nextQuestion")}</button>
        </div>
      `;
    } else if (mode === "sort") {
      if (fresh || !round || !round.answer) newSort();
      const target = round.target;
      body = `
        <div class="notebook-card">
          <div class="prompt-banner">
            <span>${t("sortFruitPrompt")}</span>
            <div style="width:92px;height:92px">${window.GPKA.getSVG(target.icon)}</div>
            <strong>${label(target)}</strong>
          </div>
          <div class="sort-baskets-row">
            <button type="button" class="sort-basket-btn" style="background:#fff0ec;border-color:#e4572e" data-bs="warm" ${round.answered ? "disabled" : ""}>
              <span style="font-size:2rem">🧺</span>
              <span>${t("colorBasketRed")}</span>
            </button>
            <button type="button" class="sort-basket-btn" style="background:#eefdf4;border-color:#2b9d72" data-bs="cool" ${round.answered ? "disabled" : ""}>
              <span style="font-size:2rem">🧺</span>
              <span>${t("colorBasketGreen")}</span>
            </button>
          </div>
          <div class="feedback-strip ${round.answered ? "good" : ""}" id="fb-msg">${round.answered ? `🌟 ${t("greatJob")} ${colorLabel(target)}!` : ""}</div>
          <button type="button" class="pencil-btn pencil-btn-green ${round.answered ? "" : "hidden"}" id="fb-next">🔄 ${t("nextQuestion")}</button>
        </div>
      `;
    } else if (mode === "color") {
      if (fresh || !round || !round.options || !round.options[0].hex) newColor();
      const target = round.target;
      body = `
        <div class="notebook-card">
          <div class="prompt-banner">
            <span>${t("whatColorFruit")}</span>
            <div style="width:96px;height:96px">${window.GPKA.getSVG(target.icon)}</div>
            <strong>${label(target)}</strong>
          </div>
          <div class="options-row-3">
            ${round.options.map((opt) => `
              <button type="button" class="choice-btn ${round.answered && opt.key === target.colorKey ? "correct" : ""}" style="border-color:${opt.hex}" data-col="${opt.key}" ${round.answered ? "disabled" : ""}>
                <span style="width:32px;height:32px;border-radius:50%;background:${opt.hex};border:2.5px solid var(--ink);display:inline-block"></span>
                <span class="choice-sub">${window.GPKA.lang.pick(opt.en, opt.mr)}</span>
              </button>
            `).join("")}
          </div>
          <div class="feedback-strip ${round.answered ? "good" : ""}" id="fb-msg">${round.answered ? `🌟 ${t("greatJob")} ${colorLabel(target)}!` : ""}</div>
          <button type="button" class="pencil-btn pencil-btn-green ${round.answered ? "" : "hidden"}" id="fb-next">🔄 ${t("nextQuestion")}</button>
        </div>
      `;
    } else if (mode === "count") {
      if (fresh || !round || typeof round.count !== "number") newCount();
      body = `
        <div class="notebook-card">
          <div class="prompt-banner">
            <span>${t("howMany", { obj: label(round.target) })}</span>
          </div>
          <div class="garden-arena">
            ${Array.from({ length: round.count }, (_, i) => {
              const ord = countedMap.get(String(i));
              return `
                <button type="button" class="garden-obj ${ord ? "counted" : ""}" data-fc="${i}">
                  ${window.GPKA.getSVG(round.target.icon)}${ord ? `<span class="count-chip">${disp(ord)}</span>` : ""}
                </button>
              `;
            }).join("")}
          </div>
          <div class="options-row-3">
            ${round.options.map((n) => `
              <button type="button" class="choice-btn ${round.answered && n === round.count ? "correct" : ""}" data-fca="${n}" ${round.answered ? "disabled" : ""}>${disp(n)}</button>
            `).join("")}
          </div>
          <div class="feedback-strip ${round.answered ? "good" : ""}" id="fb-msg">${round.answered ? `🌟 ${t("greatJob")} ${disp(round.count)}!` : t("countObjectsPrompt")}</div>
          <button type="button" class="pencil-btn pencil-btn-green ${round.answered ? "" : "hidden"}" id="fb-next">🔄 ${t("nextQuestion")}</button>
        </div>
      `;
    }

    root.innerHTML = `
      <div class="sub-nav-row">
        <button type="button" class="small-back-btn" id="fb-home">◀ ${t("home")}</button>
        <strong class="sub-nav-title">🧺 ${t("fruitBasketTitle")}</strong>
      </div>
      <div class="activity-tabs tabs-5" role="tablist">
        <button type="button" class="activity-tab ${mode === "learn" ? "active" : ""}" data-fm="learn">🔊 ${t("tabLearn")}</button>
        <button type="button" class="activity-tab ${mode === "quiz" ? "active" : ""}" data-fm="quiz">🎯 ${t("tabMatch")}</button>
        <button type="button" class="activity-tab ${mode === "sort" ? "active" : ""}" data-fm="sort">🧺 ${t("tabSort")}</button>
        <button type="button" class="activity-tab ${mode === "color" ? "active" : ""}" data-fm="color">🎨 ${t("tabColor")}</button>
        <button type="button" class="activity-tab ${mode === "count" ? "active" : ""}" data-fm="count">🔢 ${t("tabCount")}</button>
      </div>
      ${body}
    `;

    root.querySelector("#fb-home").addEventListener("click", () => {
      window.GPKA.audio.playEffect("tap");
      window.GPKA.nav.go("home");
    });

    root.querySelectorAll("[data-fm]").forEach((btn) => {
      btn.addEventListener("click", () => {
        window.GPKA.audio.playEffect("tap");
        mode = btn.getAttribute("data-fm");
        round = null;
        render(true);
      });
    });

    const msg = root.querySelector("#fb-msg");
    const nextBtn = root.querySelector("#fb-next");
    if (nextBtn) nextBtn.addEventListener("click", () => { window.GPKA.audio.playEffect("pop"); render(true); });

    if (mode === "learn") {
      const f = list[activeIdx];
      root.querySelectorAll("[data-fi]").forEach((b) => {
        b.addEventListener("click", () => {
          activeIdx = parseInt(b.getAttribute("data-fi"), 10);
          window.GPKA.progress.markFruit(list[activeIdx].id, false);
          window.GPKA.audio.playEffect("pop");
          render(false);
        });
      });
      root.querySelector("#fb-art").addEventListener("click", (e) => {
        window.GPKA.progress.markFruit(f.id, false);
        window.GPKA.audio.speakPhrase(label(f), lang === "mr" ? "mr" : "en", e.currentTarget);
      });
      root.querySelector("#fb-say-en").addEventListener("click", (e) => window.GPKA.audio.speakPhrase(f.nameEn, "en", e.currentTarget));
      root.querySelector("#fb-say-mr").addEventListener("click", (e) => window.GPKA.audio.speakPhrase(f.nameMr, "mr", e.currentTarget));
    } else if (mode === "quiz") {
      root.querySelector("#fb-quiz-hear").addEventListener("click", (e) => window.GPKA.audio.speakPhrase(label(round.target), lang === "mr" ? "mr" : "en", e.currentTarget));
      root.querySelectorAll("[data-fq]").forEach((b) => {
        b.addEventListener("click", () => {
          if (round.answered) return;
          if (b.getAttribute("data-fq") === round.target.id) {
            round.answered = true;
            window.GPKA.audio.playEffect("correct");
            window.GPKA.confetti.burst(34);
            const newly = window.GPKA.progress.markFruit(round.target.id, true);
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
      root.querySelectorAll("[data-bs]").forEach((b) => {
        b.addEventListener("click", () => {
          if (round.answered) return;
          if (b.getAttribute("data-bs") === round.answer) {
            round.answered = true;
            window.GPKA.audio.playEffect("correct");
            window.GPKA.confetti.burst(34);
            window.GPKA.progress.markFruit(round.target.id, true);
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
    } else if (mode === "color") {
      root.querySelectorAll("[data-col]").forEach((b) => {
        b.addEventListener("click", () => {
          if (round.answered) return;
          if (b.getAttribute("data-col") === round.target.colorKey) {
            round.answered = true;
            window.GPKA.audio.playEffect("correct");
            window.GPKA.confetti.burst(34);
            window.GPKA.progress.markFruit(round.target.id, true);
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
    } else if (mode === "count") {
      root.querySelectorAll("[data-fc]").forEach((el) => {
        el.addEventListener("click", () => {
          const id = el.getAttribute("data-fc");
          if (!countedMap.has(id)) {
            const ord = countedMap.size + 1;
            countedMap.set(id, ord);
            el.classList.add("counted", "anim-bounce");
            const chip = document.createElement("span");
            chip.className = "count-chip";
            chip.textContent = disp(ord);
            el.appendChild(chip);
            window.GPKA.audio.playCountChime(ord);
          }
        });
      });
      root.querySelectorAll("[data-fca]").forEach((b) => {
        b.addEventListener("click", () => {
          if (round.answered) return;
          if (parseInt(b.getAttribute("data-fca"), 10) === round.count) {
            round.answered = true;
            window.GPKA.audio.playEffect("correct");
            window.GPKA.confetti.burst(34);
            window.GPKA.progress.markFruit(round.target.id, true);
            render(false);
          } else {
            b.classList.add("wrong", "anim-wiggle");
            msg.className = "feedback-strip hint";
            msg.textContent = `💛 ${t("hintCount")}`;
            window.GPKA.audio.playEffect("wrong");
            setTimeout(() => b.classList.remove("wrong", "anim-wiggle"), 600);
          }
        });
      });
    }
  }

  window.GPKA.fruitBasket = { updateLang: () => render(false) };
  window.GPKA.nav.register("fruit-basket", () => render(false));
})();
