/* ============================================================================
   Typing Master — Typing Practice Module (js/typing.js)
   Three difficulty levels (Beginner, Intermediate, Advanced), real-time stats:
   - WPM = (Correct characters / 5) / Time in minutes
   - Accuracy = (Correct characters / Total typed characters) × 100
   - Correct, Incorrect, Time taken, Remaining, Errors Per Minute (EPM)
   Supports physical keyboards, virtual keyboard clicks & mobile soft keyboards.
   ============================================================================ */
(function (window) {
  "use strict";

  const LESSONS = {
    beginner: [
      { id: "letters", label: "Individual Letters", generator: () => randomChars("asdfjkl;", 18, true) },
      { id: "random_alpha", label: "Random Alphabet", generator: () => randomChars("abcdefghijklmnopqrstuvwxyz", 20, true) },
      { id: "simple_words", label: "Simple Words", texts: [
        "cat dog sun hat cup pen book star fish tree ball cake milk bird jump play read",
        "home desk lamp road rain wind leaf gold blue pink fast slow good kind warm cool",
        "apple mango grape orange lemon tiger lion zebra parrot rabbit happy smile learn"
      ]},
      { id: "basic_num", label: "Basic Numbers", generator: () => randomChars("0123456789", 18, true) }
    ],
    intermediate: [
      { id: "short_sent", label: "Short Sentences", texts: [
        "Practice every day to type faster and make fewer mistakes on your laptop keyboard.",
        "Good posture keeps your wrists comfortable while your fingers stay on the home row.",
        "Children and beginners can build strong typing habits with short fun daily lessons."
      ]},
      { id: "capitals", label: "Capital Letters", texts: [
        "India has many languages including Marathi, Hindi, Tamil, and English.",
        "Monday, Tuesday, Wednesday, Thursday, Friday, Saturday, and Sunday make one week.",
        "New Delhi, Mumbai, Pune, Nagpur, and Nashik are well known cities."
      ]},
      { id: "punctuation", label: "Punctuation", texts: [
        "Wait! Did you see that? Yes, it is great: fast, neat, and accurate typing.",
        "Pack apples, bananas, oranges, and grapes; don't forget your water bottle!",
        "\"Keep your eyes on the screen,\" said the teacher. \"Let's try again!\""
      ]},
      { id: "num_combo", label: "Number Combos", texts: [
        "Order 142 books, 38 pens, 250 sheets, and 19 notebooks for Room 405.",
        "The train leaves at 08:45 AM from Platform 3 and arrives by 12:30 PM.",
        "Call code 2026, PIN 4910, and match scores 98, 87, 94, 100."
      ]}
    ],
    advanced: [
      { id: "paragraph", label: "Paragraph Typing", texts: [
        "Touch typing is a valuable digital skill that helps students, writers, and professionals work with confidence. When you place your index fingers on the raised bumps of F and J, every other key becomes easy to reach without looking down. Start slowly, focus on accuracy first, and let your typing speed grow naturally over time.",
        "Modern laptops pack dozens of helpful shortcuts right under your fingertips. Mastering navigation keys like Home, End, Page Up, and Page Down together with common Control shortcuts saves minutes every single day. Consistent ten-minute sessions produce far better results than rushing through one long drill."
      ]},
      { id: "mixed", label: "Mixed Letters & Numbers", texts: [
        "Report #2026-B: 75% of users reached 42 WPM with 96.4% accuracy on Test_09!",
        "Flight AI-304 departs Gate C12 at 19:25; Seat 14A costs Rs. 4,850 (Tax: 12%)."
      ]},
      { id: "symbols", label: "Special Characters", texts: [
        "user@mail.com | price = $19.99 + (5% * 2) -> [OK] {status: \"ready\"};",
        "path: C:\\Projects\\TypingMaster\\index.html #v1.0 & check 100% != 0!"
      ]},
      { id: "timed_30", label: "30s Speed Sprint", timed: 30, texts: [
        "The quick brown fox jumps over the lazy dog while clever students practice typing smooth sentences across every single row of the laptop keyboard without looking down at their fingers. Keep steady rhythm, trust your memory, and enjoy watching your words per minute rise higher every day!"
      ]},
      { id: "timed_60", label: "60s Challenge", timed: 60, texts: [
        "Learning to type smoothly opens doors to faster homework, clearer writing, and better computer skills. Place your fingers gently on A, S, D, F and J, K, L, semicolon, keep your eyes on the highlighted words, and relax your shoulders. Speed naturally follows accuracy! Every correct character counts toward your words per minute, and every careful keystroke trains your fingers to move effortlessly across the keyboard. You have got this—keep typing steadily until the timer reaches zero!"
      ]}
    ]
  };

  function randomChars(pool, count, grouped) {
    const out = [];
    for (let i = 0; i < count; i++) {
      out.push(pool[Math.floor(Math.random() * pool.length)]);
      if (grouped && (i + 1) % 3 === 0 && i !== count - 1) out.push(" ");
    }
    return out.join("");
  }

  let kb = null;
  let currentLevel = "beginner";
  let currentSubIdx = 0;
  let text = "";
  let typed = "";
  let totalKeystrokes = 0;
  let correctKeystrokes = 0;
  let errorCount = 0;
  let startTime = null;
  let timerId = null;
  let finished = false;
  let timedLimit = 0;
  let charEls = [];

  const el = (id) => document.getElementById(id);

  function getActiveSub() {
    const list = LESSONS[currentLevel] || LESSONS.beginner;
    return list[currentSubIdx % list.length];
  }

  function pickLessonText() {
    const sub = getActiveSub();
    timedLimit = sub.timed || 0;
    if (sub.generator) return sub.generator();
    const list = sub.texts;
    return list[Math.floor(Math.random() * list.length)];
  }

  function renderSubModes() {
    const wrap = el("typing-submodes");
    const list = LESSONS[currentLevel] || LESSONS.beginner;
    wrap.innerHTML = "";
    list.forEach((sub, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chip-btn" + (idx === currentSubIdx ? " active" : "");
      btn.textContent = sub.label;
      btn.addEventListener("click", () => {
        currentSubIdx = idx;
        renderSubModes();
        loadNewText();
      });
      wrap.appendChild(btn);
    });
  }

  function renderChars() {
    const box = el("typing-chars");
    box.innerHTML = "";
    charEls = [];
    for (let i = 0; i < text.length; i++) {
      const span = document.createElement("span");
      span.className = "tc" + (i === 0 ? " current" : "");
      span.textContent = text[i];
      box.appendChild(span);
      charEls.push(span);
    }
    highlightNextKey();
  }

  function highlightNextKey() {
    if (!kb || finished) return;
    if (typed.length >= text.length) {
      kb.setTargets([]);
      return;
    }
    const ch = text[typed.length];
    const mapped = TMKeyboard.findCodeForChar(ch);
    if (!mapped) {
      kb.setTargets([]);
      return;
    }
    const targets = mapped.needsShift ? ["ShiftLeft", mapped.code] : [mapped.code];
    kb.setTargets(targets);
  }

  function computeMetrics() {
    const elapsedSec = startTime ? Math.max(0.1, (Date.now() - startTime) / 1000) : 0;
    const elapsedMin = elapsedSec / 60;
    // Count matching characters currently typed against prompt
    let matchedChars = 0;
    let mismatchedChars = 0;
    for (let i = 0; i < typed.length; i++) {
      if (typed[i] === text[i]) matchedChars += 1;
      else mismatchedChars += 1;
    }
    const totalTyped = Math.max(typed.length, totalKeystrokes);
    const wpm = elapsedMin > 0 ? Math.round((matchedChars / 5) / elapsedMin) : 0;
    const accuracy = totalTyped > 0 ? Math.round((correctKeystrokes / totalTyped) * 100) : 100;
    const epm = elapsedMin > 0 ? Math.round(errorCount / elapsedMin) : 0;
    const remaining = Math.max(0, text.length - typed.length);

    return {
      elapsedSec,
      elapsedMin,
      matchedChars,
      mismatchedChars,
      totalTyped,
      wpm: Math.max(0, wpm),
      accuracy: Math.max(0, Math.min(100, accuracy)),
      epm: Math.max(0, epm),
      remaining
    };
  }

  function updateStatsUI() {
    const m = computeMetrics();
    el("tp-wpm").textContent = String(m.wpm);
    el("tp-acc").textContent = m.accuracy + "%";
    el("tp-correct").textContent = String(m.matchedChars);
    el("tp-errors").textContent = String(errorCount);
    el("tp-time").textContent = m.elapsedSec.toFixed(1) + "s";
    el("tp-rem").textContent = String(m.remaining);
    el("tp-epm").textContent = String(m.epm);

    if (timedLimit > 0) {
      el("tp-timer-wrap").hidden = false;
      const pct = Math.max(0, Math.min(100, ((timedLimit - m.elapsedSec) / timedLimit) * 100));
      el("tp-timer-bar").style.width = pct + "%";
      if (startTime && m.elapsedSec >= timedLimit && !finished) {
        finishTest();
      }
    } else {
      el("tp-timer-wrap").hidden = true;
    }
  }

  function paintCharStates() {
    for (let i = 0; i < charEls.length; i++) {
      const sp = charEls[i];
      if (i < typed.length) {
        sp.className = "tc " + (typed[i] === text[i] ? "correct" : "incorrect");
      } else if (i === typed.length) {
        sp.className = "tc current";
      } else {
        sp.className = "tc";
      }
    }
    highlightNextKey();
  }

  function startTimerIfNeeded() {
    if (startTime) return;
    startTime = Date.now();
    clearInterval(timerId);
    timerId = setInterval(updateStatsUI, 120);
  }

  function handleTypedChar(ch) {
    if (finished || typed.length >= text.length) return;
    startTimerIfNeeded();
    const expected = text[typed.length];
    totalKeystrokes += 1;
    const isOk = ch === expected;
    if (isOk) {
      correctKeystrokes += 1;
      TMAudio.click();
      if (kb) {
        const mapped = TMKeyboard.findCodeForChar(ch);
        if (mapped) kb.flashKey(mapped.code, "is-correct", 180);
      }
    } else {
      errorCount += 1;
      TMAudio.incorrect();
      if (kb) {
        const mapped = TMKeyboard.findCodeForChar(ch);
        if (mapped) kb.flashKey(mapped.code, "is-incorrect", 260);
      }
    }

    typed += ch;
    paintCharStates();
    updateStatsUI();

    if (typed.length >= text.length) {
      finishTest();
    }
  }

  function handleBackspace() {
    if (finished || typed.length === 0) return;
    typed = typed.slice(0, -1);
    paintCharStates();
    updateStatsUI();
  }

  function finishTest() {
    if (finished) return;
    finished = true;
    clearInterval(timerId);
    timerId = null;

    const m = computeMetrics();
    const stars = m.accuracy >= 95 && m.wpm >= 25 ? 3 : m.accuracy >= 85 ? 2 : 1;
    const sub = getActiveSub();
    const saved = TMProgress.recordTypingResult({
      level: currentLevel.charAt(0).toUpperCase() + currentLevel.slice(1),
      lesson: sub.label,
      wpm: m.wpm,
      accuracy: m.accuracy,
      errors: errorCount,
      stars
    });

    TMAudio.lessonComplete();
    if (kb) kb.setTargets([]);

    el("res-stars").textContent = "⭐".repeat(stars) + "☆".repeat(3 - stars);
    el("res-title").textContent = saved.isNewBest ? "New Personal Best! 🏆" : (m.accuracy >= 95 ? "Super Accurate!" : "Lesson Complete!");
    el("res-subtitle").textContent = `${sub.label} (${currentLevel}) — ${saved.isNewBest ? "You beat your best WPM record!" : "Keep practicing to push your speed higher!"}`;
    el("res-wpm").textContent = `${m.wpm} WPM`;
    el("res-acc").textContent = `${m.accuracy}%`;
    el("res-chars").textContent = `${m.matchedChars} / ${m.totalTyped}`;
    el("res-time").textContent = `${m.elapsedSec.toFixed(1)}s`;
    el("res-epm").textContent = `${m.epm}`;
    el("res-formula").textContent = `(${m.matchedChars}/5)/${m.elapsedMin.toFixed(2)}m`;

    el("typing-result-card").hidden = false;
  }

  function resetCurrent() {
    clearInterval(timerId);
    timerId = null;
    startTime = null;
    typed = "";
    totalKeystrokes = 0;
    correctKeystrokes = 0;
    errorCount = 0;
    finished = false;
    el("typing-result-card").hidden = true;
    const hiddenInput = el("typing-hidden-input");
    if (hiddenInput) hiddenInput.value = "";
    renderChars();
    updateStatsUI();
  }

  function loadNewText() {
    text = pickLessonText();
    resetCurrent();
  }

  const TMTyping = {
    init() {
      kb = TMKeyboard.render(el("typing-keyboard-mount"), {
        onKeyPress(keyObj) {
          if (finished) return;
          if (keyObj.code === "Backspace") {
            handleBackspace();
          } else if (keyObj.code === "Space") {
            handleTypedChar(" ");
          } else if (keyObj.char !== undefined) {
            const st = TMKeyboard.getModifierState();
            const upper = keyObj.group === "alpha" ? (st.caps ? !st.shift : st.shift) : st.shift;
            const outCh = upper && keyObj.shiftChar ? keyObj.shiftChar : keyObj.char;
            handleTypedChar(outCh);
          }
        }
      });

      document.querySelectorAll("#view-typing .level-tabs .tab-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          currentLevel = btn.dataset.level;
          currentSubIdx = 0;
          document.querySelectorAll("#view-typing .level-tabs .tab-btn").forEach((b) => b.classList.toggle("active", b === btn));
          renderSubModes();
          loadNewText();
        });
      });

      el("typing-restart-btn").addEventListener("click", resetCurrent);
      el("typing-new-btn").addEventListener("click", loadNewText);
      el("res-retry-btn").addEventListener("click", resetCurrent);
      el("res-next-btn").addEventListener("click", () => {
        const list = LESSONS[currentLevel];
        currentSubIdx = (currentSubIdx + 1) % list.length;
        renderSubModes();
        loadNewText();
      });

      // Focus hidden input for Android soft keyboard support
      const promptBox = el("typing-prompt-box");
      const hiddenInput = el("typing-hidden-input");
      promptBox.addEventListener("click", () => {
        hiddenInput.focus({ preventScroll: true });
        promptBox.classList.add("focused");
      });
      hiddenInput.addEventListener("blur", () => promptBox.classList.remove("focused"));
      hiddenInput.addEventListener("input", () => {
        // Only handle mobile IME/soft keyboard insertions that bypass keydown key values
        const val = hiddenInput.value;
        if (val) {
          for (let i = 0; i < val.length; i++) {
            handleTypedChar(val[i]);
          }
          hiddenInput.value = "";
        }
      });

      renderSubModes();
      loadNewText();
    },

    onViewActivated() {
      updateStatsUI();
      highlightNextKey();
    },

    onViewDeactivated() {
      // Stop timer if leaving mid-test so elapsed time doesn't keep ticking
      if (timerId && !finished) {
        clearInterval(timerId);
        timerId = null;
      }
    },

    handleKeyDown(e) {
      if (finished) return false;
      if (e.ctrlKey || e.altKey || e.metaKey) return false;
      if (e.key === "Backspace") {
        e.preventDefault();
        handleBackspace();
        return true;
      }
      if (e.key === " ") {
        e.preventDefault();
        handleTypedChar(" ");
        return true;
      }
      if (e.key.length === 1) {
        e.preventDefault();
        handleTypedChar(e.key);
        return true;
      }
      return false;
    }
  };

  window.TMTyping = TMTyping;
})(window);
