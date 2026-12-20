/* ============================================================================
   Graph Paper Kids Academy — Level 1: Apple Garden (Fully Playable!)
   Step 1: Introduce A a + Apple (सफरचंद) + English & Marathi audio
   Step 2: Identify A from A, B, C
   Step 3: Finger-trace A
   Step 4: Display 5 apples & count with choices 3, 5, 4
   Reward: Star + Apple Star Sticker + celebration modal
   ============================================================================ */
(function () {
  "use strict";
  window.GPKA = window.GPKA || {};

  let step = 0; // 0..3
  let traceDone = false;
  let countedOrderMap = new Map();
  let pendingTimers = [];
  let activeTracer = null;
  let step1Answered = false;
  let step3Answered = false;

  function schedule(fn, ms) {
    const id = setTimeout(() => {
      pendingTimers = pendingTimers.filter((tid) => tid !== id);
      if (window.GPKA.nav.getCurrent() !== "apple-garden") return;
      fn();
    }, ms);
    pendingTimers.push(id);
    return id;
  }

  function destroyTracer() {
    if (activeTracer && typeof activeTracer.destroy === "function") {
      activeTracer.destroy();
    }
    activeTracer = null;
  }

  function cancelPending() {
    pendingTimers.forEach((id) => clearTimeout(id));
    pendingTimers = [];
    destroyTracer();
  }

  function getAppleData() {
    return window.GPKA.ALPHABET_DATA[0]; // Letter A / Apple
  }

  function renderDots() {
    return `
      <div class="step-dots" aria-label="Step ${step + 1} of 4">
        ${[0, 1, 2, 3].map((i) => `
          <span class="step-dot ${i < step ? "done" : i === step ? "active" : ""}"></span>
        `).join("")}
      </div>
    `;
  }

  function render() {
    const root = document.getElementById("screen-apple-garden");
    if (!root) return;
    destroyTracer();
    const t = window.GPKA.lang.t;
    const aItem = getAppleData();
    const stepLabels = [
      t("appleGardenStep1"),
      t("appleGardenStep2"),
      t("appleGardenStep3"),
      t("appleGardenStep4")
    ];

    let bodyHtml = "";

    if (step === 0) {
      bodyHtml = `
        <div class="hero-display-card">
          <div class="big-glyph-pair">
            <span class="glyph-upper">A</span>
            <span class="glyph-lower">a</span>
          </div>
          <button type="button" class="hero-art-box anim-bounce" id="ag-apple-art" title="${t("tapToHear")}" aria-label="${t("tapToHear")}">
            ${window.GPKA.getSVG("apple")}
          </button>
          <div class="bilingual-word-box">
            <span class="word-en">Apple</span>
            <span class="word-mr">सफरचंद</span>
            <span class="phonics-pill">${t("letterSays", { letter: aItem.letter, sound: aItem.sound })}</span>
          </div>
          <div class="audio-btn-row">
            <button type="button" class="pencil-btn pencil-btn-blue" id="ag-btn-letter">
              🔊 ${t("listenLetter")}
            </button>
            <button type="button" class="pencil-btn pencil-btn-yellow" id="ag-btn-en">
              🔊 English
            </button>
            <button type="button" class="pencil-btn pencil-btn-orange" id="ag-btn-mr">
              🔊 मराठी
            </button>
          </div>
          <button type="button" class="pencil-btn pencil-btn-primary pencil-btn-xl" id="ag-next-0">
            ${t("next")} ➜
          </button>
        </div>
      `;
    } else if (step === 1) {
      bodyHtml = `
        <div class="notebook-card">
          <div class="prompt-banner">
            <span>${t("pickLetter")}: <strong style="color:var(--coral);font-size:1.7rem">A</strong></span>
            <span class="prompt-sub">${t("tapToHear")}</span>
            <button type="button" class="pencil-btn pencil-btn-blue" id="ag-hear-a" style="min-height:44px;padding:6px 18px;font-size:0.95rem">
              🔊 A – Apple
            </button>
          </div>
          <div class="options-row-3">
            ${["A", "B", "C"].map((ltr) => `
              <button type="button" class="choice-btn" data-pick="${ltr}">
                <span>${ltr}</span>
                <span class="choice-sub">${ltr.toLowerCase()}</span>
              </button>
            `).join("")}
          </div>
          <div class="feedback-strip" id="ag-quiz-fb">${t("tapToHear")}</div>
        </div>
      `;
    } else if (step === 2) {
      bodyHtml = `
        <div class="notebook-card" style="align-items:center">
          <h3 style="margin:0;font-size:1.15rem;font-weight:900;flex:0 0 auto">${t("appleGardenStep3")}</h3>
          <div id="ag-tracer-mount" class="tracing-host"></div>
          <button type="button" class="pencil-btn pencil-btn-primary pencil-btn-xl ${traceDone ? "" : "hidden"}" id="ag-next-2">
            ${t("next")} ➜
          </button>
        </div>
      `;
    } else if (step === 3) {
      bodyHtml = `
        <div class="notebook-card">
          <div class="prompt-banner">
            <span>${t("howMany", { obj: t("obj_apple") })}</span>
            <span class="prompt-sub">${t("countObjectsPrompt")}</span>
          </div>
          <div class="garden-arena" id="ag-apples-arena">
            ${[1, 2, 3, 4, 5].map((n) => {
              const order = countedOrderMap.get(String(n));
              return `
              <button type="button" class="garden-obj${order ? " counted" : ""}" data-idx="${n}" aria-label="Apple ${n}">
                ${window.GPKA.getSVG("apple")}${order ? `<span class="count-chip">${order}</span>` : ""}
              </button>
            `;
            }).join("")}
          </div>
          <div class="options-row-3">
            ${[3, 5, 4].map((num) => `
              <button type="button" class="choice-btn" data-count="${num}">
                <span>${num}</span>
                <span class="choice-sub">${num === 3 ? "तीन" : num === 4 ? "चार" : "पाच"}</span>
              </button>
            `).join("")}
          </div>
          <div class="feedback-strip" id="ag-count-fb"></div>
        </div>
      `;
    }

    root.innerHTML = `
      <div class="sub-nav-row">
        <button type="button" class="small-back-btn" id="ag-back">
          ◀ ${step === 0 ? t("home") : t("back")}
        </button>
        <strong style="font-size:1rem;color:var(--coral-dark)">${stepLabels[step]}</strong>
        ${renderDots()}
      </div>
      ${bodyHtml}
    `;

    // Back handler
    root.querySelector("#ag-back").addEventListener("click", () => {
      cancelPending();
      window.GPKA.audio.playEffect("tap");
      step1Answered = false;
      step3Answered = false;
      if (step === 0) window.GPKA.nav.go("home");
      else { step--; render(); }
    });

    if (step === 0) {
      const hearLetter = (btn) => window.GPKA.audio.speakLetter(aItem, btn);
      const hearEn = (btn) => window.GPKA.audio.speakWordEn(aItem, btn);
      const hearMr = (btn) => window.GPKA.audio.speakWordMr(aItem, btn);
      root.querySelector("#ag-apple-art").addEventListener("click", (e) => hearEn(e.currentTarget));
      root.querySelector("#ag-btn-letter").addEventListener("click", (e) => hearLetter(e.currentTarget));
      root.querySelector("#ag-btn-en").addEventListener("click", (e) => hearEn(e.currentTarget));
      root.querySelector("#ag-btn-mr").addEventListener("click", (e) => hearMr(e.currentTarget));
      root.querySelector("#ag-next-0").addEventListener("click", () => {
        window.GPKA.audio.playEffect("pop");
        step = 1;
        render();
      });
    } else if (step === 1) {
      const fb = root.querySelector("#ag-quiz-fb");
      root.querySelector("#ag-hear-a").addEventListener("click", (e) => window.GPKA.audio.speakWordEn(aItem, e.currentTarget));
      root.querySelectorAll("[data-pick]").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (step1Answered) return;
          const picked = btn.getAttribute("data-pick");
          if (picked === "A") {
            step1Answered = true;
            btn.classList.add("correct", "anim-bounce");
            fb.className = "feedback-strip good";
            fb.textContent = `🌟 ${t("greatJob")} A – Apple – सफरचंद!`;
            window.GPKA.audio.playEffect("correct");
            window.GPKA.confetti.burst(24);
            root.querySelectorAll("[data-pick]").forEach((b) => (b.disabled = true));
            schedule(() => { step = 2; step1Answered = false; traceDone = false; render(); }, 1100);
          } else {
            btn.classList.add("wrong", "anim-wiggle");
            fb.className = "feedback-strip hint";
            fb.textContent = `💛 ${t("tryAgain")}`;
            window.GPKA.audio.playEffect("wrong");
            setTimeout(() => btn.classList.remove("wrong", "anim-wiggle"), 700);
          }
        });
      });
    } else if (step === 2) {
      const nextBtn = root.querySelector("#ag-next-2");
      activeTracer = window.GPKA.tracing.createTracer(root.querySelector("#ag-tracer-mount"), {
        glyph: "A",
        showArrows: true,
        color: "#ff6f59",
        onComplete: () => {
          traceDone = true;
          nextBtn.classList.remove("hidden");
          nextBtn.classList.add("anim-bounce");
        }
      });
      nextBtn.addEventListener("click", () => {
        window.GPKA.audio.playEffect("pop");
        countedOrderMap.clear();
        step3Answered = false;
        step = 3;
        render();
      });
    } else if (step === 3) {
      const fb = root.querySelector("#ag-count-fb");
      let countOrder = countedOrderMap.size;
      root.querySelectorAll(".garden-obj").forEach((obj) => {
        obj.addEventListener("click", () => {
          const id = obj.getAttribute("data-idx");
          if (!countedOrderMap.has(id)) {
            countOrder++;
            countedOrderMap.set(id, countOrder);
            obj.classList.add("counted", "anim-bounce");
            const badge = document.createElement("span");
            badge.className = "count-chip";
            badge.textContent = String(countOrder);
            obj.appendChild(badge);
            window.GPKA.audio.playCountChime(countOrder);
            const numItem = window.GPKA.NUMBER_DATA[countOrder - 1];
            if (numItem && window.GPKA.lang.getLang() === "mr") {
              fb.textContent = `${countOrder} — ${numItem.mr}`;
            } else if (numItem) {
              fb.textContent = `${countOrder} — ${numItem.en}`;
            }
          } else {
            window.GPKA.audio.playEffect("pop");
          }
        });
      });

      root.querySelectorAll("[data-count]").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (step3Answered) return;
          const val = parseInt(btn.getAttribute("data-count"), 10);
          if (val === 5) {
            step3Answered = true;
            btn.classList.add("correct", "anim-bounce");
            window.GPKA.audio.playEffect("win");
            window.GPKA.confetti.burst(60);
            window.GPKA.progress.completeAppleGarden();
            root.querySelectorAll("[data-count]").forEach((b) => (b.disabled = true));
            schedule(() => {
              window.GPKA.app.showCelebrate({
                art: "apple",
                title: t("appleGardenWinTitle"),
                msg: t("appleGardenWinMsg"),
                actions: [
                  {
                    label: "⭐ " + t("goAlphabet"),
                    cls: "pencil-btn-blue",
                    onClick: () => window.GPKA.nav.go("alphabet")
                  },
                  {
                    label: t("goHome"),
                    cls: "pencil-btn-green",
                    onClick: () => window.GPKA.nav.go("home")
                  },
                  {
                    label: t("playAgain"),
                    cls: "pencil-btn-outline",
                    onClick: () => {
                      step = 0;
                      traceDone = false;
                      step1Answered = false;
                      step3Answered = false;
                      countedOrderMap.clear();
                      render();
                    }
                  }
                ]
              });
            }, 500);
          } else {
            btn.classList.add("wrong", "anim-wiggle");
            fb.className = "feedback-strip hint";
            fb.textContent = `💛 ${t("hintCount")}`;
            window.GPKA.audio.playEffect("wrong");
            setTimeout(() => btn.classList.remove("wrong", "anim-wiggle"), 700);
          }
        });
      });
    }
  }

  function updateLang() {
    const root = document.getElementById("screen-apple-garden");
    if (!root) return;
    if (step === 2 && activeTracer) {
      const t = window.GPKA.lang.t;
      const backBtn = root.querySelector("#ag-back");
      if (backBtn) backBtn.textContent = `◀ ${t("back")}`;
      const stepLabel = root.querySelector(".sub-nav-row strong");
      if (stepLabel) stepLabel.textContent = t("appleGardenStep3");
      const heading = root.querySelector(".notebook-card h3");
      if (heading) heading.textContent = t("appleGardenStep3");
      const nextBtn = root.querySelector("#ag-next-2");
      if (nextBtn) nextBtn.textContent = `${t("next")} ➜`;
      activeTracer.updateLabels();
      return;
    }
    render();
  }

  window.GPKA.appleGarden = { cancelPending, updateLang };

  window.GPKA.nav.register("apple-garden", (params) => {
    cancelPending();
    if (params && params.reset) {
      step = 0;
      traceDone = false;
      step1Answered = false;
      step3Answered = false;
      countedOrderMap.clear();
    }
    render();
  });
})();
