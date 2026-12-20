/* ============================================================================
   Graph Paper Kids Academy — Play & Learn Progressive Stages (1–5)
   Mastery-gated stages + Revision Quiz before unlocking the next stage!
   ============================================================================ */
(function () {
  "use strict";
  window.GPKA = window.GPKA || {};

  let activeRevision = null; // { stage, questions, idx }
  let revisionTimer = null;

  function cancelPending() {
    if (revisionTimer !== null) {
      clearTimeout(revisionTimer);
      revisionTimer = null;
    }
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function buildRevisionQuestions(stage) {
    const qs = [];
    // Question 1: Letter recognition from this stage
    const lPick = shuffle(stage.letters)[0];
    const lItem = window.GPKA.ALPHABET_DATA.find((d) => d.letter === lPick);
    const lPool = window.GPKA.ALPHABET_DATA.filter((d) => d.letter !== lPick);
    qs.push({
      type: "letter",
      target: lItem,
      options: shuffle([lItem, ...shuffle(lPool).slice(0, 2)])
    });

    // Question 2: Number recognition from this stage
    const nPick = shuffle(stage.numbers)[0];
    const nItem = window.GPKA.NUMBER_DATA.find((d) => d.value === nPick);
    const nPool = window.GPKA.NUMBER_DATA.filter((d) => d.value !== nPick);
    qs.push({
      type: "number",
      target: nItem,
      options: shuffle([nItem, ...shuffle(nPool).slice(0, 2)])
    });

    // Question 3: Counting mini-challenge from this stage (capped at 10 for quick fun revision)
    const countPool = stage.numbers.filter((n) => n <= 12);
    const cNum = shuffle(countPool.length ? countPool : [3, 5])[0];
    const obj = shuffle(window.GPKA.COUNTING_OBJECTS)[0];
    const opts = new Set([cNum]);
    while (opts.size < 3) {
      const cand = cNum + (Math.random() < 0.5 ? -1 : 1) * (1 + Math.floor(Math.random() * 2));
      if (cand >= 1 && cand <= 20) opts.add(cand);
    }
    qs.push({
      type: "count",
      count: cNum,
      obj,
      options: shuffle(Array.from(opts))
    });

    return qs;
  }

  function renderMap(root) {
    cancelPending();
    const t = window.GPKA.lang.t;
    root.innerHTML = `
      <div class="sub-nav-row">
        <button type="button" class="small-back-btn" id="st-home-back">◀ ${t("home")}</button>
        <strong style="font-size:1.1rem">${t("stagesTitle")}</strong>
      </div>
      <p class="page-subtitle" style="margin-top:-4px;flex:0 0 auto">${t("stagesSubtitle")}</p>

      <div class="stages-grid">
      ${window.GPKA.STAGES_DATA.map((stage) => {
        const unlocked = window.GPKA.progress.isStageUnlocked(stage.id);
        const prog = window.GPKA.progress.getStageProgress(stage);
        const statusText = prog.passed ? `⭐ ${t("stageComplete")}` : unlocked ? t("stageUnlocked") : `🔒 ${t("stageLocked")}`;
        return `
          <div class="stage-card ${unlocked ? "" : "locked"}">
            <div class="stage-card-head">
              <div class="stage-badge" style="background:${unlocked ? stage.color : "#9bb0c1"}">${stage.id}</div>
              <div class="stage-info">
                <h3 class="stage-title">${t(stage.titleKey)}</h3>
                <span class="stage-range">${stage.rangeLabel}</span>
              </div>
              <span class="mini-tag ${prog.passed ? "tag-green" : unlocked ? "tag-yellow" : ""}">${statusText}</span>
            </div>

            <div class="stage-metrics">
              <div class="stage-metric-pill">ABC: ${prog.lettersDone}/${prog.lettersTotal}</div>
              <div class="stage-metric-pill">123: ${prog.numbersDone}/${prog.numbersTotal}</div>
            </div>

            ${unlocked ? `
              <div class="stage-actions-row">
                <button type="button" class="pencil-btn pencil-btn-blue" data-open-abc="${stage.id}">
                  ABC
                </button>
                <button type="button" class="pencil-btn pencil-btn-yellow" data-open-num="${stage.id === 5 ? 0 : stage.id}">
                  123
                </button>
                <button type="button" class="pencil-btn ${prog.canRevise ? "pencil-btn-green" : "pencil-btn-outline"}" data-revise="${stage.id}" ${prog.canRevise ? "" : "disabled"}>
                  🏆 ${t("tabMatch")}
                </button>
              </div>
              ${!prog.canRevise ? `<span class="stage-note-text">${t("masteryNeeded", { a: stage.minLettersToRevise, n: stage.minNumbersToRevise })}</span>` : ""}
            ` : `
              <span class="stage-note-text">🔒 ${t("revisionUnlockMsg")}</span>
            `}
          </div>
        `;
      }).join("")}
      </div>
    `;

    root.querySelector("#st-home-back").addEventListener("click", () => {
      window.GPKA.audio.playEffect("tap");
      window.GPKA.nav.go("home");
    });

    root.querySelectorAll("[data-open-abc]").forEach((btn) => {
      btn.addEventListener("click", () => {
        window.GPKA.audio.playEffect("pop");
        window.GPKA.nav.go("alphabet", { stage: parseInt(btn.getAttribute("data-open-abc"), 10) });
      });
    });

    root.querySelectorAll("[data-open-num]").forEach((btn) => {
      btn.addEventListener("click", () => {
        window.GPKA.audio.playEffect("pop");
        window.GPKA.nav.go("numbers", { stage: parseInt(btn.getAttribute("data-open-num"), 10) });
      });
    });

    root.querySelectorAll("[data-revise]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const sId = parseInt(btn.getAttribute("data-revise"), 10);
        const stage = window.GPKA.STAGES_DATA.find((s) => s.id === sId);
        if (!stage) return;
        window.GPKA.audio.playEffect("pop");
        activeRevision = {
          stage,
          questions: buildRevisionQuestions(stage),
          idx: 0
        };
        renderRevision(root);
      });
    });
  }

  function renderRevision(root) {
    const t = window.GPKA.lang.t;
    const lang = window.GPKA.lang.getLang();
    const { stage, questions, idx } = activeRevision;
    const q = questions[idx];

    let promptHtml = "";
    let optionsHtml = "";
    let correctVal = "";

    if (q.type === "letter") {
      correctVal = q.target.letter;
      promptHtml = `
        <div class="prompt-banner">
          <div style="width:92px;height:86px;margin:0 auto">${window.GPKA.getSVG(q.target.icon)}</div>
          <span>${t("pickLetter")}: <strong>${q.target.word} / ${q.target.marathi}</strong></span>
        </div>
      `;
      optionsHtml = q.options.map((opt) => `
        <button type="button" class="choice-btn" data-ans="${opt.letter}">
          <span style="color:${opt.color}">${opt.letter}</span>
          <span class="choice-sub">${opt.lower}</span>
        </button>
      `).join("");
    } else if (q.type === "number") {
      correctVal = String(q.target.value);
      promptHtml = `
        <div class="prompt-banner">
          <span>${t("pickNumber")}: <strong style="color:${q.target.color}">${q.target.en} / ${q.target.mr}</strong></span>
        </div>
      `;
      optionsHtml = q.options.map((opt) => `
        <button type="button" class="choice-btn" data-ans="${opt.value}">
          <span style="color:${opt.color}">${opt.value}</span>
          <span class="choice-sub">${opt.mrDigit}</span>
        </button>
      `).join("");
    } else {
      correctVal = String(q.count);
      const objName = lang === "mr" ? q.obj.labelMr : q.obj.labelEn.toLowerCase();
      if (!q.countedOrderMap) q.countedOrderMap = new Map();
      promptHtml = `
        <div class="prompt-banner"><span>${t("howMany", { obj: objName })}</span></div>
        <div class="garden-arena ${q.count > 8 ? "many-items" : ""}">
          ${Array.from({ length: q.count }, (_, i) => {
            const order = q.countedOrderMap.get(String(i));
            return `
              <button type="button" class="garden-obj${order ? " counted" : ""}" data-obj="${i}" aria-label="${q.obj.labelEn} ${i + 1}">
                ${window.GPKA.getSVG(q.obj.id)}${order ? `<span class="count-chip">${order}</span>` : ""}
              </button>
            `;
          }).join("")}
        </div>
      `;
      optionsHtml = q.options.map((n) => `
        <button type="button" class="choice-btn" data-ans="${n}"><span>${n}</span></button>
      `).join("");
    }

    root.innerHTML = `
      <div class="sub-nav-row">
        <button type="button" class="small-back-btn" id="rev-back">◀ ${t("back")}</button>
        <strong>${t("stage")} ${stage.id} • ${t("revisionTitle")}</strong>
        <div class="step-dots">
          ${questions.map((_, i) => `<span class="step-dot ${i < idx ? "done" : i === idx ? "active" : ""}"></span>`).join("")}
        </div>
      </div>

      <div class="notebook-card">
        ${promptHtml}
        <div class="options-row-3">${optionsHtml}</div>
        <div class="feedback-strip" id="rev-fb"></div>
      </div>
    `;

    root.querySelector("#rev-back").addEventListener("click", () => {
      cancelPending();
      window.GPKA.audio.playEffect("tap");
      activeRevision = null;
      renderMap(root);
    });

    const fb = root.querySelector("#rev-fb");
    if (q.type === "count") {
      if (!q.countedOrderMap) q.countedOrderMap = new Map();
      let countOrder = q.countedOrderMap.size;
      root.querySelectorAll(".garden-obj").forEach((el) => {
        el.addEventListener("click", () => {
          const id = el.getAttribute("data-obj");
          if (!q.countedOrderMap.has(id)) {
            countOrder++;
            q.countedOrderMap.set(id, countOrder);
            el.classList.add("counted", "anim-bounce");
            const chip = document.createElement("span");
            chip.className = "count-chip";
            chip.textContent = String(countOrder);
            el.appendChild(chip);
            window.GPKA.audio.playCountChime(countOrder);
            const nd = window.GPKA.NUMBER_DATA[countOrder - 1];
            if (nd) {
              fb.className = "feedback-strip";
              fb.textContent = `${countOrder} — ${lang === "mr" ? nd.mr : nd.en}`;
            }
          } else {
            window.GPKA.audio.playEffect("pop");
          }
        });
      });
    }

    root.querySelectorAll("[data-ans]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (btn.getAttribute("data-ans") === correctVal) {
          btn.classList.add("correct", "anim-bounce");
          fb.className = "feedback-strip good";
          fb.textContent = `🌟 ${t("greatJob")}`;
          window.GPKA.audio.playEffect("correct");
          window.GPKA.confetti.burst(28);
          root.querySelectorAll("[data-ans]").forEach((b) => (b.disabled = true));
          cancelPending();
          revisionTimer = setTimeout(() => {
            revisionTimer = null;
            if (!activeRevision) return;
            if (idx + 1 < questions.length) {
              activeRevision.idx++;
              renderRevision(root);
            } else {
              const res = window.GPKA.progress.passStage(stage.id);
              activeRevision = null;
              window.GPKA.audio.playEffect("win");
              window.GPKA.confetti.burst(65);
              window.GPKA.app.showCelebrate({
                art: "trophy",
                title: `${t("stage")} ${stage.id} ${t("stageComplete")}`,
                msg: stage.id < 5
                  ? t("stageUnlockedMsg", { n: stage.id + 1 })
                  : t("academyCompleteMsg"),
                actions: [
                  {
                    label: "🗺️ " + t("stagesTitle"),
                    cls: "pencil-btn-green",
                    onClick: () => renderMap(root)
                  },
                  {
                    label: t("goHome"),
                    cls: "pencil-btn-outline",
                    onClick: () => window.GPKA.nav.go("home")
                  }
                ]
              });
              if (res.newly.length) window.GPKA.app.notifyStickers(res.newly);
            }
          }, 950);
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

  window.GPKA.stages = { cancelPending };

  window.GPKA.nav.register("stages", () => {
    const root = document.getElementById("screen-stages");
    if (!root) return;
    if (activeRevision) renderRevision(root);
    else renderMap(root);
  });
})();
