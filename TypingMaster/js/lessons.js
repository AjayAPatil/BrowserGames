/* ============================================================================
   Typing Master — Learning Modules (js/lessons.js)
   Covers:
   - Module 1: Learn Keyboard Layout
   - Module 2: Alphabet Practice (A–Z)
   - Module 3: Number Practice (0–9 + Sequences + Symbols + Numpad Comparison)
   - Module 4: Special Keys Learning (13 keys with live interactive demos)
   ============================================================================ */
(function (window) {
  "use strict";

  const ALPHA_LIST = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
  const PRESETS = {
    all: ALPHA_LIST,
    home: ["A", "S", "D", "F", "G", "H", "J", "K", "L"],
    top: ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"],
    bottom: ["Z", "X", "C", "V", "B", "N", "M"]
  };

  const PHONICS = {
    A: ["Apple", "सफरचंद"], B: ["Ball", "चेंडू"], C: ["Cat", "मांजर"], D: ["Dog", "कुत्रा"],
    E: ["Elephant", "हत्ती"], F: ["Fish", "मासा"], G: ["Grapes", "द्राक्षे"], H: ["Hat", "टोपी"],
    I: ["Ice cream", "आईस्क्रीम"], J: ["Jug", "जग"], K: ["Kite", "पतंग"], L: ["Lion", "सिंह"],
    M: ["Mango", "आंबा"], N: ["Nest", "घरटे"], O: ["Orange", "संत्रे"], P: ["Parrot", "पोपट"],
    Q: ["Queen", "राणी"], R: ["Rabbit", "ससा"], S: ["Sun", "सूर्य"], T: ["Tiger", "वाघ"],
    U: ["Umbrella", "छत्री"], V: ["Van", "व्हॅन"], W: ["Watch", "घड्याळ"], X: ["Xylophone", "झायलोफोन"],
    Y: ["Yak", "याक"], Z: ["Zebra", "झेब्रा"]
  };

  const NUM_WORDS = {
    "0": ["Zero", "शून्य", ")"], "1": ["One", "एक", "!"], "2": ["Two", "दोन", "@"],
    "3": ["Three", "तीन", "#"], "4": ["Four", "चार", "$"], "5": ["Five", "पाच", "%"],
    "6": ["Six", "सहा", "^"], "7": ["Seven", "सात", "&"], "8": ["Eight", "आठ", "*"],
    "9": ["Nine", "नऊ", "("]
  };

  const NUM_SEQUENCES = ["123", "456", "7890", "01234", "24680", "97531", "13579", "54321"];

  const SPECIAL_KEYS = [
    {
      id: "enter", label: "Enter ↵", title: "Enter Key (Return)", codes: ["Enter"],
      descEn: "Starts a new paragraph or line when typing, confirms choices, and submits forms.",
      descMr: "नवीन ओळ सुरू करण्यासाठी, फॉर्म पाठवण्यासाठी किंवा निवड पक्की करण्यासाठी Enter दाबतात.",
      demoType: "enter",
      prompt: "Type a short word in the box below and press Enter to start a new line!"
    },
    {
      id: "space", label: "Spacebar", title: "Spacebar", codes: ["Space"],
      descEn: "Adds a blank space between words. Rest both thumbs lightly above the Spacebar.",
      descMr: "दोन शब्दांमध्ये मोकळी जागा (Space) देण्यासाठी अंगठ्याने Spacebar दाबतात.",
      demoType: "space",
      prompt: "Fix the glued sentence below by pressing Spacebar between the words!"
    },
    {
      id: "backspace", label: "Backspace", title: "Backspace Key", codes: ["Backspace"],
      descEn: "Deletes the character immediately to the LEFT of the blinking cursor.",
      descMr: "कर्सरच्या डावीकडील अक्षर खोडण्यासाठी Backspace वापरतात.",
      demoType: "backspace",
      prompt: "Remove the extra 'X' letters to the left of the cursor using Backspace!"
    },
    {
      id: "delete", label: "Delete", title: "Delete Key (Del)", codes: ["Delete"],
      descEn: "Deletes the character to the RIGHT of the cursor, or moves selected files to the Recycle Bin.",
      descMr: "कर्सरच्या उजवीकडील अक्षर किंवा निवडलेली फाईल हटवण्यासाठी Delete वापरतात.",
      demoType: "delete",
      prompt: "Click at the very start of the word below, then press Delete to erase the extra '#' symbols!"
    },
    {
      id: "shift", label: "Shift ⇧", title: "Shift Keys (Left & Right)", codes: ["ShiftLeft", "ShiftRight"],
      descEn: "Hold Shift with a letter to make it CAPITAL, or with a number to type its top symbol (! @ # $).",
      descMr: "Shift धरून अक्षर दाबल्यास ते CAPITAL होते, व अंक दाबल्यास त्यावरील चिन्ह (! @ #) टाईप होते.",
      demoType: "shift",
      prompt: "Hold Shift and press A, B, or 1 to see capital letters and symbols appear!"
    },
    {
      id: "capslock", label: "Caps Lock", title: "Caps Lock Key", codes: ["CapsLock"],
      descEn: "Toggles ALL-CAPS typing ON or OFF. Look for the green Caps LED when it is active.",
      descMr: "सर्व अक्षरे मोठी (CAPITAL) टाईप करण्यासाठी Caps Lock चालू किंवा बंद करतात.",
      demoType: "capslock",
      prompt: "Click or press Caps Lock to turn it ON/OFF and type INDIA below!"
    },
    {
      id: "tab", label: "Tab ⇥", title: "Tab Key", codes: ["Tab"],
      descEn: "Jumps forward smoothly between form boxes or adds a neat indent at the start of a line.",
      descMr: "पुढच्या बॉक्समध्ये जाण्यासाठी किंवा ओळीला सुरुवातीला अंतर देण्यासाठी Tab दाबतात.",
      demoType: "tab",
      prompt: "Click the first box and press Tab to jump to Email, then Favorite Color!"
    },
    {
      id: "ctrl", label: "Ctrl", title: "Control Key (Ctrl)", codes: ["ControlLeft", "ControlRight"],
      descEn: "Used together with other keys for powerful shortcuts like Ctrl+A (Select All) and Ctrl+Z (Undo).",
      descMr: "Ctrl ही की इतर की सोबत वापरून Select All (Ctrl+A), Copy (Ctrl+C) सारखे शॉर्टकट करतात.",
      demoType: "ctrl",
      prompt: "Click inside the box and try Ctrl + A to select all text, or click the demo button!"
    },
    {
      id: "alt", label: "Alt", title: "Alt Key (Alternate)", codes: ["AltLeft", "AltRight"],
      descEn: "Works with other keys for menu commands and shortcuts like Alt+Tab (switch apps in Windows).",
      descMr: "मेनू उघडण्यासाठी आणि Alt+Tab सारख्या शॉर्टकटसाठी Alt की वापरतात.",
      demoType: "alt",
      prompt: "Press Alt (or click the button) to see how apps highlight menu letters safely!"
    },
    {
      id: "esc", label: "Esc", title: "Escape Key (Esc)", codes: ["Escape"],
      descEn: "Cancels actions, closes popups/menus, and pauses or exits full-screen games.",
      descMr: "पॉपअप बंद करण्यासाठी, क्रिया रद्द करण्यासाठी किंवा पूर्ण स्क्रीनमधून बाहेर पडण्यासाठी Esc दाबतात.",
      demoType: "esc",
      prompt: "Press the Esc key (or click Close) to dismiss the sample popup box!"
    },
    {
      id: "arrows", label: "Arrows", title: "Arrow Keys (← ▲ ▼ →)", codes: ["ArrowLeft", "ArrowUp", "ArrowDown", "ArrowRight"],
      descEn: "Moves the text cursor or game character left, up, down, or right one step at a time.",
      descMr: "कर्सर किंवा गेममधील पात्र डावीकडे, उजवीकडे, वर किंवा खाली नेण्यासाठी बाणांच्या की वापरतात.",
      demoType: "arrows",
      prompt: "Use the Arrow keys (or tap the directional buttons) to guide the robot 🤖 to the star ⭐!"
    },
    {
      id: "windows", label: "Win Key", title: "Windows Key", codes: ["MetaLeft"],
      descEn: "Opens the Windows Start menu or runs system shortcuts (Win+E, Win+D). Browsers cannot trigger Windows menus directly.",
      descMr: "Windows स्टार्ट मेनू उघडण्यासाठी वापरली जाते. वेब ब्राउझर Windows मेनू थेट उघडू शकत नाही.",
      demoType: "windows",
      prompt: "Click the Start Preview button below to see what the Windows key opens on a real laptop!"
    },
    {
      id: "fkeys", label: "F1–F12", title: "Function Keys (F1–F12)", codes: ["F1", "F2", "F3", "F4", "F5", "F6", "F7", "F8", "F9", "F10", "F11", "F12"],
      descEn: "Top-row shortcut keys. On laptops, holding Fn + F-key often controls brightness, volume, Wi-Fi, or mute.",
      descMr: "वरच्या ओळीतील शॉर्टकट की. अनेक लॅपटॉपवर Fn सोबत दाबून आवाज व ब्राइटनेस बदलता येतो.",
      demoType: "fkeys",
      prompt: "Tap any F1–F12 key card below to see its standard Windows job!"
    }
  ];

  const FN_SUMMARY = [
    ["F1", "Help"], ["F2", "Rename file"], ["F3", "Search"], ["F4", "Alt+F4 close"],
    ["F5", "Refresh page"], ["F6", "Address bar"], ["F7", "Spell check"], ["F8", "Extend select"],
    ["F9", "Recalc fields"], ["F10", "Menu bar"], ["F11", "Full screen"], ["F12", "DevTools / Save As"]
  ];

  // Instance state
  let learnKb = null;
  let alphaKb = null;
  let numKb = null;
  let specialKb = null;

  let learnIndex = 0;
  let learnGroup = "all";

  let alphaQueue = ALPHA_LIST.slice();
  let alphaIdx = 0;
  let alphaHits = 0;
  let alphaMisses = 0;
  let alphaStreak = 0;
  let alphaAdvancing = false;
  let customSelected = new Set(["A", "S", "D", "F", "J", "K", "L"]);

  let numMode = "single";
  let numCurrentDigit = "1";
  let numSeqStr = NUM_SEQUENCES[0];
  let numSeqIdx = 0;
  let numHits = 0;
  let numMisses = 0;
  let numAdvancing = false;

  let specialIdx = 0;
  let arrowPos = { r: 0, c: 0 };
  const arrowGoal = { r: 2, c: 4 };

  const el = (id) => document.getElementById(id);

  function showLearnKey(index) {
    const keys = TMKeyboard.ALL_KEYS;
    learnIndex = (index + keys.length) % keys.length;
    const info = keys[learnIndex];
    if (!info) return;

    TMProgress.recordExploredKey(info.code);
    if (learnKb) learnKb.setActive(info.code);

    el("learn-key-preview").textContent = info.label;
    el("learn-key-name").textContent = info.name;
    el("learn-key-group-badge").textContent = TMKeyboard.GROUP_LABELS[info.group] || info.group;
    el("learn-key-optional-badge").hidden = !info.optional;
    el("learn-key-desc-en").textContent = info.descEn;
    el("learn-key-desc-mr").textContent = info.descMr;
    el("learn-key-finger").textContent = TMKeyboard.FINGER_NAMES[info.finger] || "Any Finger";
    el("learn-key-demo").textContent = info.demo || info.label;
    el("learn-demo-output").hidden = true;

    updateLearnBadge();
  }

  function updateLearnBadge() {
    const total = TMKeyboard.ALL_KEYS.length;
    const done = TMProgress.getState().exploredKeys.length;
    el("learn-explored-badge").textContent = `${done} / ${total} Explored`;
  }

  function updateLiveModifierBar() {
    const st = TMKeyboard.getModifierState();
    el("led-shift").classList.toggle("on", st.shift);
    el("led-ctrl").classList.toggle("on", st.ctrl);
    el("led-alt").classList.toggle("on", st.alt);
    el("led-caps").classList.toggle("on", st.caps);

    const wrap = el("learn-live-keys");
    if (!wrap) return;
    if (!st.pressedCodes.length) {
      return; // Keep last combo visible briefly for readability
    }
    wrap.innerHTML = "";
    st.pressedCodes.forEach((code, idx) => {
      if (idx > 0) {
        const plus = document.createElement("span");
        plus.textContent = "+";
        wrap.appendChild(plus);
      }
      const badge = document.createElement("span");
      badge.className = "key-badge";
      const kInfo = TMKeyboard.getKeyInfo(code);
      badge.textContent = kInfo ? kInfo.label : code;
      wrap.appendChild(badge);
    });
  }

  // ---- Alphabet Practice ----
  function currentAlphaLetter() {
    return alphaQueue[alphaIdx % alphaQueue.length] || "A";
  }

  function renderAlphaTarget() {
    const ch = currentAlphaLetter();
    const ph = PHONICS[ch] || [ch, ""];
    el("alpha-target-upper").textContent = ch;
    el("alpha-target-lower").textContent = ch.toLowerCase();
    el("alpha-phonics-en").textContent = `${ch} for ${ph[0]}`;
    el("alpha-phonics-mr").textContent = `${ch} — ${ph[0]} (${ph[1]})`;
    el("alpha-hits").textContent = String(alphaHits);
    el("alpha-misses").textContent = String(alphaMisses);
    el("alpha-streak").textContent = `${alphaStreak} 🔥`;
    el("alpha-queue").textContent = `${(alphaIdx % alphaQueue.length) + 1} / ${alphaQueue.length}`;

    if (alphaKb) alphaKb.setTargets(["Key" + ch]);
    renderAlphaProgressGrid();
  }

  function renderAlphaProgressGrid() {
    const grid = el("alpha-progress-grid");
    const data = TMProgress.getState().alphabet;
    let mastered = 0;
    grid.innerHTML = "";
    ALPHA_LIST.forEach((ch) => {
      const info = data[ch] || { hits: 0, attempts: 0, mastered: false };
      if (info.mastered) mastered += 1;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "mastery-cell"
        + (info.mastered ? " mastered" : info.attempts > 0 ? " practiced" : "")
        + (currentAlphaLetter() === ch ? " current" : "");
      btn.innerHTML = `<strong>${ch}</strong><span>${info.mastered ? "★" : info.hits + "/2"}</span>`;
      btn.addEventListener("click", () => {
        const pos = alphaQueue.indexOf(ch);
        if (pos >= 0) {
          alphaIdx = pos;
        } else {
          alphaQueue = [ch].concat(alphaQueue);
          alphaIdx = 0;
        }
        el("alpha-feedback").textContent = `Press the "${ch}" key!`;
        el("alpha-feedback").className = "feedback-line";
        renderAlphaTarget();
      });
      grid.appendChild(btn);
    });
    el("alpha-progress-badge").textContent = `${mastered} / 26 Mastered`;
  }

  function checkAlphaInput(pressedCode, rawKey) {
    if (alphaAdvancing) return;
    const target = currentAlphaLetter();
    const expectedCode = "Key" + target;
    const matched = pressedCode === expectedCode || (rawKey && rawKey.toUpperCase() === target);
    const card = el("alpha-target-card");
    const fb = el("alpha-feedback");

    if (matched) {
      alphaHits += 1;
      alphaStreak += 1;
      TMProgress.recordAlphabetAttempt(target, true);
      TMAudio.correct();
      if (alphaKb) alphaKb.flashKey(expectedCode, "is-correct", 380);
      card.classList.remove("flash-wrong", "flash-correct");
      void card.offsetWidth;
      card.classList.add("flash-correct");
      fb.textContent = `Great job! You pressed "${target}"!`;
      fb.className = "feedback-line ok";
      alphaAdvancing = true;
      setTimeout(() => {
        alphaAdvancing = false;
        alphaIdx = (alphaIdx + 1) % alphaQueue.length;
        renderAlphaTarget();
        TMAudio.speak(currentAlphaLetter(), "en");
      }, 340);
    } else {
      alphaMisses += 1;
      alphaStreak = 0;
      TMProgress.recordAlphabetAttempt(target, false);
      TMAudio.incorrect();
      if (alphaKb && pressedCode) alphaKb.flashKey(pressedCode, "is-incorrect", 380);
      card.classList.remove("flash-correct", "flash-wrong");
      void card.offsetWidth;
      card.classList.add("flash-wrong");
      const info = TMKeyboard.getKeyInfo(pressedCode);
      fb.textContent = `That was ${info ? info.label : rawKey}. Find "${target}" (highlighted)!`;
      fb.className = "feedback-line err";
    }
    el("alpha-hits").textContent = String(alphaHits);
    el("alpha-misses").textContent = String(alphaMisses);
    el("alpha-streak").textContent = `${alphaStreak} 🔥`;
  }

  // ---- Number Practice ----
  function renderNumberTarget() {
    const seqWrap = el("num-sequence-view");
    const targetDisplay = el("num-target-display");
    const fb = el("num-feedback");
    const d = numMode === "sequence" ? numSeqStr[numSeqIdx] : numCurrentDigit;
    const meta = NUM_WORDS[d] || ["", "", ""];

    if (numMode === "symbols") {
      targetDisplay.textContent = meta[2];
      el("num-label-en").textContent = `Shift + ${d} = ${meta[2]}`;
      el("num-label-mr").textContent = `Shift धरून ${d} (${meta[1]}) दाबा → ${meta[2]}`;
      seqWrap.hidden = true;
      fb.textContent = `Hold Shift and press "${d}" (or tap "${d}" on mobile)!`;
      if (numKb) numKb.setTargets(["ShiftLeft", "Digit" + d]);
    } else if (numMode === "sequence") {
      targetDisplay.textContent = d;
      el("num-label-en").textContent = `Sequence: ${numSeqStr}`;
      el("num-label-mr").textContent = `क्रमवार टाईप करा: ${numSeqStr}`;
      seqWrap.hidden = false;
      seqWrap.innerHTML = numSeqStr.split("").map((ch, i) => {
        const cls = i < numSeqIdx ? "done" : i === numSeqIdx ? "current" : "";
        return `<span class="seq-digit ${cls}">${ch}</span>`;
      }).join("");
      fb.textContent = `Next digit in sequence: "${d}"`;
      if (numKb) numKb.setTargets(["Digit" + d]);
    } else {
      targetDisplay.textContent = d;
      el("num-label-en").textContent = `Number ${meta[0]} (${d})`;
      el("num-label-mr").textContent = `अंक ${meta[1]} (${d}) — Shift सह: ${meta[2]}`;
      seqWrap.hidden = true;
      fb.textContent = `Press "${d}" on the top number row!`;
      if (numKb) numKb.setTargets(["Digit" + d]);
    }
    fb.className = "feedback-line";
    el("num-hits").textContent = String(numHits);
    el("num-misses").textContent = String(numMisses);
    renderNumberProgressGrid();
  }

  function renderNumberProgressGrid() {
    const grid = el("num-progress-grid");
    const data = TMProgress.getState().numbers;
    let done = 0;
    grid.innerHTML = "";
    ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"].forEach((d) => {
      const entry = data[d] || { hits: 0, attempts: 0, mastered: false };
      if (entry.mastered) done += 1;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "mastery-cell"
        + (entry.mastered ? " mastered" : entry.attempts > 0 ? " practiced" : "")
        + (numMode !== "sequence" && numCurrentDigit === d ? " current" : "");
      btn.innerHTML = `<strong>${d}</strong><span>${entry.mastered ? "★" : NUM_WORDS[d][2]}</span>`;
      btn.addEventListener("click", () => {
        numCurrentDigit = d;
        if (numMode === "sequence") {
          numMode = "single";
          document.querySelectorAll("#num-mode-tabs .chip-btn").forEach((b) => {
            b.classList.toggle("active", b.dataset.numMode === "single");
          });
        }
        renderNumberTarget();
      });
      grid.appendChild(btn);
    });
    el("num-progress-badge").textContent = `${done} / 10 Mastered`;
    el("num-done").textContent = `${done} / 10`;
  }

  function checkNumberInput(pressedCode, rawKey, fromVirtual) {
    if (numAdvancing) return;
    const targetDigit = numMode === "sequence" ? numSeqStr[numSeqIdx] : numCurrentDigit;
    const targetSym = NUM_WORDS[targetDigit][2];
    let matched = false;
    if (numMode === "symbols") {
      matched = rawKey === targetSym || (fromVirtual && pressedCode === "Digit" + targetDigit);
    } else {
      matched = pressedCode === "Digit" + targetDigit || rawKey === targetDigit;
    }

    const card = el("num-target-card");
    const fb = el("num-feedback");
    if (matched) {
      numHits += 1;
      TMProgress.recordNumberAttempt(targetDigit, true);
      TMAudio.correct();
      if (numKb) numKb.flashKey("Digit" + targetDigit, "is-correct", 350);
      card.classList.remove("flash-wrong", "flash-correct");
      void card.offsetWidth;
      card.classList.add("flash-correct");
      fb.textContent = numMode === "symbols" ? `Awesome! Symbol "${targetSym}" typed!` : `Correct! Number "${targetDigit}"!`;
      fb.className = "feedback-line ok";
      numAdvancing = true;
      setTimeout(() => {
        numAdvancing = false;
        advanceNumber();
      }, 320);
    } else {
      numMisses += 1;
      TMProgress.recordNumberAttempt(targetDigit, false);
      TMAudio.incorrect();
      if (numKb && pressedCode) numKb.flashKey(pressedCode, "is-incorrect", 350);
      card.classList.remove("flash-correct", "flash-wrong");
      void card.offsetWidth;
      card.classList.add("flash-wrong");
      fb.textContent = numMode === "symbols"
        ? `Hold Shift and press "${targetDigit}" for "${targetSym}".`
        : `Try again — press "${targetDigit}"!`;
      fb.className = "feedback-line err";
    }
    el("num-hits").textContent = String(numHits);
    el("num-misses").textContent = String(numMisses);
  }

  function advanceNumber() {
    if (numMode === "sequence") {
      numSeqIdx += 1;
      if (numSeqIdx >= numSeqStr.length) {
        const nextIdx = (NUM_SEQUENCES.indexOf(numSeqStr) + 1) % NUM_SEQUENCES.length;
        numSeqStr = NUM_SEQUENCES[nextIdx];
        numSeqIdx = 0;
        TMAudio.lessonComplete();
      }
    } else {
      const order = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"];
      numCurrentDigit = order[(order.indexOf(numCurrentDigit) + 1) % order.length];
    }
    renderNumberTarget();
  }

  // ---- Special Keys Module ----
  function renderSpecialList() {
    const list = el("special-key-list");
    const learned = TMProgress.getState().specialKeysLearned;
    list.innerHTML = "";
    SPECIAL_KEYS.forEach((sk, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "list-item-btn" + (idx === specialIdx ? " active" : "");
      const isDone = learned.includes(sk.id);
      btn.innerHTML = `<span>${sk.label}</span><span class="done-mark">${isDone ? "✅" : "○"}</span>`;
      btn.addEventListener("click", () => {
        specialIdx = idx;
        renderSpecialDetail();
      });
      list.appendChild(btn);
    });
    el("special-progress-badge").textContent = `${learned.length} / ${SPECIAL_KEYS.length} Learned`;
  }

  function setSpecialStatus(msg, ok) {
    const st = el("special-demo-status");
    st.textContent = msg;
    st.className = "feedback-line" + (ok ? " ok" : "");
  }

  function markCurrentSpecial(silent) {
    const sk = SPECIAL_KEYS[specialIdx];
    if (!sk) return;
    const isNew = TMProgress.recordSpecialKeyLearned(sk.id);
    if (!silent && isNew) TMAudio.correct();
    renderSpecialList();
  }

  function buildSpecialDemo(sk) {
    const area = el("special-demo-area");
    area.innerHTML = "";
    setSpecialStatus("", false);

    if (sk.demoType === "enter") {
      const ta = document.createElement("textarea");
      ta.rows = 3;
      ta.value = "Line 1";
      ta.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          setSpecialStatus("Great! Enter started a brand new line!", true);
          markCurrentSpecial(false);
        }
      });
      area.appendChild(ta);
    } else if (sk.demoType === "space") {
      const inp = document.createElement("input");
      inp.type = "text";
      inp.value = "ILoveTyping";
      inp.addEventListener("input", () => {
        if ((inp.value.match(/ /g) || []).length >= 2) {
          setSpecialStatus("Awesome! Look how easy to read words are with spaces!", true);
          markCurrentSpecial(false);
        }
      });
      area.appendChild(inp);
    } else if (sk.demoType === "backspace") {
      const inp = document.createElement("input");
      inp.type = "text";
      inp.value = "HELLOXXX";
      inp.addEventListener("input", () => {
        if (inp.value === "HELLO") {
          setSpecialStatus("Perfect! Backspace erased all the extra X letters!", true);
          markCurrentSpecial(false);
        }
      });
      area.appendChild(inp);
    } else if (sk.demoType === "delete") {
      const inp = document.createElement("input");
      inp.type = "text";
      inp.value = "###TYPING";
      setTimeout(() => { try { inp.setSelectionRange(0, 0); } catch (_) {} }, 20);
      inp.addEventListener("input", () => {
        if (inp.value === "TYPING") {
          setSpecialStatus("Nice! Delete erases characters to the RIGHT of the cursor!", true);
          markCurrentSpecial(false);
        }
      });
      area.appendChild(inp);
    } else if (sk.demoType === "shift") {
      const inp = document.createElement("input");
      inp.type = "text";
      inp.placeholder = "Hold Shift + key here (e.g. A, B, !, @)";
      inp.addEventListener("input", () => {
        if (/[A-Z!@#$%^&*()]/.test(inp.value)) {
          setSpecialStatus("You used Shift to type a capital letter or symbol!", true);
          markCurrentSpecial(false);
        }
      });
      area.appendChild(inp);
    } else if (sk.demoType === "capslock") {
      const inp = document.createElement("input");
      inp.type = "text";
      inp.placeholder = "Turn Caps Lock ON and type INDIA";
      inp.addEventListener("input", () => {
        if (inp.value.toUpperCase().includes("INDIA") && inp.value === inp.value.toUpperCase()) {
          setSpecialStatus("Well done! Caps Lock keeps letters UPPERCASE.", true);
          markCurrentSpecial(false);
        }
      });
      area.appendChild(inp);
    } else if (sk.demoType === "tab") {
      const wrap = document.createElement("div");
      wrap.className = "demo-tab-fields";
      wrap.innerHTML = `<input type="text" placeholder="1. Name"><input type="text" placeholder="2. Class"><input type="text" placeholder="3. Favorite Color">`;
      const inputs = wrap.querySelectorAll("input");
      inputs[2].addEventListener("focus", () => {
        setSpecialStatus("Smooth! You tabbed across all 3 boxes!", true);
        markCurrentSpecial(false);
      });
      area.appendChild(wrap);
    } else if (sk.demoType === "ctrl") {
      const ta = document.createElement("textarea");
      ta.rows = 2;
      ta.value = "Press Ctrl+A inside this box to select every word instantly!";
      ta.addEventListener("keydown", (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") {
          setSpecialStatus("Ctrl + A selected all text! Check the Shortcuts module for more.", true);
          markCurrentSpecial(false);
        }
      });
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn btn-secondary btn-xs";
      btn.textContent = "Simulate Ctrl + A";
      btn.addEventListener("click", () => {
        ta.focus();
        ta.select();
        setSpecialStatus("All text selected — just like Ctrl + A!", true);
        markCurrentSpecial(false);
      });
      area.appendChild(ta);
      area.appendChild(btn);
    } else if (sk.demoType === "alt") {
      const row = document.createElement("div");
      row.className = "filter-pills";
      row.innerHTML = `<span class="key-badge"><u>F</u>ile</span><span class="key-badge"><u>E</u>dit</span><span class="key-badge"><u>V</u>iew</span><span class="key-badge"><u>H</u>elp</span>`;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn btn-secondary btn-xs";
      btn.textContent = "Highlight Menu Accelerators";
      btn.addEventListener("click", () => {
        row.querySelectorAll(".key-badge").forEach((b) => { b.style.background = "var(--amber-soft)"; });
        setSpecialStatus("In desktop apps, Alt highlights menu letters like File, Edit & View!", true);
        markCurrentSpecial(false);
      });
      area.appendChild(row);
      area.appendChild(btn);
    } else if (sk.demoType === "esc") {
      const popup = document.createElement("div");
      popup.className = "demo-modal-preview";
      popup.innerHTML = `<p style="margin:0 0 8px">Sample Popup! Press <strong>Esc</strong> to close me.</p>`;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn btn-secondary btn-xs";
      btn.textContent = "Close Popup (Esc)";
      btn.addEventListener("click", () => {
        popup.innerHTML = "✅ Popup dismissed cleanly!";
        setSpecialStatus("Nice! Esc closes popups and cancels menus.", true);
        markCurrentSpecial(false);
      });
      popup.appendChild(btn);
      area.appendChild(popup);
    } else if (sk.demoType === "arrows") {
      arrowPos = { r: 0, c: 0 };
      const grid = document.createElement("div");
      grid.className = "demo-grid-game";
      const renderGrid = () => {
        grid.innerHTML = "";
        for (let r = 0; r < 3; r++) {
          for (let c = 0; c < 5; c++) {
            const tile = document.createElement("div");
            const isP = r === arrowPos.r && c === arrowPos.c;
            const isG = r === arrowGoal.r && c === arrowGoal.c;
            tile.className = "grid-tile" + (isP ? " player" : isG ? " goal" : "");
            tile.textContent = isP ? "🤖" : isG ? "⭐" : "";
            grid.appendChild(tile);
          }
        }
        if (arrowPos.r === arrowGoal.r && arrowPos.c === arrowGoal.c) {
          setSpecialStatus("Hooray! You guided the robot to the star with Arrow keys!", true);
          markCurrentSpecial(false);
        }
      };
      grid._move = (dr, dc) => {
        arrowPos.r = Math.max(0, Math.min(2, arrowPos.r + dr));
        arrowPos.c = Math.max(0, Math.min(4, arrowPos.c + dc));
        renderGrid();
      };
      renderGrid();
      const pad = document.createElement("div");
      pad.style.cssText = "display:flex;justify-content:center;gap:6px;";
      [["←", 0, -1], ["▲", -1, 0], ["▼", 1, 0], ["→", 0, 1]].forEach(([lbl, dr, dc]) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "btn btn-secondary btn-xs";
        b.textContent = lbl;
        b.addEventListener("click", () => grid._move(dr, dc));
        pad.appendChild(b);
      });
      area.appendChild(grid);
      area.appendChild(pad);
    } else if (sk.demoType === "windows") {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn btn-primary btn-xs";
      btn.textContent = "Preview Windows Start Menu";
      const box = document.createElement("div");
      box.className = "info-box";
      box.hidden = true;
      box.innerHTML = `<strong>🪟 Simulated Start Menu</strong><p>On a real Windows laptop, pressing Win opens your pinned apps, Search bar, and Power menu. A webpage cannot trigger Windows itself for security.</p>`;
      btn.addEventListener("click", () => {
        box.hidden = !box.hidden;
        setSpecialStatus("Remember: Win+D shows Desktop and Win+E opens File Explorer!", true);
        markCurrentSpecial(false);
      });
      area.appendChild(btn);
      area.appendChild(box);
    } else if (sk.demoType === "fkeys") {
      const grid = document.createElement("div");
      grid.className = "demo-fn-grid";
      FN_SUMMARY.forEach(([fk, desc]) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "demo-fn-chip";
        b.innerHTML = `<strong>${fk}</strong>${desc}`;
        b.addEventListener("click", () => {
          setSpecialStatus(`${fk}: ${desc} (may vary with Fn key on laptops).`, true);
          if (specialKb) specialKb.flashKey(fk, "is-correct", 450);
          markCurrentSpecial(false);
        });
        grid.appendChild(b);
      });
      area.appendChild(grid);
    }
  }

  function renderSpecialDetail() {
    const sk = SPECIAL_KEYS[specialIdx];
    el("special-preview-cap").textContent = sk.label;
    el("special-title").textContent = sk.title;
    el("special-desc-en").textContent = sk.descEn;
    el("special-desc-mr").textContent = sk.descMr;
    el("special-demo-prompt").textContent = sk.prompt;
    if (specialKb) specialKb.setTargets(sk.codes);
    buildSpecialDemo(sk);
    renderSpecialList();
  }

  // ---- Init All Four Learning Modules ----
  const TMLessons = {
    init() {
      // Module 1: Learn Keyboard
      learnKb = TMKeyboard.render(el("learn-keyboard-mount"), {
        onKeyPress(keyObj) {
          TMAudio.click();
          const idx = TMKeyboard.ALL_KEYS.findIndex((x) => x.code === keyObj.code);
          if (idx >= 0) showLearnKey(idx);
          const wrap = el("learn-live-keys");
          if (wrap) wrap.innerHTML = `<span class="key-badge">${keyObj.label}</span>`;
        }
      });

      el("learn-prev-btn").addEventListener("click", () => showLearnKey(learnIndex - 1));
      el("learn-next-btn").addEventListener("click", () => showLearnKey(learnIndex + 1));
      el("learn-speak-btn").addEventListener("click", () => {
        const info = TMKeyboard.ALL_KEYS[learnIndex];
        if (info) TMAudio.speakKey(info.name + ". " + info.descEn, info.descMr, TMProgress.getState().settings.showMarathi);
      });
      el("learn-demo-btn").addEventListener("click", () => {
        const info = TMKeyboard.ALL_KEYS[learnIndex];
        const out = el("learn-demo-output");
        if (!info) return;
        out.textContent = `Demo — ${info.name}: ${info.demo || info.descEn}`;
        out.hidden = false;
        if (learnKb) learnKb.flashKey(info.code, "is-correct", 500);
        TMAudio.correct();
      });

      el("learn-show-fingers").addEventListener("change", (e) => {
        const flag = e.target.checked;
        TMKeyboard.setShowColors(flag);
        TMProgress.updateSettings({ showFingerColors: flag });
      });

      document.querySelectorAll("#learn-group-filters .chip-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          learnGroup = btn.dataset.group;
          document.querySelectorAll("#learn-group-filters .chip-btn").forEach((b) => b.classList.toggle("active", b === btn));
          if (learnKb) learnKb.filterGroup(learnGroup);
        });
      });

      const startIdx = TMKeyboard.ALL_KEYS.findIndex((x) => x.code === "KeyA");
      showLearnKey(startIdx >= 0 ? startIdx : 0);

      // Module 2: Alphabet Practice
      alphaKb = TMKeyboard.render(el("alpha-keyboard-mount"), {
        onKeyPress(keyObj) {
          checkAlphaInput(keyObj.code, keyObj.label);
        }
      });

      document.querySelectorAll("#alpha-presets .chip-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          const preset = btn.dataset.preset;
          document.querySelectorAll("#alpha-presets .chip-btn").forEach((b) => b.classList.toggle("active", b === btn));
          if (preset === "custom") {
            el("alpha-custom-picker").hidden = false;
            return;
          }
          el("alpha-custom-picker").hidden = true;
          alphaQueue = (PRESETS[preset] || ALPHA_LIST).slice();
          alphaIdx = 0;
          renderAlphaTarget();
        });
      });

      el("alpha-select-toggle").addEventListener("click", () => {
        el("alpha-custom-picker").hidden = !el("alpha-custom-picker").hidden;
      });

      const customGrid = el("alpha-custom-grid");
      ALPHA_LIST.forEach((ch) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "letter-pick-btn" + (customSelected.has(ch) ? " selected" : "");
        b.textContent = ch;
        b.addEventListener("click", () => {
          if (customSelected.has(ch)) customSelected.delete(ch);
          else customSelected.add(ch);
          b.classList.toggle("selected", customSelected.has(ch));
        });
        customGrid.appendChild(b);
      });

      el("alpha-select-all-btn").addEventListener("click", () => {
        ALPHA_LIST.forEach((ch) => customSelected.add(ch));
        customGrid.querySelectorAll(".letter-pick-btn").forEach((b) => b.classList.add("selected"));
      });
      el("alpha-apply-custom-btn").addEventListener("click", () => {
        if (!customSelected.size) return;
        alphaQueue = Array.from(customSelected).sort();
        alphaIdx = 0;
        el("alpha-custom-picker").hidden = true;
        renderAlphaTarget();
      });

      el("alpha-speak-btn").addEventListener("click", () => {
        const ch = currentAlphaLetter();
        const ph = PHONICS[ch];
        TMAudio.speak(`${ch}. ${ch} for ${ph[0]}`, "en");
      });
      el("alpha-skip-btn").addEventListener("click", () => {
        alphaIdx = (alphaIdx + 1) % alphaQueue.length;
        renderAlphaTarget();
      });
      el("alpha-shuffle-btn").addEventListener("click", () => {
        alphaQueue = alphaQueue.slice().sort(() => Math.random() - 0.5);
        alphaIdx = 0;
        renderAlphaTarget();
      });

      renderAlphaTarget();

      // Module 3: Number Practice
      numKb = TMKeyboard.render(el("num-keyboard-mount"), {
        onKeyPress(keyObj) {
          checkNumberInput(keyObj.code, keyObj.label, true);
        }
      });

      document.querySelectorAll("#num-mode-tabs .chip-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          numMode = btn.dataset.numMode;
          document.querySelectorAll("#num-mode-tabs .chip-btn").forEach((b) => b.classList.toggle("active", b === btn));
          numSeqIdx = 0;
          renderNumberTarget();
        });
      });
      el("num-speak-btn").addEventListener("click", () => {
        const d = numMode === "sequence" ? numSeqStr[numSeqIdx] : numCurrentDigit;
        TMAudio.speak(NUM_WORDS[d][0], "en");
      });
      el("num-next-btn").addEventListener("click", () => advanceNumber());
      renderNumberTarget();

      // Module 4: Special Keys
      specialKb = TMKeyboard.render(el("special-keyboard-mount"), {
        onKeyPress(keyObj) {
          const sk = SPECIAL_KEYS[specialIdx];
          if (sk && sk.codes.includes(keyObj.code)) {
            TMAudio.correct();
            if (specialKb) specialKb.flashKey(keyObj.code, "is-correct", 400);
            markCurrentSpecial(false);
          } else {
            TMAudio.click();
          }
        }
      });
      el("special-prev-btn").addEventListener("click", () => {
        specialIdx = (specialIdx - 1 + SPECIAL_KEYS.length) % SPECIAL_KEYS.length;
        renderSpecialDetail();
      });
      el("special-next-btn").addEventListener("click", () => {
        specialIdx = (specialIdx + 1) % SPECIAL_KEYS.length;
        renderSpecialDetail();
      });
      el("special-mark-btn").addEventListener("click", () => {
        markCurrentSpecial(false);
        setSpecialStatus("Marked as learned! Great progress!", true);
      });
      el("special-reset-demo-btn").addEventListener("click", () => buildSpecialDemo(SPECIAL_KEYS[specialIdx]));
      renderSpecialDetail();
    },

    onViewActivated(viewName) {
      if (viewName === "learn") {
        updateLearnBadge();
      } else if (viewName === "alphabet") {
        renderAlphaTarget();
      } else if (viewName === "numbers") {
        renderNumberTarget();
      } else if (viewName === "special") {
        renderSpecialDetail();
      }
    },

    handleKeyDown(viewName, e) {
      if (viewName === "learn") {
        updateLiveModifierBar();
        const idx = TMKeyboard.ALL_KEYS.findIndex((x) => x.code === e.code);
        if (idx >= 0 && !e.repeat) {
          showLearnKey(idx);
          TMAudio.click();
        }
        return false;
      }

      if (viewName === "alphabet") {
        if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return false;
        if (e.code === "ShiftLeft" || e.code === "ShiftRight" || e.code === "CapsLock") return false;
        if (e.code === "Space") e.preventDefault();
        checkAlphaInput(e.code, e.key);
        return false;
      }

      if (viewName === "numbers") {
        if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return false;
        if (e.code === "ShiftLeft" || e.code === "ShiftRight" || e.code === "CapsLock") return false;
        if (e.code === "Space") e.preventDefault();
        checkNumberInput(e.code, e.key, false);
        return false;
      }

      if (viewName === "special") {
        const sk = SPECIAL_KEYS[specialIdx];
        if (!sk) return false;
        if (sk.demoType === "arrows" && ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.code)) {
          e.preventDefault();
          const grid = document.querySelector("#special-demo-area .demo-grid-game");
          if (grid && grid._move) {
            if (e.code === "ArrowLeft") grid._move(0, -1);
            if (e.code === "ArrowRight") grid._move(0, 1);
            if (e.code === "ArrowUp") grid._move(-1, 0);
            if (e.code === "ArrowDown") grid._move(1, 0);
          }
          return true;
        }
        if (sk.demoType === "esc" && e.code === "Escape") {
          const popup = document.querySelector("#special-demo-area .demo-modal-preview");
          if (popup) popup.innerHTML = "✅ Popup closed with Esc key!";
          setSpecialStatus("Awesome! Esc dismissed the popup!", true);
          markCurrentSpecial(false);
          return true;
        }
        if (sk.codes.includes(e.code) && !e.repeat) {
          if (specialKb) specialKb.flashKey(e.code, "is-correct", 360);
        }
        return false;
      }
      return false;
    },

    handleKeyUp(viewName) {
      if (viewName === "learn") {
        updateLiveModifierBar();
      }
    }
  };

  window.TMLessons = TMLessons;
})(window);
