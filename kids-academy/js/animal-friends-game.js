/* ============================================================================
   Graph Paper Kids Academy — Game 4: Animal Friends (EN & मराठी)
   8 Animals: Cow–गाय, Dog–कुत्रा, Cat–मांजर, Elephant–हत्ती,
              Lion–सिंह, Tiger–वाघ, Rabbit–ससा, Monkey–माकड
   Modes: Learn (+ animal sounds!) | Quiz | Guess Sound | Count
   ============================================================================ */
(function () {
  "use strict";
  window.GPKA = window.GPKA || {};

  let mode = "learn"; // "learn" | "quiz" | "sound" | "count"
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

  function animals() { return window.GPKA.ANIMALS_DATA || []; }
  function label(a) { return window.GPKA.lang.pick(a.nameEn, a.nameMr); }
  function soundLabel(a) { return window.GPKA.lang.pick(a.soundEn, a.soundMr); }

  function newPickRound() {
    const list = animals();
    const target = shuffle(list)[0];
    const distractors = shuffle(list.filter((a) => a.id !== target.id)).slice(0, 2);
    round = { target, options: shuffle([target, ...distractors]), answered: false };
  }

  function newCountRound() {
    const target = shuffle(animals())[0];
    const count = 2 + Math.floor(Math.random() * 5); // 2..6
    const opts = new Set([count]);
    while (opts.size < 3) {
      const c = Math.max(1, Math.min(8, count + (Math.random() < 0.5 ? -1 : 1) * (1 + Math.floor(Math.random() * 2))));
      opts.add(c);
    }
    countedMap.clear();
    round = { target, count, options: shuffle(Array.from(opts)), answered: false };
  }

  function render(fresh) {
    const root = document.getElementById("screen-animal-friends");
    if (!root) return;
    const t = window.GPKA.lang.t;
    const lang = window.GPKA.lang.getLang();
    const disp = (n) => (lang === "mr" ? window.GPKA.marathiUtils.toDevanagariDigits(n) : String(n));
    const list = animals();
    if (!list.length) return;

    let body = "";

    if (mode === "learn") {
      const a = list[activeIdx] || list[0];
      body = `
        <div class="hero-display-card" style="border-color:${a.color}">
          <div style="display:flex;gap:7px;flex-wrap:wrap;justify-content:center">
            ${list.map((it, i) => `
              <button type="button" class="filter-pill ${i === activeIdx ? "active" : ""}" data-ai="${i}" style="padding:4px 10px">
                ${lang === "mr" ? it.nameMr : it.nameEn}
              </button>
            `).join("")}
          </div>
          <button type="button" class="hero-art-box anim-bounce" id="an-art">${window.GPKA.getSVG(a.icon)}</button>
          <div class="bilingual-word-box">
            <span class="word-en">${a.nameEn}</span>
            <span class="word-mr">${a.nameMr}</span>
            <span class="phonics-pill">${soundLabel(a)}</span>
          </div>
          <div class="audio-btn-row">
            <button type="button" class="pencil-btn pencil-btn-green" id="an-sound">🐾 ${t("playSound")}</button>
            <button type="button" class="pencil-btn pencil-btn-blue" id="an-say-en">🔊 ${a.nameEn}</button>
            <button type="button" class="pencil-btn pencil-btn-orange" id="an-say-mr">🔊 ${a.nameMr}</button>
          </div>
        </div>
      `;
    } else if (mode === "quiz") {
      if (fresh || !round || !round.options) newPickRound();
      const target = round.target;
      body = `
        <div class="notebook-card">
          <div class="prompt-banner">
            <span>${t("pickAnimal")}: <strong style="color:${target.color}">${label(target)}</strong></span>
            <button type="button" class="pencil-btn pencil-btn-blue" id="an-quiz-hear">🔊 ${label(target)}</button>
          </div>
          <div class="options-row-3">
            ${round.options.map((opt) => `
              <button type="button" class="choice-btn ${round.answered && opt.id === target.id ? "correct" : ""}" data-aq="${opt.id}" ${round.answered ? "disabled" : ""}>
                ${window.GPKA.getSVG(opt.icon)}
                <span class="choice-sub">${label(opt)}</span>
              </button>
            `).join("")}
          </div>
          <div class="feedback-strip ${round.answered ? "good" : ""}" id="an-msg">${round.answered ? `🌟 ${t("greatJob")} ${label(target)}!` : t("tapToHear")}</div>
          <button type="button" class="pencil-btn pencil-btn-green ${round.answered ? "" : "hidden"}" id="an-next">🔄 ${t("nextQuestion")}</button>
        </div>
      `;
    } else if (mode === "sound") {
      if (fresh || !round || !round.options) newPickRound();
      const target = round.target;
      body = `
        <div class="notebook-card">
          <div class="prompt-banner">
            <span>${t("whoseSound")}</span>
            <span class="phonics-pill" style="font-size:1.1rem">${soundLabel(target)}</span>
            <button type="button" class="pencil-btn pencil-btn-green" id="an-play-clue">🔊 ${t("playSound")}</button>
          </div>
          <div class="options-row-3">
            ${round.options.map((opt) => `
              <button type="button" class="choice-btn ${round.answered && opt.id === target.id ? "correct" : ""}" data-aq="${opt.id}" ${round.answered ? "disabled" : ""}>
                ${window.GPKA.getSVG(opt.icon)}
                <span class="choice-sub">${label(opt)}</span>
              </button>
            `).join("")}
          </div>
          <div class="feedback-strip ${round.answered ? "good" : ""}" id="an-msg">${round.answered ? `🌟 ${t("greatJob")} ${label(target)} — ${soundLabel(target)}` : t("tapToHear")}</div>
          <button type="button" class="pencil-btn pencil-btn-green ${round.answered ? "" : "hidden"}" id="an-next">🔄 ${t("nextQuestion")}</button>
        </div>
      `;
    } else if (mode === "count") {
      if (fresh || !round || typeof round.count !== "number") newCountRound();
      body = `
        <div class="notebook-card">
          <div class="prompt-banner">
            <span>${t("howMany", { obj: label(round.target) })}</span>
          </div>
          <div class="garden-arena">
            ${Array.from({ length: round.count }, (_, i) => {
              const ord = countedMap.get(String(i));
              return `
                <button type="button" class="garden-obj ${ord ? "counted" : ""}" data-ac="${i}">
                  ${window.GPKA.getSVG(round.target.icon)}${ord ? `<span class="count-chip">${disp(ord)}</span>` : ""}
                </button>
              `;
            }).join("")}
          </div>
          <div class="options-row-3">
            ${round.options.map((n) => `
              <button type="button" class="choice-btn ${round.answered && n === round.count ? "correct" : ""}" data-aca="${n}" ${round.answered ? "disabled" : ""}>${disp(n)}</button>
            `).join("")}
          </div>
          <div class="feedback-strip ${round.answered ? "good" : ""}" id="an-msg">${round.answered ? `🌟 ${t("greatJob")} ${disp(round.count)}!` : t("countObjectsPrompt")}</div>
          <button type="button" class="pencil-btn pencil-btn-green ${round.answered ? "" : "hidden"}" id="an-next">🔄 ${t("nextQuestion")}</button>
        </div>
      `;
    }

    root.innerHTML = `
      <div class="sub-nav-row">
        <button type="button" class="small-back-btn" id="an-home">◀ ${t("home")}</button>
        <strong class="sub-nav-title">🐾 ${t("animalFriendsTitle")}</strong>
      </div>
      <div class="activity-tabs tabs-4" role="tablist">
        <button type="button" class="activity-tab ${mode === "learn" ? "active" : ""}" data-am="learn">🔊 ${t("tabLearn")}</button>
        <button type="button" class="activity-tab ${mode === "quiz" ? "active" : ""}" data-am="quiz">🎯 ${t("tabMatch")}</button>
        <button type="button" class="activity-tab ${mode === "sound" ? "active" : ""}" data-am="sound">🐾 ${t("tabSound")}</button>
        <button type="button" class="activity-tab ${mode === "count" ? "active" : ""}" data-am="count">🔢 ${t("tabCount")}</button>
      </div>
      ${body}
    `;

    root.querySelector("#an-home").addEventListener("click", () => {
      window.GPKA.audio.playEffect("tap");
      window.GPKA.nav.go("home");
    });
    root.querySelectorAll("[data-am]").forEach((btn) => {
      btn.addEventListener("click", () => {
        window.GPKA.audio.playEffect("tap");
        mode = btn.getAttribute("data-am");
        round = null;
        render(true);
      });
    });

    const msg = root.querySelector("#an-msg");
    const nextBtn = root.querySelector("#an-next");
    if (nextBtn) nextBtn.addEventListener("click", () => { window.GPKA.audio.playEffect("pop"); render(true); });

    if (mode === "learn") {
      const a = list[activeIdx];
      root.querySelectorAll("[data-ai]").forEach((b) => {
        b.addEventListener("click", () => {
          activeIdx = parseInt(b.getAttribute("data-ai"), 10);
          window.GPKA.progress.markAnimal(list[activeIdx].id, false);
          window.GPKA.audio.playAnimalSound(list[activeIdx].id);
          render(false);
        });
      });
      root.querySelector("#an-art").addEventListener("click", () => {
        window.GPKA.progress.markAnimal(a.id, false);
        window.GPKA.audio.playAnimalSound(a.id);
      });
      root.querySelector("#an-sound").addEventListener("click", () => {
        window.GPKA.progress.markAnimal(a.id, false);
        window.GPKA.audio.playAnimalSound(a.id);
      });
      root.querySelector("#an-say-en").addEventListener("click", (e) => window.GPKA.audio.speakPhrase(a.nameEn, "en", e.currentTarget));
      root.querySelector("#an-say-mr").addEventListener("click", (e) => window.GPKA.audio.speakPhrase(a.nameMr, "mr", e.currentTarget));
    } else if (mode === "quiz" || mode === "sound") {
      const hear = root.querySelector("#an-quiz-hear");
      if (hear) hear.addEventListener("click", (e) => window.GPKA.audio.speakPhrase(label(round.target), lang === "mr" ? "mr" : "en", e.currentTarget));
      const clue = root.querySelector("#an-play-clue");
      if (clue) clue.addEventListener("click", () => window.GPKA.audio.playAnimalSound(round.target.id));

      root.querySelectorAll("[data-aq]").forEach((b) => {
        b.addEventListener("click", () => {
          if (round.answered) return;
          if (b.getAttribute("data-aq") === round.target.id) {
            round.answered = true;
            window.GPKA.audio.playEffect("correct");
            window.GPKA.confetti.burst(34);
            const newly = window.GPKA.progress.markAnimal(round.target.id, true);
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
    } else if (mode === "count") {
      root.querySelectorAll("[data-ac]").forEach((el) => {
        el.addEventListener("click", () => {
          const id = el.getAttribute("data-ac");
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
      root.querySelectorAll("[data-aca]").forEach((b) => {
        b.addEventListener("click", () => {
          if (round.answered) return;
          if (parseInt(b.getAttribute("data-aca"), 10) === round.count) {
            round.answered = true;
            window.GPKA.audio.playEffect("correct");
            window.GPKA.confetti.burst(34);
            window.GPKA.progress.markAnimal(round.target.id, true);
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

  window.GPKA.animalFriends = { updateLang: () => render(false) };
  window.GPKA.nav.register("animal-friends", () => render(false));
})();
