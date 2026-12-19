/* ============================================================================
   Graph Paper Kids Academy — Number Explorer (1–20)
   Activities:
     1. Learn & Listen (EN + MR names, interactive tap-to-count objects)
     2. Trace the number
     3. Identify the correct number (3 choices)
     4. Arrange numbers in ascending order
     5. Find the missing number in a sequence
   ============================================================================ */
(function () {
  "use strict";
  window.GPKA = window.GPKA || {};

  let view = "grid"; // "grid" | "detail" | "order" | "missing"
  let stageFilter = 0; // 0=All, 1..4
  let activeIndex = 0;
  let activeTab = "learn"; // "learn" | "trace" | "quiz"

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function renderGrid(root) {
    const t = window.GPKA.lang.t;
    const data = window.GPKA.NUMBER_DATA;
    const filtered = stageFilter === 0 ? data : data.filter((d) => d.stage === stageFilter);

    root.innerHTML = `
      <div class="sub-nav-row">
        <button type="button" class="small-back-btn" id="num-home-back">◀ ${t("home")}</button>
        <strong style="font-size:1.15rem">${t("numbersTitle")} (${window.GPKA.progress.getMasteredNumbersCount()}/20 ⭐)</strong>
      </div>

      <div class="audio-btn-row">
        <button type="button" class="pencil-btn pencil-btn-purple" id="num-open-order">
          🔢 ${t("tabOrder")} (1→20)
        </button>
        <button type="button" class="pencil-btn pencil-btn-orange" id="num-open-missing">
          ❓ ${t("tabMissing")}
        </button>
      </div>

      <div class="stage-filter-row">
        <button type="button" class="filter-pill ${stageFilter === 0 ? "active" : ""}" data-stage="0">${t("all")} (1–20)</button>
        <button type="button" class="filter-pill ${stageFilter === 1 ? "active" : ""}" data-stage="1">1–5</button>
        <button type="button" class="filter-pill ${stageFilter === 2 ? "active" : ""}" data-stage="2">6–10</button>
        <button type="button" class="filter-pill ${stageFilter === 3 ? "active" : ""}" data-stage="3">11–15</button>
        <button type="button" class="filter-pill ${stageFilter === 4 ? "active" : ""}" data-stage="4">16–20</button>
      </div>

      <div class="letter-grid">
        ${filtered.map((item) => {
          const idx = data.indexOf(item);
          const mastered = window.GPKA.progress.isNumberMastered(item.value);
          return `
            <button type="button" class="tile-btn ${mastered ? "mastered" : ""}" data-idx="${idx}"
              style="border-color:${mastered ? "var(--mint-dark)" : item.color}">
              ${mastered ? '<span class="tile-star">⭐</span>' : ""}
              <span class="tile-big" style="color:${item.color}">${item.value}</span>
              <span class="tile-small">${window.GPKA.lang.getLang() === "mr" ? item.mr : item.en}</span>
            </button>
          `;
        }).join("")}
      </div>
    `;

    root.querySelector("#num-home-back").addEventListener("click", () => {
      window.GPKA.audio.playEffect("tap");
      window.GPKA.nav.go("home");
    });
    root.querySelector("#num-open-order").addEventListener("click", () => {
      window.GPKA.audio.playEffect("pop");
      view = "order";
      renderOrderGame(root);
    });
    root.querySelector("#num-open-missing").addEventListener("click", () => {
      window.GPKA.audio.playEffect("pop");
      view = "missing";
      renderMissingGame(root);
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

  function renderDetail(root) {
    const t = window.GPKA.lang.t;
    const data = window.GPKA.NUMBER_DATA;
    const item = data[activeIndex];
    const rec = window.GPKA.progress.getState().numbers[String(item.value)] || {};
    let tabBody = "";

    if (activeTab === "learn") {
      const itemsHtml = Array.from({ length: item.value }, (_, i) => `
        <button type="button" class="garden-obj" data-obj="${i + 1}" aria-label="${i + 1}">
          ${window.GPKA.getSVG(item.icon)}
        </button>
      `).join("");

      tabBody = `
        <div class="hero-display-card" style="border-color:${item.color}">
          <div class="big-glyph-pair">
            <span class="glyph-number" style="color:${item.color}">${item.value}</span>
            <span class="glyph-lower" style="color:var(--ink-soft);font-size:2.9rem">${item.mrDigit}</span>
          </div>
          <div class="bilingual-word-box">
            <span class="word-en">${item.en}</span>
            <span class="word-mr">${item.mr}</span>
          </div>
          <div class="garden-arena ${item.value > 10 ? "many-items" : ""}" style="width:100%" id="num-tap-arena">
            ${itemsHtml}
          </div>
          <div class="audio-btn-row">
            <button type="button" class="pencil-btn pencil-btn-blue" id="num-say-en">🔊 ${t("listenNumber")} (${item.en})</button>
            <button type="button" class="pencil-btn pencil-btn-orange" id="num-say-mr">🔊 ${t("listenMarathiNum")} (${item.mr})</button>
          </div>
          <button type="button" class="pencil-btn pencil-btn-green pencil-btn-xl" id="num-go-trace">
            ✏️ ${t("tabTrace")} ${item.value} ➜
          </button>
        </div>
      `;
    } else if (activeTab === "trace") {
      tabBody = `
        <div class="notebook-card" style="align-items:center">
          <div id="num-tracer-mount" class="tracing-host"></div>
          <button type="button" class="pencil-btn pencil-btn-purple pencil-btn-xl" id="num-go-quiz" style="flex:0 0 auto">
            🎯 ${t("tabMatch")} ➜
          </button>
        </div>
      `;
    } else if (activeTab === "quiz") {
      const distractors = shuffle(data.filter((d) => d.value !== item.value)).slice(0, 2);
      const opts = shuffle([item, ...distractors]);
      tabBody = `
        <div class="notebook-card">
          <div class="prompt-banner">
            <span>${t("pickNumber")}: <strong style="color:${item.color}">${item.en} / ${item.mr}</strong></span>
            <button type="button" class="pencil-btn pencil-btn-blue" id="num-quiz-hear" style="min-height:44px;padding:6px 18px;font-size:0.95rem">
              🔊 ${item.en} – ${item.mr}
            </button>
          </div>
          <div class="options-row-3">
            ${opts.map((opt) => `
              <button type="button" class="choice-btn" data-val="${opt.value}">
                <span style="color:${opt.color}">${opt.value}</span>
                <span class="choice-sub">${opt.mrDigit}</span>
              </button>
            `).join("")}
          </div>
          <div class="feedback-strip" id="num-quiz-fb">${t("tapToHear")}</div>
        </div>
      `;
    }

    root.innerHTML = `
      <div class="sub-nav-row">
        <button type="button" class="small-back-btn" id="num-grid-back">◀ 1–20</button>
        <strong style="font-size:1.15rem">${item.value} • ${item.en} (${item.mr})</strong>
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
        activeTab = btn.getAttribute("data-tab");
        renderDetail(root);
      });
    });

    if (activeTab === "learn") {
      let c = 0;
      const seen = new Set();
      root.querySelectorAll(".garden-obj").forEach((el) => {
        el.addEventListener("click", () => {
          const id = el.getAttribute("data-obj");
          if (!seen.has(id)) {
            seen.add(id);
            c++;
            el.classList.add("counted", "anim-bounce");
            const chip = document.createElement("span");
            chip.className = "count-chip";
            chip.textContent = String(c);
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
      window.GPKA.tracing.createTracer(root.querySelector("#num-tracer-mount"), {
        glyph: String(item.value),
        showArrows: item.value <= 9,
        color: item.color,
        onComplete: () => {
          const res = window.GPKA.progress.markNumber(item.value, "traced");
          if (res.earnedStar) window.GPKA.app.showToast(`⭐ +1 Star! ${item.value} Mastered!`);
          if (res.newly.length) window.GPKA.app.notifyStickers(res.newly);
        }
      });
      root.querySelector("#num-go-quiz").addEventListener("click", () => {
        window.GPKA.audio.playEffect("pop");
        activeTab = "quiz";
        renderDetail(root);
      });
    } else if (activeTab === "quiz") {
      const fb = root.querySelector("#num-quiz-fb");
      root.querySelector("#num-quiz-hear").addEventListener("click", (e) => window.GPKA.audio.speakNumberEn(item, e.currentTarget));
      root.querySelectorAll("[data-val]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const val = parseInt(btn.getAttribute("data-val"), 10);
          if (val === item.value) {
            btn.classList.add("correct", "anim-bounce");
            const hasNext = activeIndex < data.length - 1;
            const nextLabel = hasNext ? `${data[activeIndex + 1].value} ➜` : "1–20 ➜";
            fb.className = "feedback-strip good clickable anim-bounce";
            fb.setAttribute("role", "button");
            fb.setAttribute("tabindex", "0");
            fb.setAttribute("aria-label", hasNext ? `Next number ${data[activeIndex + 1].value}` : "Back to 1 to 20");
            fb.textContent = `🌟 ${t("greatJob")} ${item.value} – ${item.en} (${item.mr})!  •  ${nextLabel}`;
            const goNextNumber = () => {
              window.GPKA.audio.playEffect("pop");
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
            fb.addEventListener("click", goNextNumber, { once: true });
            fb.addEventListener("keydown", (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                goNextNumber();
              }
            }, { once: true });
            window.GPKA.audio.playEffect("correct");
            window.GPKA.confetti.burst(34);
            const res = window.GPKA.progress.markNumber(item.value, "quizzed");
            if (res.earnedStar) window.GPKA.app.showToast(`⭐ +1 Star! ${item.value} Mastered!`);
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

  function renderOrderGame(root) {
    const t = window.GPKA.lang.t;
    const maxStart = 17;
    const start = Math.floor(Math.random() * maxStart) + 1; // 1..17
    const targetSeq = [start, start + 1, start + 2, start + 3];
    const choices = shuffle(targetSeq);
    let nextIdx = 0;

    root.innerHTML = `
      <div class="sub-nav-row">
        <button type="button" class="small-back-btn" id="ord-back">◀ 1–20</button>
        <strong>${t("tabOrder")}</strong>
      </div>
      <div class="notebook-card">
        <div class="prompt-banner">${t("arrangeOrder")}</div>
        <div class="sequence-row" id="ord-slots">
          ${targetSeq.map((_, i) => `<div class="seq-slot empty" data-slot="${i}">?</div>`).join("")}
        </div>
        <div class="options-row-3" style="grid-template-columns:repeat(4,1fr)">
          ${choices.map((num) => `
            <button type="button" class="choice-btn" style="min-height:76px;font-size:1.9rem" data-pick="${num}">${num}</button>
          `).join("")}
        </div>
        <div class="feedback-strip" id="ord-fb"></div>
        <button type="button" class="pencil-btn pencil-btn-green hidden" id="ord-next">🔄 ${t("nextQuestion")}</button>
      </div>
    `;

    root.querySelector("#ord-back").addEventListener("click", () => {
      window.GPKA.audio.playEffect("tap");
      view = "grid";
      renderGrid(root);
    });
    const fb = root.querySelector("#ord-fb");
    const nextBtn = root.querySelector("#ord-next");
    nextBtn.addEventListener("click", () => {
      window.GPKA.audio.playEffect("pop");
      renderOrderGame(root);
    });

    root.querySelectorAll("[data-pick]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const val = parseInt(btn.getAttribute("data-pick"), 10);
        if (val === targetSeq[nextIdx]) {
          const slot = root.querySelector(`[data-slot="${nextIdx}"]`);
          slot.textContent = String(val);
          slot.classList.remove("empty");
          slot.classList.add("filled", "anim-bounce");
          btn.disabled = true;
          btn.style.opacity = "0.35";
          window.GPKA.audio.playCountChime(nextIdx + 1);
          nextIdx++;
          if (nextIdx === targetSeq.length) {
            fb.className = "feedback-strip good";
            fb.textContent = `🌟 ${t("greatJob")} ${targetSeq.join(" → ")}!`;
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

  function renderMissingGame(root) {
    const t = window.GPKA.lang.t;
    const start = Math.floor(Math.random() * 17) + 1; // 1..17
    const seq = [start, start + 1, start + 2, start + 3];
    const missPos = Math.floor(Math.random() * seq.length);
    const answer = seq[missPos];
    const pool = window.GPKA.NUMBER_DATA.map((d) => d.value).filter((v) => v !== answer);
    const options = shuffle([answer, ...shuffle(pool).slice(0, 2)]);

    root.innerHTML = `
      <div class="sub-nav-row">
        <button type="button" class="small-back-btn" id="mis-back">◀ 1–20</button>
        <strong>${t("tabMissing")}</strong>
      </div>
      <div class="notebook-card">
        <div class="prompt-banner">${t("findMissing")}</div>
        <div class="sequence-row">
          ${seq.map((n, i) => `
            <div class="seq-slot ${i === missPos ? "empty" : ""}" id="mis-slot-${i}">
              ${i === missPos ? "?" : n}
            </div>
          `).join("")}
        </div>
        <div class="options-row-3">
          ${options.map((n) => `
            <button type="button" class="choice-btn" data-ans="${n}">${n}</button>
          `).join("")}
        </div>
        <div class="feedback-strip" id="mis-fb"></div>
        <button type="button" class="pencil-btn pencil-btn-green hidden" id="mis-next">🔄 ${t("nextQuestion")}</button>
      </div>
    `;

    root.querySelector("#mis-back").addEventListener("click", () => {
      window.GPKA.audio.playEffect("tap");
      view = "grid";
      renderGrid(root);
    });
    const fb = root.querySelector("#mis-fb");
    const nextBtn = root.querySelector("#mis-next");
    nextBtn.addEventListener("click", () => {
      window.GPKA.audio.playEffect("pop");
      renderMissingGame(root);
    });

    root.querySelectorAll("[data-ans]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const val = parseInt(btn.getAttribute("data-ans"), 10);
        if (val === answer) {
          btn.classList.add("correct", "anim-bounce");
          const slot = root.querySelector("#mis-slot-" + missPos);
          slot.textContent = String(answer);
          slot.classList.remove("empty");
          slot.classList.add("filled", "anim-bounce");
          fb.className = "feedback-strip good";
          fb.textContent = `🌟 ${t("greatJob")} ${seq.join(", ")}!`;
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

  function render(params) {
    const root = document.getElementById("screen-numbers");
    if (!root) return;
    if (params && params.stage !== undefined) {
      stageFilter = params.stage;
      view = "grid";
    }
    if (view === "detail") renderDetail(root);
    else if (view === "order") renderOrderGame(root);
    else if (view === "missing") renderMissingGame(root);
    else renderGrid(root);
  }

  window.GPKA.nav.register("numbers", render);
})();
