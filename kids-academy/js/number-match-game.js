/* ============================================================================
   Graph Paper Kids Academy — Game 3: Number Match (EN & मराठी)
   Display a number + 3 groups of cute objects. Child picks the matching group!
   ============================================================================ */
(function () {
  "use strict";
  window.GPKA = window.GPKA || {};

  let maxNum = 6; // 6 | 10 | 20
  let round = null;

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function newRound() {
    const target = 1 + Math.floor(Math.random() * maxNum);
    const counts = new Set([target]);
    while (counts.size < 3) {
      const delta = (Math.random() < 0.5 ? -1 : 1) * (1 + Math.floor(Math.random() * 2));
      const c = Math.max(1, Math.min(maxNum, target + delta));
      counts.add(c);
    }
    const objs = shuffle(window.GPKA.COUNTING_OBJECTS || [{ id: "apple", labelEn: "Apples", labelMr: "सफरचंद" }]);
    const groups = shuffle(Array.from(counts)).map((cnt, i) => ({
      count: cnt,
      obj: objs[i % objs.length]
    }));
    round = { target, groups, answered: false };
  }

  function render(fresh) {
    const root = document.getElementById("screen-number-match");
    if (!root) return;
    if (fresh || !round) newRound();
    const t = window.GPKA.lang.t;
    const lang = window.GPKA.lang.getLang();
    const nd = window.GPKA.NUMBER_DATA[round.target - 1] || { en: String(round.target), mr: String(round.target), mrDigit: String(round.target) };
    const dispNum = lang === "mr" ? nd.mrDigit : lang === "bi" ? `${round.target} (${nd.mrDigit})` : String(round.target);
    const score = window.GPKA.progress.getState().numberMatchScore || 0;

    root.innerHTML = `
      <div class="sub-nav-row">
        <button type="button" class="small-back-btn" id="nm-home">◀ ${t("home")}</button>
        <strong class="sub-nav-title">🔢 ${t("numberMatchTitle")} (⭐ ${score})</strong>
      </div>

      <div class="stage-filter-row">
        ${[6, 10, 20].map((m) => `
          <button type="button" class="filter-pill ${maxNum === m ? "active" : ""}" data-nm-max="${m}">
            ${window.GPKA.lang.num(1)}–${window.GPKA.lang.num(m)}
          </button>
        `).join("")}
      </div>

      <div class="notebook-card">
        <div class="prompt-banner">
          <span>${t("pickGroup")}</span>
          <strong style="font-size:clamp(2.4rem,9vw,3.8rem);color:var(--lavender-dark);line-height:1.05">${dispNum}</strong>
          <span class="prompt-sub">${window.GPKA.lang.pick(nd.en, nd.mr)}</span>
          <button type="button" class="pencil-btn pencil-btn-blue" id="nm-hear">🔊 ${window.GPKA.lang.pick(nd.en, nd.mr)}</button>
        </div>

        <div style="display:flex;flex-direction:column;gap:10px">
          ${round.groups.map((g, i) => `
            <button type="button" class="group-choice-card ${round.answered && g.count === round.target ? "correct" : ""}" data-gi="${i}" ${round.answered ? "disabled" : ""}>
              ${Array.from({ length: g.count }).map(() => `<div class="group-mini-obj" style="width:${g.count > 10 ? 28 : 38}px;height:${g.count > 10 ? 28 : 38}px">${window.GPKA.getSVG(g.obj.id)}</div>`).join("")}
              ${round.answered && g.count === round.target ? `<strong style="width:100%;text-align:center;color:var(--mint-dark)">${dispNum} ${window.GPKA.lang.pick(g.obj.labelEn, g.obj.labelMr)} ✓</strong>` : ""}
            </button>
          `).join("")}
        </div>

        <div class="feedback-strip ${round.answered ? "good" : ""}" id="nm-fb">
          ${round.answered ? `🌟 ${t("greatJob")} ${dispNum}!` : t("countObjectsPrompt")}
        </div>

        <button type="button" class="pencil-btn pencil-btn-green pencil-btn-xl ${round.answered ? "" : "hidden"}" id="nm-next">
          🔄 ${t("nextQuestion")}
        </button>
      </div>
    `;

    root.querySelector("#nm-home").addEventListener("click", () => {
      window.GPKA.audio.playEffect("tap");
      window.GPKA.nav.go("home");
    });

    root.querySelectorAll("[data-nm-max]").forEach((b) => {
      b.addEventListener("click", () => {
        window.GPKA.audio.playEffect("tap");
        maxNum = parseInt(b.getAttribute("data-nm-max"), 10);
        render(true);
      });
    });

    root.querySelector("#nm-hear").addEventListener("click", (e) => {
      if (lang === "mr") window.GPKA.audio.speakNumberMr(nd, e.currentTarget);
      else window.GPKA.audio.speakNumberEn(nd, e.currentTarget);
    });

    const fb = root.querySelector("#nm-fb");
    root.querySelector("#nm-next").addEventListener("click", () => {
      window.GPKA.audio.playEffect("pop");
      render(true);
    });

    root.querySelectorAll("[data-gi]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (round.answered) return;
        const g = round.groups[parseInt(btn.getAttribute("data-gi"), 10)];
        if (g.count === round.target) {
          round.answered = true;
          window.GPKA.audio.playEffect("correct");
          window.GPKA.confetti.burst(40);
          const newly = window.GPKA.progress.addNumberMatchScore();
          if (newly.length) window.GPKA.app.notifyStickers(newly);
          render(false);
        } else {
          btn.classList.add("wrong", "anim-wiggle");
          fb.className = "feedback-strip hint";
          fb.textContent = `💛 ${t("hintCount")}`;
          window.GPKA.audio.playEffect("wrong");
          setTimeout(() => btn.classList.remove("wrong", "anim-wiggle"), 600);
        }
      });
    });
  }

  window.GPKA.numberMatch = { updateLang: () => render(false) };
  window.GPKA.nav.register("number-match", () => render(false));
})();
