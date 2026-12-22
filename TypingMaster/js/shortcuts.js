/* ============================================================================
   Typing Master — Windows Keyboard Shortcuts Module (js/shortcuts.js)
   Covers all 10 essential Windows shortcuts with virtual keyboard combo
   highlighting, English & Marathi explanations, safe sandbox actions for
   Ctrl+C/V/X/Z/A/S/P, and honest simulations for OS-only shortcuts.
   ============================================================================ */
(function (window) {
  "use strict";

  const SHORTCUTS = [
    {
      id: "copy", keys: ["Ctrl", "C"], codes: ["ControlLeft", "KeyC"], title: "Copy",
      descEn: "Copies the selected text or item to the clipboard without removing the original.",
      descMr: "निवडलेला मजकूर किंवा फाईल न काढता तिची प्रत (Copy) क्लिपबोर्डवर जतन करते.",
      hint: "Select any words in the box below and press Ctrl + C (or click Run Simulation).",
      osOnly: false
    },
    {
      id: "paste", keys: ["Ctrl", "V"], codes: ["ControlLeft", "KeyV"], title: "Paste",
      descEn: "Places whatever you copied or cut into the cursor position.",
      descMr: "कॉपी किंवा कट केलेला मजकूर कर्सरच्या ठिकाणी पेस्ट करण्यासाठी वापरतात.",
      hint: "Copy something first, then press Ctrl + V (or click Run Simulation) to paste it!",
      osOnly: false
    },
    {
      id: "cut", keys: ["Ctrl", "X"], codes: ["ControlLeft", "KeyX"], title: "Cut",
      descEn: "Removes the selected text or item and saves it to the clipboard so you can move it.",
      descMr: "निवडलेला मजकूर तिथून काढून क्लिपबोर्डवर ठेवते (दुसरीकडे नेण्यासाठी).",
      hint: "Select text below and press Ctrl + X to cut it into the sandbox clipboard.",
      osOnly: false
    },
    {
      id: "undo", keys: ["Ctrl", "Z"], codes: ["ControlLeft", "KeyZ"], title: "Undo",
      descEn: "Reverses your last edit or mistake — your best safety net while typing!",
      descMr: "झालेली शेवटची चूक किंवा बदल रद्द करण्यासाठी (Undo) वापरतात.",
      hint: "Cut or paste some text, then press Ctrl + Z to bring it back!",
      osOnly: false
    },
    {
      id: "selectall", keys: ["Ctrl", "A"], codes: ["ControlLeft", "KeyA"], title: "Select All",
      descEn: "Selects all text inside a document, box, or all files in a folder at once.",
      descMr: "बॉक्समधील सर्व मजकूर किंवा फोल्डरमधील सर्व फाईल्स एकाच वेळी निवडते.",
      hint: "Click inside the box and press Ctrl + A to select everything!",
      osOnly: false
    },
    {
      id: "save", keys: ["Ctrl", "S"], codes: ["ControlLeft", "KeyS"], title: "Save",
      descEn: "Saves your document or project right away so you never lose your work.",
      descMr: "काम हरवू नये म्हणून फाईल किंवा मजकूर लगेच जतन (Save) करण्यासाठी वापरतात.",
      hint: "Press Ctrl + S inside the box to trigger our safe sandbox save confirmation!",
      osOnly: false
    },
    {
      id: "print", keys: ["Ctrl", "P"], codes: ["ControlLeft", "KeyP"], title: "Print",
      descEn: "Opens the Print preview dialog so you can print documents or save as PDF.",
      descMr: "दस्तऐवज प्रिंट करण्यासाठी किंवा PDF म्हणून जतन करण्यासाठी वापरतात.",
      hint: "Press Ctrl + P (or click Run Simulation) to see a mock Print Preview card!",
      osOnly: false
    },
    {
      id: "alttab", keys: ["Alt", "Tab"], codes: ["AltLeft", "Tab"], title: "Switch Windows",
      descEn: "Quickly switches between open apps on Windows. Note: Browsers cannot intercept Alt+Tab directly.",
      descMr: "उघडलेल्या अ‍ॅप्समध्ये पटकन बदलण्यासाठी वापरतात (ब्राउझरमध्ये हे फक्त सिम्युलेशन आहे).",
      hint: "Click Run Simulation below to see how Windows cycles between open windows!",
      osOnly: true
    },
    {
      id: "wind", keys: ["Win", "D"], codes: ["MetaLeft", "KeyD"], title: "Show Desktop",
      descEn: "Minimizes all windows to show the Windows desktop. Browsers cannot control the Windows desktop.",
      descMr: "सर्व विंडोज लपवून डेस्कटॉप पाहण्यासाठी वापरतात (ब्राउझरमध्ये सिम्युलेशन उपलब्ध).",
      hint: "Click Run Simulation to watch open windows minimize down to the desktop!",
      osOnly: true
    },
    {
      id: "wine", keys: ["Win", "E"], codes: ["MetaLeft", "KeyE"], title: "Open File Explorer",
      descEn: "Opens Windows File Explorer to browse Documents, Downloads, and Drives.",
      descMr: "फाईल्स व फोल्डर पाहण्यासाठी File Explorer उघडते (ब्राउझरमध्ये सिम्युलेशन).",
      hint: "Click Run Simulation to preview a mini File Explorer view!",
      osOnly: true
    }
  ];

  let kb = null;
  let activeIdx = 0;
  let clipboardText = "Typing Master Rocks!";
  let undoStack = [];
  let altTabCycle = 0;

  const el = (id) => document.getElementById(id);

  function renderList() {
    const list = el("sc-list");
    const done = TMProgress.getState().shortcutsPracticed;
    list.innerHTML = "";
    SHORTCUTS.forEach((sc, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "list-item-btn" + (idx === activeIdx ? " active" : "");
      const isDone = done.includes(sc.id);
      btn.innerHTML = `<span>${sc.keys.join(" + ")} — ${sc.title}</span><span class="done-mark">${isDone ? "✅" : "○"}</span>`;
      btn.addEventListener("click", () => {
        activeIdx = idx;
        renderDetail();
      });
      list.appendChild(btn);
    });
    el("sc-progress-badge").textContent = `${done.length} / ${SHORTCUTS.length} Practiced`;
  }

  function updateClipboardLabel() {
    const short = clipboardText.length > 26 ? clipboardText.slice(0, 26) + "…" : clipboardText;
    el("sc-clipboard-readout").textContent = `Clipboard: "${short}"`;
  }

  function markPracticed(sc, msg) {
    TMProgress.recordShortcutPracticed(sc.id);
    TMAudio.correct();
    el("sc-feedback").textContent = msg;
    el("sc-feedback").className = "feedback-line ok";
    if (kb) {
      sc.codes.forEach((c) => kb.flashKey(c, "is-correct", 420));
    }
    renderList();
  }

  function renderDetail() {
    const sc = SHORTCUTS[activeIdx];
    const visual = el("sc-combo-visual");
    visual.innerHTML = sc.keys.map((k, idx) => {
      return (idx > 0 ? `<span class="sc-plus">+</span>` : "") + `<span class="sc-big-key">${k}</span>`;
    }).join("");

    el("sc-title").textContent = `${sc.keys.join(" + ")} — ${sc.title}`;
    el("sc-desc-en").textContent = sc.descEn;
    el("sc-desc-mr").textContent = sc.descMr;
    el("sc-sandbox-hint").textContent = sc.hint;
    el("sc-os-badge").hidden = !sc.osOnly;
    el("sc-feedback").textContent = "";
    el("sc-feedback").className = "feedback-line";

    const ta = el("sc-sandbox-textarea");
    const sim = el("sc-os-sim-stage");
    ta.hidden = sc.osOnly;
    sim.hidden = !sc.osOnly;
    if (sc.osOnly) renderOsSim(sc);

    if (kb) kb.setCombo(sc.codes);
    renderList();
    updateClipboardLabel();
  }

  function renderOsSim(sc) {
    const sim = el("sc-os-sim-stage");
    if (sc.id === "alttab") {
      const names = ["📘 Notes", "🌐 Browser", "⌨️ Typing Master"];
      sim.innerHTML = `<div class="sim-windows-row">${names.map((n, i) => `<div class="sim-win-card${i === altTabCycle ? " active" : ""}">${n}</div>`).join("")}</div>`;
    } else if (sc.id === "wind") {
      sim.innerHTML = `<div style="text-align:center;font-weight:800;padding:8px">🖼️ Open windows ready — click <strong>Run Simulation</strong> to minimize them to Desktop!</div>`;
    } else if (sc.id === "wine") {
      sim.innerHTML = `<div style="text-align:center;font-weight:800;padding:8px">📁 Click <strong>Run Simulation</strong> to preview File Explorer folders.</div>`;
    }
  }

  function runSimulation() {
    const sc = SHORTCUTS[activeIdx];
    const ta = el("sc-sandbox-textarea");
    const sim = el("sc-os-sim-stage");

    if (sc.id === "copy") {
      const sel = ta.value.substring(ta.selectionStart, ta.selectionEnd);
      clipboardText = sel || ta.value.split(" ").slice(0, 3).join(" ") || "Typing Master";
      updateClipboardLabel();
      markPracticed(sc, `Copied "${clipboardText}" to sandbox clipboard!`);
    } else if (sc.id === "paste") {
      undoStack.push(ta.value);
      const pos = ta.selectionStart || ta.value.length;
      ta.value = ta.value.slice(0, pos) + " " + clipboardText + ta.value.slice(pos);
      markPracticed(sc, `Pasted "${clipboardText}" safely!`);
    } else if (sc.id === "cut") {
      undoStack.push(ta.value);
      let s = ta.selectionStart;
      let end = ta.selectionEnd;
      if (s === end) {
        s = 0;
        end = Math.min(13, ta.value.length);
      }
      clipboardText = ta.value.substring(s, end);
      ta.value = ta.value.slice(0, s) + ta.value.slice(end);
      updateClipboardLabel();
      markPracticed(sc, `Cut "${clipboardText}" — press Undo to bring it back!`);
    } else if (sc.id === "undo") {
      if (undoStack.length) {
        ta.value = undoStack.pop();
        markPracticed(sc, "Undo restored your previous text!");
      } else {
        ta.value = "Typing Master makes learning keyboard shortcuts fun and safe!";
        markPracticed(sc, "Restored original sample sentence (Undo simulation)!");
      }
    } else if (sc.id === "selectall") {
      ta.focus();
      ta.select();
      markPracticed(sc, "All text inside the sandbox is now selected!");
    } else if (sc.id === "save") {
      markPracticed(sc, "💾 Sandbox draft saved safely in memory (Ctrl+S demo)!");
    } else if (sc.id === "print") {
      markPracticed(sc, "🖨️ Mock Print Preview ready (no real print dialog forced)!");
    } else if (sc.id === "alttab") {
      altTabCycle = (altTabCycle + 1) % 3;
      renderOsSim(sc);
      markPracticed(sc, "Switched simulated active window with Alt + Tab!");
    } else if (sc.id === "wind") {
      sim.innerHTML = `<div style="text-align:center;font-weight:800;padding:14px;background:var(--blue-soft);border-radius:8px">🖥️ Showing Clean Desktop (all windows minimized in simulation)</div>`;
      markPracticed(sc, "Simulated Win + D showing your Windows desktop!");
    } else if (sc.id === "wine") {
      sim.innerHTML = `<div class="sim-windows-row"><div class="sim-win-card active">📄 Documents</div><div class="sim-win-card">⬇️ Downloads</div><div class="sim-win-card">🖼️ Pictures</div></div>`;
      markPracticed(sc, "Simulated File Explorer preview (Win + E)!");
    }
  }

  const TMShortcuts = {
    init() {
      kb = TMKeyboard.render(el("sc-keyboard-mount"), {
        onKeyPress(keyObj) {
          TMAudio.click();
          const sc = SHORTCUTS[activeIdx];
          if (sc && sc.codes.includes(keyObj.code)) {
            if (kb) kb.flashKey(keyObj.code, "is-correct", 300);
          }
        }
      });

      el("sc-run-sim-btn").addEventListener("click", runSimulation);
      renderDetail();
    },

    onViewActivated() {
      renderDetail();
    },

    handleKeyDown(e) {
      const sc = SHORTCUTS[activeIdx];
      if (!sc) return false;
      if (e.ctrlKey && !e.altKey && !e.metaKey) {
        const k = e.key.toLowerCase();
        if (sc.id === "save" && k === "s") { e.preventDefault(); runSimulation(); return true; }
        if (sc.id === "print" && k === "p") { e.preventDefault(); runSimulation(); return true; }
        if (sc.id === "selectall" && k === "a") { markPracticed(sc, "Great! You pressed Ctrl + A!"); return false; }
        if (sc.id === "copy" && k === "c") { markPracticed(sc, "Great! You pressed Ctrl + C to Copy!"); return false; }
        if (sc.id === "paste" && k === "v") { markPracticed(sc, "Great! You pressed Ctrl + V to Paste!"); return false; }
        if (sc.id === "cut" && k === "x") { markPracticed(sc, "Great! You pressed Ctrl + X to Cut!"); return false; }
        if (sc.id === "undo" && k === "z") { markPracticed(sc, "Great! You pressed Ctrl + Z to Undo!"); return false; }
      }
      return false;
    }
  };

  window.TMShortcuts = TMShortcuts;
})(window);
