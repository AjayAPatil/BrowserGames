/* ============================================================================
   Graph Paper Kids Academy — Game 2: Alphabet Balloons
   Supports: English A–Z | Marathi स्वर | Marathi व्यंजन
   Colorful floating balloons, happy pop animation, gentle hint on wrong tap.
   ============================================================================ */
(function () {
  "use strict";
  window.GPKA = window.GPKA || {};

  let deck = "en"; // "en" | "swar" | "vyanjan"
  let round = null; // { target, balloons: [{char, color, popped, label}], solved }
  const COLORS = ["#ff6f59", "#4cc9f0", "#52d1a0", "#9b7ede", "#ff9f43", "#ff85a1"];

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function getPool() {
    if (deck === "swar") return (window.GPKA.MARATHI_VOWELS || []).map((x) => ({ ch: x.letter, say: x.letter + ", " + x.wordMr, lang: "mr", sub: x.wordMr }));
    if (deck === "vyanjan") return (window.GPKA.MARATHI_CONSONANTS || []).map((x) => ({ ch: x.letter, say: x.letter + ", " + x.wordMr, lang: "mr", sub: x.wordMr }));
    return (window.GPKA.ALPHABET_DATA || []).map((x) => ({ ch: x.letter, say: `${x.letter} for ${x.word}`, lang: "en", sub: x.word }));
  }

  function newRound() {
    const pool = getPool();
    const target = shuffle(pool)[0];
    const distractors = shuffle(pool.filter((p) => p.ch !== target.ch)).slice(0, 5);
    const balloons = shuffle([target, ...distractors]).map((item, idx) => ({
      ...item,
      color: COLORS[idx % COLORS.length],
      popped: false
    }));
    round = { target, balloons, solved: false };
  }

  function render(fresh) {
    const root = document.getElementById("screen-balloons");
    if (!root) return;
    if (fresh || !round) newRound();
    const t = window.GPKA.lang.t;
    const score = window.GPKA.progress.getState().balloonScore || 0;

    root.innerHTML = `
      <div class="sub-nav-row">
        <button type="button" class="small-back-btn" id="bal-home">◀ ${t("home")}</button>
        <strong class="sub-nav-title">🎈 ${t("balloonsTitle")} (⭐ ${score})</strong>
      </div>

      <div class="activity-tabs" role="tablist">
        <button type="button" class="activity-tab ${deck === "en" ? "active" : ""}" data-dk="en">English A–Z</button>
        <button type="button" class="activity-tab ${deck === "swar" ? "active" : ""}" data-dk="swar">मराठी स्वर</button>
        <button type="button" class="activity-tab ${deck === "vyanjan" ? "active" : ""}" data-dk="vyanjan">मराठी व्यंजन</button>
      </div>

      <div class="notebook-card">
        <div class="prompt-banner">
          <span>${t("popBalloonPrompt")}: <strong style="font-size:1.85rem;color:var(--coral)">${round.target.ch}</strong></span>
          <span class="prompt-sub">${round.target.sub}</span>
          <button type="button" class="pencil-btn pencil-btn-blue" id="bal-hear">🔊 ${t("hearBalloon")}</button>
        </div>

        <div class="balloon-arena">
          ${round.balloons.map((b, i) => `
            <button type="button" class="balloon-btn ${b.popped ? "popped" : ""}" data-bi="${i}"
              style="background:${b.color};animation-delay:${(i * 0.28).toFixed(2)}s" ${b.popped ? "disabled" : ""}>
              <span>${b.ch}</span>
            </button>
          `).join("")}
        </div>

        <div class="feedback-strip ${round.solved ? "good" : ""}" id="bal-fb">
          ${round.solved ? `🎉 ${t("greatJob")} ${round.target.ch} – ${round.target.sub}!` : t("tapToHear")}
        </div>

        <button type="button" class="pencil-btn pencil-btn-green pencil-btn-xl ${round.solved ? "" : "hidden"}" id="bal-next">
          🎈 ${t("nextQuestion")}
        </button>
      </div>
    `;

    root.querySelector("#bal-home").addEventListener("click", () => {
      window.GPKA.audio.playEffect("tap");
      window.GPKA.nav.go("home");
    });

    root.querySelectorAll("[data-dk]").forEach((btn) => {
      btn.addEventListener("click", () => {
        window.GPKA.audio.playEffect("tap");
        deck = btn.getAttribute("data-dk");
        render(true);
      });
    });

    root.querySelector("#bal-hear").addEventListener("click", (e) => {
      window.GPKA.audio.speakPhrase(round.target.say, round.target.lang, e.currentTarget);
    });

    const fb = root.querySelector("#bal-fb");
    const nextBtn = root.querySelector("#bal-next");
    nextBtn.addEventListener("click", () => {
      window.GPKA.audio.playEffect("pop");
      render(true);
    });

    root.querySelectorAll("[data-bi]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (round.solved) return;
        const idx = parseInt(btn.getAttribute("data-bi"), 10);
        const b = round.balloons[idx];
        if (!b || b.popped) return;
        if (b.ch === round.target.ch) {
          b.popped = true;
          round.solved = true;
          window.GPKA.audio.playEffect("correct");
          window.GPKA.confetti.burst(42);
          const newly = window.GPKA.progress.addBalloonScore();
          if (newly.length) window.GPKA.app.notifyStickers(newly);
          render(false);
        } else {
          btn.classList.add("wrong");
          fb.className = "feedback-strip hint";
          fb.textContent = `💛 ${b.ch} — ${t("tryAgain")}`;
          window.GPKA.audio.playEffect("wrong");
          setTimeout(() => btn.classList.remove("wrong"), 480);
        }
      });
    });
  }

  window.GPKA.balloons = { updateLang: () => render(false) };
  window.GPKA.nav.register("balloons", () => render(false));
})();
