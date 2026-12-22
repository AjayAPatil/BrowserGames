/* ============================================================================
   Graph Paper Kids Academy — Counting Garden (1–20)
   Bilingual prompts, 8 cute hand-drawn object types, interactive tap-to-count,
   3 big choices, gentle hints, star rewards & accuracy tracking.
   ============================================================================ */
(function () {
  "use strict";
  window.GPKA = window.GPKA || {};

  let rangeMode = "1-5"; // "1-5" | "6-10" | "11-15" | "16-20" | "1-20"
  let currentRound = null;
  let countedCount = 0;
  let countedOrderMap = new Map();

  function rangeBounds() {
    switch (rangeMode) {
      case "1-5": return [1, 5];
      case "6-10": return [6, 10];
      case "11-15": return [11, 15];
      case "16-20": return [16, 20];
      default: return [1, 20];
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

  function newRound() {
    const [lo, hi] = rangeBounds();
    const count = lo + Math.floor(Math.random() * (hi - lo + 1));
    const objs = window.GPKA.COUNTING_OBJECTS;
    const obj = objs[Math.floor(Math.random() * objs.length)];

    // Build 2 close, friendly distractors
    const opts = new Set([count]);
    while (opts.size < 3) {
      const delta = (Math.random() < 0.5 ? -1 : 1) * (1 + Math.floor(Math.random() * 2));
      const cand = count + delta;
      if (cand >= 1 && cand <= 20) opts.add(cand);
    }

    currentRound = { count, obj, options: shuffle(Array.from(opts)), answered: false };
    countedCount = 0;
    countedOrderMap.clear();
  }

  function render() {
    const root = document.getElementById("screen-counting");
    if (!root) return;
    if (!currentRound) newRound();

    const t = window.GPKA.lang.t;
    const lang = window.GPKA.lang.getLang();
    const disp = (n) => (lang === "mr" ? window.GPKA.marathiUtils.toDevanagariDigits(n) : String(n));
    const { count, obj, options } = currentRound;
    const objName = lang === "mr" ? obj.labelMr : lang === "bi" ? `${obj.labelEn} / ${obj.labelMr}` : obj.labelEn.toLowerCase();
    const otherName = lang === "mr" ? obj.labelEn : lang === "bi" ? "" : obj.labelMr;
    const acc = window.GPKA.progress.getCountingAccuracy();

    const itemsHtml = Array.from({ length: count }, (_, i) => {
      const order = countedOrderMap.get(String(i));
      return `
      <button type="button" class="garden-obj${order ? " counted" : ""}" data-obj="${i}" aria-label="${obj.labelEn} ${i + 1}">
        ${window.GPKA.getSVG(obj.id)}${order ? `<span class="count-chip">${disp(order)}</span>` : ""}
      </button>
    `;
    }).join("");

    root.innerHTML = `
      <div class="sub-nav-row">
        <button type="button" class="small-back-btn" id="cg-home-back">◀ ${t("home")}</button>
        <strong style="font-size:1.1rem">${t("countingTitle")} (${acc}% ⭐)</strong>
      </div>

      <div class="stage-filter-row" role="tablist">
        ${["1-5", "6-10", "11-15", "16-20", "1-20"].map((r) => `
          <button type="button" role="tab" aria-selected="${rangeMode === r}" class="filter-pill ${rangeMode === r ? "active" : ""}" data-range="${r}">${r}</button>
        `).join("")}
      </div>

      <div class="notebook-card">
        <div class="prompt-banner">
          <span>${t("howMany", { obj: objName })}</span>
          <span class="prompt-sub">${otherName} • <button type="button" id="cg-hear-q" style="text-decoration:underline;font-weight:900;color:inherit">🔊 ${t("tapToHear")}</button></span>
        </div>

        <div class="garden-arena ${count > 10 ? "many-items" : ""}" id="cg-arena">
          ${itemsHtml}
        </div>

        <div class="feedback-strip${currentRound.answered ? " good" : ""}" id="cg-fb">${currentRound.answered ? t("correctCount", { n: count, obj: objName }) : t("countObjectsPrompt")}</div>

        <div class="options-row-3">
          ${options.map((num) => {
            const nd = window.GPKA.NUMBER_DATA[num - 1];
            const isCorrect = currentRound.answered && num === count;
            return `
              <button type="button" class="choice-btn${isCorrect ? " correct" : ""}" data-ans="${num}" ${currentRound.answered ? "disabled" : ""}>
                <span>${disp(num)}</span>
                <span class="choice-sub">${lang === "mr" ? nd.mr : nd.en + " • " + nd.mr}</span>
              </button>
            `;
          }).join("")}
        </div>

        <button type="button" class="pencil-btn pencil-btn-green pencil-btn-xl${currentRound.answered ? "" : " hidden"}" id="cg-next">
          ${t("nextQuestion")} ➜
        </button>
      </div>
    `;

    root.querySelector("#cg-home-back").addEventListener("click", () => {
      window.GPKA.audio.playEffect("tap");
      window.GPKA.nav.go("home");
    });

    root.querySelectorAll("[data-range]").forEach((btn) => {
      btn.addEventListener("click", () => {
        window.GPKA.audio.playEffect("tap");
        rangeMode = btn.getAttribute("data-range");
        newRound();
        render();
      });
    });

    root.querySelector("#cg-hear-q").addEventListener("click", (e) => {
      const q = t("howMany", { obj: objName });
      window.GPKA.audio.speakPhrase(q, lang, e.currentTarget);
    });

    const fb = root.querySelector("#cg-fb");
    const nextBtn = root.querySelector("#cg-next");

    root.querySelectorAll(".garden-obj").forEach((el) => {
      el.addEventListener("click", () => {
        const id = el.getAttribute("data-obj");
        if (!countedOrderMap.has(id)) {
          countedCount++;
          countedOrderMap.set(id, countedCount);
          el.classList.add("counted", "anim-bounce");
          const chip = document.createElement("span");
          chip.className = "count-chip";
          chip.textContent = String(countedCount);
          el.appendChild(chip);
          window.GPKA.audio.playCountChime(countedCount);
          const nd = window.GPKA.NUMBER_DATA[countedCount - 1];
          if (nd && !currentRound.answered) {
            fb.className = "feedback-strip";
            fb.textContent = `${countedCount} — ${lang === "mr" ? nd.mr : nd.en}`;
          }
        } else {
          window.GPKA.audio.playEffect("pop");
        }
      });
    });

    root.querySelectorAll("[data-ans]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (currentRound.answered) return;
        const val = parseInt(btn.getAttribute("data-ans"), 10);
        if (val === count) {
          currentRound.answered = true;
          btn.classList.add("correct", "anim-bounce");
          fb.className = "feedback-strip good anim-bounce";
          fb.textContent = t("correctCount", { n: count, obj: objName });
          window.GPKA.audio.playEffect("correct");
          window.GPKA.confetti.burst(42);
          const newly = window.GPKA.progress.recordCountingAttempt(true);
          if (newly.length) window.GPKA.app.notifyStickers(newly);
          root.querySelectorAll("[data-ans]").forEach((b) => (b.disabled = true));
          nextBtn.classList.remove("hidden");
        } else {
          btn.classList.add("wrong", "anim-wiggle");
          fb.className = "feedback-strip hint";
          fb.textContent = `💛 ${t("hintCount")}`;
          window.GPKA.audio.playEffect("wrong");
          window.GPKA.progress.recordCountingAttempt(false);
          setTimeout(() => btn.classList.remove("wrong", "anim-wiggle"), 700);
        }
      });
    });

    nextBtn.addEventListener("click", () => {
      window.GPKA.audio.playEffect("pop");
      newRound();
      render();
    });
  }

  window.GPKA.nav.register("counting", () => {
    render();
  });
})();
