/* ============================================================================
   Graph Paper Kids Academy — Apple Garden (5-Level Standalone Game!)
   Level 1: Identify Apples (Apple / सफरचंद + Red & Green colors + Letter A)
   Level 2: Collect Apples (Tap or drag requested color apples into basket)
   Level 3: Count Apples (Interactive tap-to-count + number choices)
   Level 4: Match Basket (Pick the basket matching requested number)
   Level 5: Simple Addition (Add apples into basket & pick the total)
   ============================================================================ */
(function () {
  "use strict";
  window.GPKA = window.GPKA || {};

  let level = 1; // 1..5
  let pendingTimers = [];
  let lv2State = null;
  let lv3Counted = new Map();
  let lv4State = null;
  let lv5State = null;

  function schedule(fn, ms) {
    const id = setTimeout(() => {
      pendingTimers = pendingTimers.filter((tid) => tid !== id);
      if (window.GPKA.nav.getCurrent() !== "apple-garden") return;
      fn();
    }, ms);
    pendingTimers.push(id);
  }

  function cancelPending() {
    pendingTimers.forEach((id) => clearTimeout(id));
    pendingTimers = [];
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

  function renderLevelPills() {
    const prog = window.GPKA.progress.getState().appleGardenLevels || {};
    return `
      <div class="stage-filter-row" role="tablist">
        ${[1, 2, 3, 4, 5].map((lv) => {
          const done = Boolean(prog[String(lv)]);
          return `<button type="button" role="tab" aria-selected="${level === lv}" class="filter-pill ${level === lv ? "active" : ""}" data-ag-lv="${lv}">${done ? "⭐ " : ""}${window.GPKA.lang.t("stage")} ${fmt(lv)}</button>`;
        }).join("")}
      </div>
    `;
  }

  function initLv2() {
    const color = Math.random() < 0.5 ? "red" : "green";
    const target = 2 + Math.floor(Math.random() * 3); // 2..4
    const apples = [];
    for (let i = 0; i < target + 1; i++) apples.push({ id: "t" + i, color, collected: false });
    for (let i = 0; i < 3; i++) apples.push({ id: "d" + i, color: color === "red" ? "green" : "red", collected: false });
    lv2State = { color, target, apples: shuffle(apples), collectedCount: 0, done: false };
  }

  function initLv4() {
    const target = 2 + Math.floor(Math.random() * 5); // 2..6
    const opts = new Set([target]);
    while (opts.size < 3) {
      const cand = Math.max(1, Math.min(8, target + (Math.random() < 0.5 ? -1 : 1) * (1 + Math.floor(Math.random() * 2))));
      opts.add(cand);
    }
    lv4State = { target, options: shuffle(Array.from(opts)), answered: false };
  }

  function initLv5() {
    const a = 1 + Math.floor(Math.random() * 3); // 1..3
    const b = 1 + Math.floor(Math.random() * 3); // 1..3
    const sum = a + b;
    const opts = new Set([sum]);
    while (opts.size < 3) {
      const cand = Math.max(2, Math.min(9, sum + (Math.random() < 0.5 ? -1 : 1)));
      opts.add(cand);
    }
    lv5State = { a, b, sum, added: 0, options: shuffle(Array.from(opts)), answered: false };
  }

  function render() {
    const root = document.getElementById("screen-apple-garden");
    if (!root) return;
    const t = window.GPKA.lang.t;
    const lang = window.GPKA.lang.getLang();
    const titles = [
      "",
      t("appleGardenStep1"),
      t("appleGardenStep2"),
      t("appleGardenStep3"),
      t("appleGardenStep4"),
      t("appleGardenStep5")
    ];

    let body = "";

    if (level === 1) {
      body = `
        <div class="hero-display-card" style="border-color:var(--coral-dark)">
          <div class="big-glyph-pair">
            <span class="glyph-upper">A</span>
            <span class="glyph-lower">a</span>
          </div>
          <div style="display:flex;gap:14px;justify-content:center;flex-wrap:wrap">
            <button type="button" class="hero-art-box" id="ag-red-btn" style="width:126px;height:126px;border-color:var(--coral)">
              ${window.GPKA.getSVG("apple")}
            </button>
            <button type="button" class="hero-art-box" id="ag-green-btn" style="width:126px;height:126px;border-color:var(--mint-dark)">
              ${window.GPKA.getSVG("apple_green")}
            </button>
          </div>
          <div class="bilingual-word-box">
            <span class="word-en">Apple</span>
            <span class="word-mr">सफरचंद</span>
            <span class="phonics-pill">${window.GPKA.lang.pick("Red & Green Apples", "लाल आणि हिरवे सफरचंद")}</span>
          </div>
          <div class="audio-btn-row">
            <button type="button" class="pencil-btn pencil-btn-blue" id="ag-say-en">🔊 Apple</button>
            <button type="button" class="pencil-btn pencil-btn-orange" id="ag-say-mr">🔊 सफरचंद</button>
          </div>
          <button type="button" class="pencil-btn pencil-btn-primary pencil-btn-xl" id="ag-lv1-done">
            ${t("next")} ➜ ${t("stage")} ${fmt(2)}
          </button>
        </div>
      `;
    } else if (level === 2) {
      if (!lv2State) initLv2();
      const colorWord = lv2State.color === "red" ? t("redColor") : t("greenColor");
      const iconName = (c) => (c === "red" ? "apple" : "apple_green");
      body = `
        <div class="notebook-card">
          <div class="prompt-banner">
            <span>${t("collectPrompt", { n: fmt(lv2State.target), color: colorWord })}</span>
            <span class="prompt-sub">${fmt(lv2State.collectedCount)} / ${fmt(lv2State.target)} ${t("basketLabel")}</span>
          </div>
          <div class="apple-scene">
            <div class="apple-tree-grid" id="ag-tree">
              ${lv2State.apples.map((ap) => `
                <button type="button" class="garden-obj ${ap.collected ? "collected" : ""}" data-ap="${ap.id}" data-color="${ap.color}" draggable="${!ap.collected}" aria-label="${ap.color} apple">
                  ${window.GPKA.getSVG(iconName(ap.color))}
                </button>
              `).join("")}
            </div>
            <div class="basket-drop-zone" id="ag-basket">
              <strong style="font-size:0.9rem;color:#6d431e">🧺 ${t("basketLabel")}: ${fmt(lv2State.collectedCount)} / ${fmt(lv2State.target)}</strong>
              <div class="basket-items-row">
                ${Array.from({ length: lv2State.collectedCount }).map(() => `<div class="basket-mini-apple">${window.GPKA.getSVG(iconName(lv2State.color))}</div>`).join("")}
              </div>
            </div>
          </div>
          <div class="feedback-strip ${lv2State.done ? "good" : ""}" id="ag-lv2-fb">
            ${lv2State.done ? `🌟 ${t("greatJob")}` : t("tapToHear")}
          </div>
          <div class="audio-btn-row">
            <button type="button" class="pencil-btn pencil-btn-outline" id="ag-lv2-new">🔄 ${t("retry")}</button>
            <button type="button" class="pencil-btn pencil-btn-primary ${lv2State.done ? "" : "hidden"}" id="ag-lv2-next">${t("next")} ➜</button>
          </div>
        </div>
      `;
    } else if (level === 3) {
      const disp = (n) => (lang === "mr" ? window.GPKA.marathiUtils.toDevanagariDigits(n) : String(n));
      body = `
        <div class="notebook-card">
          <div class="prompt-banner">
            <span>${t("howMany", { obj: t("obj_apple") })}</span>
            <span class="prompt-sub">${t("countObjectsPrompt")}</span>
          </div>
          <div class="garden-arena">
            ${[1, 2, 3, 4, 5].map((n) => {
              const ord = lv3Counted.get(String(n));
              return `
                <button type="button" class="garden-obj ${ord ? "counted" : ""}" data-lv3="${n}" aria-label="Apple ${n}">
                  ${window.GPKA.getSVG("apple")}${ord ? `<span class="count-chip">${disp(ord)}</span>` : ""}
                </button>
              `;
            }).join("")}
          </div>
          <div class="options-row-3">
            ${[3, 5, 4].map((num) => `
              <button type="button" class="choice-btn" data-lv3-ans="${num}">
                <span>${disp(num)}</span>
                <span class="choice-sub">${window.GPKA.NUMBER_DATA[num - 1].mr}</span>
              </button>
            `).join("")}
          </div>
          <div class="feedback-strip" id="ag-lv3-fb"></div>
        </div>
      `;
    } else if (level === 4) {
      if (!lv4State) initLv4();
      const disp = (n) => (lang === "mr" ? window.GPKA.marathiUtils.toDevanagariDigits(n) : String(n));
      body = `
        <div class="notebook-card">
          <div class="prompt-banner">
            <span>${t("pickGroup")} <strong style="color:var(--coral);font-size:1.7rem">${fmt(lv4State.target)}</strong> ${t("obj_apple")}</span>
          </div>
          <div style="display:flex;flex-direction:column;gap:10px">
            ${lv4State.options.map((cnt) => `
              <button type="button" class="group-choice-card ${lv4State.answered && cnt === lv4State.target ? "correct" : ""}" data-lv4="${cnt}" ${lv4State.answered ? "disabled" : ""}>
                <span style="font-size:1.4rem;margin-right:6px">🧺</span>
                ${Array.from({ length: cnt }).map(() => `<div class="group-mini-obj">${window.GPKA.getSVG("apple")}</div>`).join("")}
                ${lv4State.answered && cnt === lv4State.target ? `<strong style="margin-left:6px;color:var(--mint-dark)">${disp(cnt)} ✓</strong>` : ""}
              </button>
            `).join("")}
          </div>
          <div class="feedback-strip ${lv4State.answered ? "good" : ""}" id="ag-lv4-fb">${lv4State.answered ? `🌟 ${t("greatJob")}` : ""}</div>
          <button type="button" class="pencil-btn pencil-btn-primary ${lv4State.answered ? "" : "hidden"}" id="ag-lv4-next">${t("next")} ➜</button>
        </div>
      `;
    } else if (level === 5) {
      if (!lv5State) initLv5();
      const disp = (n) => (lang === "mr" ? window.GPKA.marathiUtils.toDevanagariDigits(n) : String(n));
      const ready = lv5State.added >= lv5State.b;
      body = `
        <div class="notebook-card">
          <div class="prompt-banner">
            <span>${t("addPrompt", { a: fmt(lv5State.a), b: fmt(lv5State.b) })}</span>
            <span class="prompt-sub">${disp(lv5State.a)} + ${disp(lv5State.added)} = ?</span>
          </div>
          <div class="apple-scene">
            <div class="basket-drop-zone" style="max-width:100%">
              <strong style="font-size:0.9rem;color:#6d431e">🧺 ${t("totalApples")}: ${disp(lv5State.a + lv5State.added)}</strong>
              <div class="basket-items-row">
                ${Array.from({ length: lv5State.a }).map(() => `<div class="basket-mini-apple">${window.GPKA.getSVG("apple")}</div>`).join("")}
                ${Array.from({ length: lv5State.added }).map(() => `<div class="basket-mini-apple anim-bounce">${window.GPKA.getSVG("apple_green")}</div>`).join("")}
              </div>
            </div>
            ${!ready ? `
              <button type="button" class="pencil-btn pencil-btn-green" id="ag-add-apple">
                ➕ ${window.GPKA.lang.pick("Add 1 Green Apple", "१ हिरवे सफरचंद जोडा")} (${fmt(lv5State.added)}/${fmt(lv5State.b)})
              </button>
            ` : ""}
          </div>
          ${ready ? `
            <div class="options-row-3">
              ${lv5State.options.map((n) => `
                <button type="button" class="choice-btn ${lv5State.answered && n === lv5State.sum ? "correct" : ""}" data-lv5="${n}" ${lv5State.answered ? "disabled" : ""}>${disp(n)}</button>
              `).join("")}
            </div>
          ` : ""}
          <div class="feedback-strip ${lv5State.answered ? "good" : ""}" id="ag-lv5-fb">
            ${lv5State.answered ? `🌟 ${disp(lv5State.a)} + ${disp(lv5State.b)} = ${disp(lv5State.sum)}!` : ""}
          </div>
        </div>
      `;
    }

    root.innerHTML = `
      <div class="sub-nav-row">
        <button type="button" class="small-back-btn" id="ag-home-back">◀ ${t("home")}</button>
        <strong class="sub-nav-title">${titles[level]}</strong>
      </div>
      ${renderLevelPills()}
      ${body}
    `;

    root.querySelector("#ag-home-back").addEventListener("click", () => {
      cancelPending();
      window.GPKA.audio.playEffect("tap");
      window.GPKA.nav.go("home");
    });

    root.querySelectorAll("[data-ag-lv]").forEach((btn) => {
      btn.addEventListener("click", () => {
        cancelPending();
        window.GPKA.audio.playEffect("tap");
        level = parseInt(btn.getAttribute("data-ag-lv"), 10);
        if (level === 2) initLv2();
        if (level === 3) lv3Counted.clear();
        if (level === 4) initLv4();
        if (level === 5) initLv5();
        render();
      });
    });

    if (level === 1) {
      root.querySelector("#ag-red-btn").addEventListener("click", (e) => {
        window.GPKA.audio.speakPhrase(window.GPKA.lang.pick("Red Apple", "लाल सफरचंद"), lang === "mr" ? "mr" : "en", e.currentTarget);
      });
      root.querySelector("#ag-green-btn").addEventListener("click", (e) => {
        window.GPKA.audio.speakPhrase(window.GPKA.lang.pick("Green Apple", "हिरवे सफरचंद"), lang === "mr" ? "mr" : "en", e.currentTarget);
      });
      root.querySelector("#ag-say-en").addEventListener("click", (e) => window.GPKA.audio.speakPhrase("Apple", "en", e.currentTarget));
      root.querySelector("#ag-say-mr").addEventListener("click", (e) => window.GPKA.audio.speakPhrase("सफरचंद", "mr", e.currentTarget));
      root.querySelector("#ag-lv1-done").addEventListener("click", () => {
        window.GPKA.progress.completeAppleGardenLevel(1);
        window.GPKA.audio.playEffect("correct");
        level = 2;
        initLv2();
        render();
      });
    } else if (level === 2) {
      const fb = root.querySelector("#ag-lv2-fb");
      const pickApple = (id) => {
        if (!lv2State || lv2State.done) return;
        const ap = lv2State.apples.find((a) => a.id === id);
        if (!ap || ap.collected) return;
        if (ap.color === lv2State.color) {
          ap.collected = true;
          lv2State.collectedCount += 1;
          window.GPKA.audio.playCountChime(lv2State.collectedCount);
          if (lv2State.collectedCount >= lv2State.target) {
            lv2State.done = true;
            window.GPKA.audio.playEffect("correct");
            window.GPKA.confetti.burst(38);
            const res = window.GPKA.progress.completeAppleGardenLevel(2);
            if (res.newly.length) window.GPKA.app.notifyStickers(res.newly);
          }
          render();
        } else {
          window.GPKA.audio.playEffect("wrong");
          fb.className = "feedback-strip hint";
          fb.textContent = `💛 ${t("tryAgain")}`;
        }
      };

      root.querySelectorAll("[data-ap]").forEach((el) => {
        el.addEventListener("click", () => pickApple(el.getAttribute("data-ap")));
        el.addEventListener("dragstart", (e) => {
          e.dataTransfer.setData("text/plain", el.getAttribute("data-ap"));
        });
      });
      const basket = root.querySelector("#ag-basket");
      if (basket) {
        basket.addEventListener("dragover", (e) => { e.preventDefault(); basket.classList.add("drag-over"); });
        basket.addEventListener("dragleave", () => basket.classList.remove("drag-over"));
        basket.addEventListener("drop", (e) => {
          e.preventDefault();
          basket.classList.remove("drag-over");
          const id = e.dataTransfer.getData("text/plain");
          pickApple(id);
        });
      }
      root.querySelector("#ag-lv2-new").addEventListener("click", () => { initLv2(); render(); });
      root.querySelector("#ag-lv2-next").addEventListener("click", () => { level = 3; lv3Counted.clear(); render(); });
    } else if (level === 3) {
      const fb = root.querySelector("#ag-lv3-fb");
      const disp = (n) => (lang === "mr" ? window.GPKA.marathiUtils.toDevanagariDigits(n) : String(n));
      root.querySelectorAll("[data-lv3]").forEach((obj) => {
        obj.addEventListener("click", () => {
          const id = obj.getAttribute("data-lv3");
          if (!lv3Counted.has(id)) {
            const ord = lv3Counted.size + 1;
            lv3Counted.set(id, ord);
            obj.classList.add("counted", "anim-bounce");
            const chip = document.createElement("span");
            chip.className = "count-chip";
            chip.textContent = disp(ord);
            obj.appendChild(chip);
            window.GPKA.audio.playCountChime(ord);
            const nd = window.GPKA.NUMBER_DATA[ord - 1];
            fb.textContent = `${disp(ord)} — ${lang === "mr" ? nd.mr : nd.en}`;
          }
        });
      });
      root.querySelectorAll("[data-lv3-ans]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const val = parseInt(btn.getAttribute("data-lv3-ans"), 10);
          if (val === 5) {
            btn.classList.add("correct", "anim-bounce");
            fb.className = "feedback-strip good";
            fb.textContent = `🌟 ${t("greatJob")} ${fmt(5)}!`;
            window.GPKA.audio.playEffect("correct");
            window.GPKA.confetti.burst(42);
            window.GPKA.progress.completeAppleGardenLevel(3);
            window.GPKA.progress.completeAppleGarden();
            root.querySelectorAll("[data-lv3-ans]").forEach((b) => (b.disabled = true));
            schedule(() => { level = 4; initLv4(); render(); }, 1050);
          } else {
            btn.classList.add("wrong", "anim-wiggle");
            fb.className = "feedback-strip hint";
            fb.textContent = `💛 ${t("hintCount")}`;
            window.GPKA.audio.playEffect("wrong");
            setTimeout(() => btn.classList.remove("wrong", "anim-wiggle"), 650);
          }
        });
      });
    } else if (level === 4) {
      const fb = root.querySelector("#ag-lv4-fb");
      root.querySelectorAll("[data-lv4]").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (lv4State.answered) return;
          const val = parseInt(btn.getAttribute("data-lv4"), 10);
          if (val === lv4State.target) {
            lv4State.answered = true;
            window.GPKA.audio.playEffect("correct");
            window.GPKA.confetti.burst(34);
            const res = window.GPKA.progress.completeAppleGardenLevel(4);
            if (res.newly.length) window.GPKA.app.notifyStickers(res.newly);
            render();
          } else {
            btn.classList.add("wrong", "anim-wiggle");
            fb.className = "feedback-strip hint";
            fb.textContent = `💛 ${t("hintCount")}`;
            window.GPKA.audio.playEffect("wrong");
            setTimeout(() => btn.classList.remove("wrong", "anim-wiggle"), 650);
          }
        });
      });
      root.querySelector("#ag-lv4-next").addEventListener("click", () => { level = 5; initLv5(); render(); });
    } else if (level === 5) {
      const addBtn = root.querySelector("#ag-add-apple");
      if (addBtn) {
        addBtn.addEventListener("click", () => {
          lv5State.added += 1;
          window.GPKA.audio.playCountChime(lv5State.a + lv5State.added);
          render();
        });
      }
      const fb = root.querySelector("#ag-lv5-fb");
      root.querySelectorAll("[data-lv5]").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (lv5State.answered) return;
          const val = parseInt(btn.getAttribute("data-lv5"), 10);
          if (val === lv5State.sum) {
            lv5State.answered = true;
            window.GPKA.audio.playEffect("win");
            window.GPKA.confetti.burst(65);
            const res = window.GPKA.progress.completeAppleGardenLevel(5);
            if (res.newly.length) window.GPKA.app.notifyStickers(res.newly);
            render();
            schedule(() => {
              window.GPKA.app.showCelebrate({
                art: "apple",
                title: t("appleGardenWinTitle"),
                msg: t("appleGardenWinMsg"),
                actions: [
                  { label: "⭐ " + t("goHome"), cls: "pencil-btn-green", onClick: () => window.GPKA.nav.go("home") },
                  { label: t("playAgain"), cls: "pencil-btn-outline", onClick: () => { level = 1; lv2State = null; lv4State = null; lv5State = null; render(); } }
                ]
              });
            }, 500);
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
  }

  function updateLang() {
    render();
  }

  window.GPKA.appleGarden = { cancelPending, updateLang };
  window.GPKA.nav.register("apple-garden", (params) => {
    cancelPending();
    if (params && params.reset) {
      level = 1;
      lv2State = null;
      lv3Counted.clear();
      lv4State = null;
      lv5State = null;
    }
    render();
  });
})();
