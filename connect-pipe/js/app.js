/* ============================================================================
   Connect Pipe — Main Application Controller
   Wires screens, toolbar, drag-and-drop, touch pinch/pan, pipe cutting,
   valves, bridge mode, undo/redo, hints, water-flow animation, and modals.
   ============================================================================ */
(function (root) {
  "use strict";

  const S = root.ConnectPipeStorage;
  const A = root.ConnectPipeAudio;
  const C = root.ConnectPipeCatalog;
  const N = root.ConnectPipeNetwork;
  const L = root.ConnectPipeLevels;
  const R = root.ConnectPipeRenderer;

  // Compact inline SVG icons for every component in the bottom toolbar
  function compIconSvg(id) {
    const k = 'stroke="#1d2b53" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
    switch (id) {
      case "straight_cold": return `<svg viewBox="0 0 36 28"><rect x="2" y="9" width="32" height="10" rx="2" fill="#1e78d6" ${k}/><line x1="4" y1="12" x2="32" y2="12" stroke="#93c5fd" stroke-width="2"/></svg>`;
      case "straight_hot": return `<svg viewBox="0 0 36 28"><rect x="2" y="9" width="32" height="10" rx="2" fill="#dc3c2f" ${k}/><line x1="4" y1="12" x2="32" y2="12" stroke="#fca5a5" stroke-width="2"/></svg>`;
      case "straight_drain": return `<svg viewBox="0 0 36 28"><rect x="2" y="9" width="32" height="10" rx="2" fill="#687687" ${k}/><line x1="4" y1="12" x2="32" y2="12" stroke="#cbd5e1" stroke-width="2"/></svg>`;
      case "short_pipe": return `<svg viewBox="0 0 36 28"><rect x="9" y="9" width="18" height="10" rx="2" fill="#5e7a96" ${k}/><rect x="7" y="7" width="4" height="14" rx="1" fill="#d9a13b" stroke="#1d2b53" stroke-width="1.5"/><rect x="25" y="7" width="4" height="14" rx="1" fill="#d9a13b" stroke="#1d2b53" stroke-width="1.5"/></svg>`;
      case "long_pipe": return `<svg viewBox="0 0 36 28"><rect x="1" y="10" width="34" height="8" rx="1" fill="#5e7a96" ${k}/><line x1="12" y1="10" x2="12" y2="18" stroke="#1d2b53" stroke-width="1.5"/><line x1="24" y1="10" x2="24" y2="18" stroke="#1d2b53" stroke-width="1.5"/></svg>`;
      case "adjustable_pipe": return `<svg viewBox="0 0 36 28"><rect x="2" y="9" width="32" height="10" rx="2" fill="#5e7a96" ${k}/><rect x="13" y="6" width="10" height="16" rx="2" fill="#f2cf7e" stroke="#1d2b53" stroke-width="1.8"/></svg>`;
      case "flex_pipe": return `<svg viewBox="0 0 36 28"><path d="M18 3 Q18 14 33 14" fill="none" stroke="#1d2b53" stroke-width="12" stroke-linecap="round"/><path d="M18 3 Q18 14 33 14" fill="none" stroke="#5e7a96" stroke-width="8" stroke-linecap="round"/><path d="M18 3 Q18 14 33 14" fill="none" stroke="#e2e8f0" stroke-width="4" stroke-dasharray="3 3" stroke-linecap="round"/></svg>`;
      case "elbow_90": return `<svg viewBox="0 0 36 28"><path d="M18 25 V14 H33" fill="none" stroke="#1d2b53" stroke-width="13" stroke-linejoin="round"/><path d="M18 25 V14 H33" fill="none" stroke="#5e7a96" stroke-width="8.5" stroke-linejoin="round"/><circle cx="18" cy="14" r="5" fill="#d9a13b" stroke="#1d2b53" stroke-width="1.5"/></svg>`;
      case "elbow_45": return `<svg viewBox="0 0 36 28"><path d="M18 26 V19 L25 12 H33" fill="none" stroke="#1d2b53" stroke-width="12" stroke-linejoin="round"/><path d="M18 26 V19 L25 12 H33" fill="none" stroke="#5e7a96" stroke-width="7.5" stroke-linejoin="round"/><circle cx="21" cy="15" r="4" fill="#f2cf7e" stroke="#1d2b53" stroke-width="1.4"/></svg>`;
      case "t_joint": return `<svg viewBox="0 0 36 28"><path d="M3 11 H33 M18 11 V26" fill="none" stroke="#1d2b53" stroke-width="12"/><path d="M3 11 H33 M18 11 V26" fill="none" stroke="#5e7a96" stroke-width="7.5"/><circle cx="18" cy="11" r="6" fill="#d9a13b" stroke="#1d2b53" stroke-width="1.8"/></svg>`;
      case "cross_joint": return `<svg viewBox="0 0 36 28"><path d="M3 14 H33 M18 2 V26" fill="none" stroke="#1d2b53" stroke-width="11"/><path d="M3 14 H33 M18 2 V26" fill="none" stroke="#5e7a96" stroke-width="7"/><rect x="11" y="7" width="14" height="14" rx="3" fill="#d9a13b" stroke="#1d2b53" stroke-width="1.8"/></svg>`;
      case "straight_connector": return `<svg viewBox="0 0 36 28"><rect x="2" y="10" width="32" height="8" fill="#5e7a96" ${k}/><rect x="12" y="6" width="12" height="16" rx="2" fill="#d9a13b" stroke="#1d2b53" stroke-width="1.8"/></svg>`;
      case "reducer": return `<svg viewBox="0 0 36 28"><polygon points="4,6 32,10 32,18 4,22" fill="#f2cf7e" stroke="#1d2b53" stroke-width="2" stroke-linejoin="round"/></svg>`;
      case "cap": return `<svg viewBox="0 0 36 28"><rect x="2" y="10" width="18" height="8" fill="#5e7a96" ${k}/><circle cx="22" cy="14" r="8" fill="#9d6e1d" stroke="#1d2b53" stroke-width="2"/><circle cx="22" cy="14" r="4" fill="#f2cf7e"/></svg>`;
      case "end_connector": return `<svg viewBox="0 0 36 28"><rect x="2" y="10" width="32" height="8" fill="#5e7a96" ${k}/><rect x="13" y="6" width="10" height="16" rx="2" fill="#94a3b8" stroke="#1d2b53" stroke-width="1.8"/></svg>`;
      case "valve": return `<svg viewBox="0 0 36 28"><rect x="2" y="11" width="32" height="6" fill="#5e7a96" ${k}/><circle cx="18" cy="14" r="7" fill="#dcfce7" stroke="#1d2b53" stroke-width="1.8"/><rect x="8" y="11.5" width="20" height="5" rx="2" fill="#16a34a" stroke="#1d2b53" stroke-width="1.4"/></svg>`;
      case "stopcock": return `<svg viewBox="0 0 36 28"><rect x="2" y="11" width="32" height="6" fill="#5e7a96" ${k}/><circle cx="18" cy="14" r="6" fill="#fee2e2" stroke="#1d2b53" stroke-width="1.8"/><rect x="15.5" y="4" width="5" height="20" rx="2" fill="#dc2626" stroke="#1d2b53" stroke-width="1.4"/></svg>`;
      case "pump": return `<svg viewBox="0 0 36 28"><rect x="2" y="11" width="32" height="6" fill="#1e78d6" ${k}/><circle cx="18" cy="14" r="9" fill="#1e6fa8" stroke="#1d2b53" stroke-width="2"/><circle cx="18" cy="14" r="5" fill="#e6f4ff" stroke="#1d2b53" stroke-width="1.3"/></svg>`;
      case "filter": return `<svg viewBox="0 0 36 28"><rect x="2" y="11" width="32" height="6" fill="#1e78d6" ${k}/><rect x="11" y="4" width="14" height="20" rx="3" fill="#bae6fd" stroke="#0b5cab" stroke-width="2"/><rect x="10" y="3" width="16" height="5" rx="2" fill="#1d4ed8"/></svg>`;
      case "meter": return `<svg viewBox="0 0 36 28"><rect x="2" y="11" width="32" height="6" fill="#5e7a96" ${k}/><circle cx="18" cy="14" r="9" fill="#fff" stroke="#1d2b53" stroke-width="2"/><line x1="18" y1="14" x2="22" y2="9" stroke="#dc2626" stroke-width="2" stroke-linecap="round"/></svg>`;
      case "regulator": return `<svg viewBox="0 0 36 28"><rect x="2" y="13" width="32" height="6" fill="#5e7a96" ${k}/><path d="M10 14 A8 8 0 0 1 26 14 Z" fill="#d9a13b" stroke="#1d2b53" stroke-width="1.8"/><circle cx="18" cy="16" r="3" fill="#22c55e" stroke="#1d2b53" stroke-width="1.2"/></svg>`;
      case "splitter": return `<svg viewBox="0 0 36 28"><path d="M3 14 H33 M18 2 V26" fill="none" stroke="#1d2b53" stroke-width="10"/><rect x="10" y="6" width="16" height="16" rx="4" fill="#2b6cb0" stroke="#1d2b53" stroke-width="1.8"/><circle cx="18" cy="14" r="4" fill="#f2cf7e"/></svg>`;
      case "geyser": return `<svg viewBox="0 0 36 28"><line x1="2" y1="14" x2="10" y2="14" stroke="#1e78d6" stroke-width="5"/><line x1="26" y1="14" x2="34" y2="14" stroke="#dc3c2f" stroke-width="5"/><rect x="9" y="3" width="18" height="22" rx="4" fill="#fff7ed" stroke="#1d2b53" stroke-width="2"/><path d="M14 15 Q18 9 22 15" fill="none" stroke="#ef4444" stroke-width="2.2"/></svg>`;
      default: return `<svg viewBox="0 0 36 28"><rect x="4" y="9" width="28" height="10" rx="2" fill="#5e7a96" ${k}/></svg>`;
    }
  }

  // DOM helper
  const $ = (id) => document.getElementById(id);

  // Elements
  const screenMenu = $("screen-menu");
  const screenLevels = $("screen-levels");
  const screenGame = $("screen-game");
  const canvas = $("pipe-canvas");
  const renderer = R.createRenderer(canvas);

  const hudLevelNum = $("hud-level-num");
  const hudEnvName = $("hud-env-name");
  const hudProgress = $("hud-progress");
  const statusBanner = $("status-banner");
  const statusText = $("status-text");
  const paletteScroll = $("palette-scroll");
  const dragPill = $("drag-pill");

  const btnStartFlow = $("btn-start-flow");
  const btnStartFlowLabel = $("btn-start-flow-label");
  const btnFlowPause = $("btn-flow-pause");
  const btnFlowReset = $("btn-flow-reset");
  const btnFlowStop = $("btn-flow-stop");
  const btnUndo = $("btn-undo");
  const btnRedo = $("btn-redo");

  // App state
  let currentLevel = L.getLevel(1);
  let fixedComponents = [];
  let playerComponents = [];
  let undoStack = [];
  let redoStack = [];
  let idCounter = 1;

  // Tool & interaction state
  let activeCategory = "all";
  let activeTool = "place"; // "place" | "move" | "cut" | "delete"
  let activePartType = "straight_cold";
  let activeRotation = 0;
  let selectedId = null;
  let hoverCell = null;
  let hintObj = null;
  let activeEnvTab = 1;

  // Drag / Move / Resize / Pinch state
  let draggingComp = null; // existing component being moved
  let dragStartPos = null; // { x, y }
  let dragSnapshot = null; // undo snapshot before move/resize
  let resizingPipe = null; // adjustable pipe being resized
  let paletteDrag = null;  // toolbar drag-to-grid item type
  let activePointers = new Map();
  let lastPinchDist = 0;
  let lastPanCenter = null;

  // Water flow simulation state
  let simActive = false;
  let simPaused = false;
  let simResult = null;
  let simStep = 0;
  let simCompleteTriggered = false;
  let simWinTimer = null;
  let rafId = 0;
  let lastFrameTime = 0;
  let announcedDrops = new Set();

  function nextId(prefix) {
    return (prefix || "u") + "_" + (idCounter++);
  }

  function getAllComponents() {
    // Allow player valve override of fixed valves cleanly
    return fixedComponents.concat(playerComponents);
  }

  function setStatus(text, tone) {
    statusText.textContent = text;
    statusBanner.className = "status-banner" + (tone ? " " + tone : "");
    const sr = $("sr-status");
    if (sr) sr.textContent = text;
  }

  function pushUndo() {
    const snap = JSON.stringify({
      player: playerComponents,
      fixedValves: fixedComponents.filter((c) => N.isValveComponent(c)).map((c) => ({ id: c.id, open: c.open }))
    });
    if (undoStack.length && undoStack[undoStack.length - 1] === snap) return;
    undoStack.push(snap);
    if (undoStack.length > 60) undoStack.shift();
    redoStack = [];
    updateUndoButtons();
  }

  function restoreSnap(snapStr) {
    const data = JSON.parse(snapStr);
    playerComponents = data.player.map(N.cloneComponent);
    if (Array.isArray(data.fixedValves)) {
      data.fixedValves.forEach((fv) => {
        const target = fixedComponents.find((c) => c.id === fv.id);
        if (target) target.open = fv.open;
      });
    }
    selectedId = null;
    hintObj = null;
    stopSimulation(true);
    updateInspection();
  }

  function undo() {
    if (!undoStack.length) return;
    const cur = JSON.stringify({
      player: playerComponents,
      fixedValves: fixedComponents.filter((c) => N.isValveComponent(c)).map((c) => ({ id: c.id, open: c.open }))
    });
    redoStack.push(cur);
    restoreSnap(undoStack.pop());
    updateUndoButtons();
    A.playRotate();
    setStatus("Undid last change.", "");
  }

  function redo() {
    if (!redoStack.length) return;
    const cur = JSON.stringify({
      player: playerComponents,
      fixedValves: fixedComponents.filter((c) => N.isValveComponent(c)).map((c) => ({ id: c.id, open: c.open }))
    });
    undoStack.push(cur);
    restoreSnap(redoStack.pop());
    updateUndoButtons();
    A.playRotate();
    setStatus("Redid change.", "");
  }

  function updateUndoButtons() {
    btnUndo.disabled = undoStack.length === 0;
    btnRedo.disabled = redoStack.length === 0;
  }

  // Live editing inspection
  let inspection = null;
  function updateInspection() {
    const all = getAllComponents();
    inspection = N.inspectConnections(currentLevel.cols, currentLevel.rows, all);
    // Compute quick progress count for top chip without running full animation
    const dryCheck = N.simulateFlow(currentLevel.cols, currentLevel.rows, all);
    hudProgress.textContent = `${dryCheck.satisfiedCount}/${dryCheck.totalAppliances}`;
    hudProgress.classList.toggle("done", dryCheck.success);
  }

  // ------------------------------------------------------------------
  // Screen Navigation & Modals
  // ------------------------------------------------------------------
  function showScreen(name) {
    [screenMenu, screenLevels, screenGame].forEach((s) => s.classList.remove("active"));
    if (name === "menu") {
      screenMenu.classList.add("active");
      updateMenuUI();
    } else if (name === "levels") {
      screenLevels.classList.add("active");
      renderEnvTabs();
      renderLevelGrid();
    } else {
      screenGame.classList.add("active");
      requestAnimationFrame(() => {
        renderer.resize();
        renderer.fitGrid(currentLevel.cols, currentLevel.rows);
      });
    }
  }

  function openModal(id) {
    const el = $(id);
    if (!el) return;
    el.hidden = false;
  }

  function closeModal(id) {
    const el = $(id);
    if (!el) return;
    el.hidden = true;
  }

  function closeAllModals() {
    ["modal-howto", "modal-settings", "modal-pause", "modal-win"].forEach(closeModal);
  }

  function updateMenuUI() {
    const done = S.getCompletedCount();
    const nextLvl = S.getNextPlayableLevel();
    $("menu-progress-pill").textContent = `${done} / ${L.TOTAL_LEVELS} Completed`;
    $("btn-play-label").textContent = done >= L.TOTAL_LEVELS ? "Replay Level " + nextLvl : "Play Level " + nextLvl;
    syncSoundButtons();
  }

  function syncSoundButtons() {
    const on = S.getSettings().soundEnabled;
    A.setEnabled(on);
    ["btn-menu-sound", "btn-game-sound"].forEach((id) => {
      const btn = $(id);
      if (btn) btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
    const cb = $("set-sound");
    if (cb) cb.checked = on;
  }

  // ------------------------------------------------------------------
  // Level Select Rendering
  // ------------------------------------------------------------------
  function renderEnvTabs() {
    const tabs = $("env-tabs");
    tabs.innerHTML = "";
    C.ENVIRONMENTS.forEach((env) => {
      const done = L.getLevelsByEnv(env.id).filter((lv) => S.isLevelCompleted(lv.id)).length;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "env-tab" + (activeEnvTab === env.id ? " active" : "");
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", activeEnvTab === env.id ? "true" : "false");
      btn.textContent = `${env.icon} ${env.shortName} (${done}/10)`;
      btn.addEventListener("click", () => {
        activeEnvTab = env.id;
        renderEnvTabs();
        renderLevelGrid();
      });
      tabs.appendChild(btn);
    });
  }

  function renderLevelGrid() {
    const grid = $("levels-grid");
    grid.innerHTML = "";
    $("levels-progress-text").textContent = `${S.getCompletedCount()} / ${L.TOTAL_LEVELS} Done`;
    const list = L.getLevelsByEnv(activeEnvTab);
    const st = S.getState();

    list.forEach((lv) => {
      const unlocked = S.isLevelUnlocked(lv.id);
      const completed = S.isLevelCompleted(lv.id);
      const best = st.bestParts[String(lv.id)];

      const card = document.createElement("button");
      card.type = "button";
      card.className = "lvl-card" + (completed ? " completed" : !unlocked ? " locked" : "");
      card.disabled = !unlocked;
      card.innerHTML = `
        <span class="lvl-num">${lv.id}</span>
        <span class="lvl-name">${lv.title}</span>
        <span class="lvl-status">${completed ? "✓ " + (best ? best + " parts" : "Done") : unlocked ? "Play" : "🔒 Locked"}</span>
      `;
      if (unlocked) {
        card.addEventListener("click", () => {
          A.unlock();
          loadLevel(lv.id);
        });
      }
      grid.appendChild(card);
    });
  }

  // ------------------------------------------------------------------
  // Component Toolbar Rendering
  // ------------------------------------------------------------------
  function renderPalette() {
    paletteScroll.innerHTML = "";
    const recs = new Set(currentLevel ? currentLevel.recommended || [] : []);
    let items = C.PLACEABLE.filter((p) => activeCategory === "all" || p.category === activeCategory);
    // Bubble recommended items gently to the front for beginners!
    items = items.slice().sort((a, b) => {
      const ra = recs.has(a.id) ? 0 : 1;
      const rb = recs.has(b.id) ? 0 : 1;
      return ra - rb;
    });

    items.forEach((item) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className =
        "comp-item" +
        (activeTool === "place" && activePartType === item.id ? " selected" : "") +
        (recs.has(item.id) ? " recommended" : "");
      btn.setAttribute("data-part-id", item.id);
      btn.setAttribute("title", item.description);
      btn.innerHTML = `${compIconSvg(item.id)}<span>${item.shortName}</span>`;

      // Click / Tap to select
      btn.addEventListener("click", () => {
        A.unlock();
        activePartType = item.id;
        setTool("place");
        renderPalette();
        setStatus(item.description, "");
      });

      // Desktop drag-from-toolbar support
      btn.addEventListener("pointerdown", (e) => {
        if (e.pointerType !== "mouse" || e.button !== 0) return;
        paletteDrag = { type: item.id, startX: e.clientX, startY: e.clientY, started: false };
      });

      paletteScroll.appendChild(btn);
    });
  }

  function setTool(tool) {
    activeTool = tool;
    ["move", "cut", "delete"].forEach((t) => {
      const btn = $("tool-" + t);
      if (btn) {
        btn.classList.toggle("active", tool === t);
        btn.setAttribute("aria-pressed", tool === t ? "true" : "false");
      }
    });
    if (tool !== "place") {
      document.querySelectorAll(".comp-item.selected").forEach((el) => el.classList.remove("selected"));
    }
    if (tool === "cut") {
      setStatus("CUT PIPE: Tap any red scissors line on a multi-cell pipe to split it.", "warn");
    } else if (tool === "delete") {
      setStatus("DELETE MODE: Tap any placed pipe or joint to remove it.", "warn");
    } else if (tool === "move") {
      setStatus("MOVE: Drag parts to reposition. Tap Valves to open/close or Cross Joints for Bridge Mode.", "");
    }
    canvas.style.cursor = tool === "cut" ? "crosshair" : tool === "delete" ? "not-allowed" : tool === "move" ? "grab" : "pointer";
  }

  // ------------------------------------------------------------------
  // Level Loading
  // ------------------------------------------------------------------
  function loadLevel(num) {
    closeAllModals();
    currentLevel = L.getLevel(num);
    activeEnvTab = currentLevel.environment;
    fixedComponents = currentLevel.fixed.map(N.cloneComponent);
    playerComponents = [];
    undoStack = [];
    redoStack = [];
    selectedId = null;
    hintObj = null;
    activeRotation = 0;

    // Pick smart initial part
    if (currentLevel.recommended && currentLevel.recommended.length) {
      const firstRec = currentLevel.recommended.find((r) => C.PLACEABLE_MAP[r]);
      if (firstRec) activePartType = firstRec;
    }
    setTool("place");
    stopSimulation(true);
    renderer.clearParticles();

    hudLevelNum.textContent = `Lv ${currentLevel.id}`;
    hudEnvName.textContent = currentLevel.envName;
    S.setLastPlayedLevel(currentLevel.id);

    updateUndoButtons();
    updateInspection();
    renderPalette();

    const tipsOn = S.getSettings().showTips;
    setStatus(tipsOn && currentLevel.tip ? currentLevel.tip : currentLevel.objective, "");

    showScreen("game");
    requestAnimationFrame(() => {
      renderer.resize();
      renderer.fitGrid(currentLevel.cols, currentLevel.rows);
    });
  }

  function restartLevel() {
    A.unlock();
    loadLevel(currentLevel.id);
    A.playRotate();
  }

  // ------------------------------------------------------------------
  // Component Placement, Cutting, Rotating, Toggling, Deleting
  // ------------------------------------------------------------------
  function createComponentInstance(typeId, x, y, rotation) {
    const def = C.getPlaceable(typeId);
    if (!def) return null;
    const base = {
      id: nextId(def.kind === "pipe" ? "p" : "f"),
      role: def.kind === "geyser" ? "geyser" : "part",
      type: def.id,
      lineType: def.lineType || "auto",
      x,
      y,
      rotation: ((Math.round(rotation || 0) % 4) + 4) % 4,
      fixed: false
    };
    if (def.kind === "pipe") {
      base.length = def.defaultLength || 1;
    }
    if (def.isValve) {
      base.open = true;
    }
    if (def.supportsBridge) {
      base.bridgeMode = false;
    }
    if (def.isGeyser) {
      base.coldPort = C.rotateDir("W", base.rotation);
      base.hotPort = C.rotateDir("E", base.rotation);
    }
    return base;
  }

  function findComponentAt(gx, gy) {
    const all = getAllComponents();
    // Search player items first so editable items take priority
    for (let i = playerComponents.length - 1; i >= 0; i--) {
      const c = playerComponents[i];
      if (N.getOccupiedCells(c).some((ci) => ci.x === gx && ci.y === gy)) return c;
    }
    for (let i = fixedComponents.length - 1; i >= 0; i--) {
      const c = fixedComponents[i];
      if (N.getOccupiedCells(c).some((ci) => ci.x === gx && ci.y === gy)) return c;
    }
    return null;
  }

  function placePartAt(gx, gy, typeId, rotation) {
    const def = C.getPlaceable(typeId);
    if (!def) return false;
    const cand = createComponentInstance(typeId, gx, gy, rotation);
    if (!cand) return false;

    const all = getAllComponents();
    // If placing a multi-cell pipe slightly overflows or bumps a wall, auto-trim length down to fit comfortably!
    if (def.kind === "pipe" && !N.canPlace(currentLevel.cols, currentLevel.rows, all, cand)) {
      while (cand.length > 1) {
        cand.length -= 1;
        if (N.canPlace(currentLevel.cols, currentLevel.rows, all, cand)) break;
      }
      if (cand.length === 1 && cand.lineType === "auto") cand.type = "short_pipe";
    }

    if (!N.canPlace(currentLevel.cols, currentLevel.rows, all, cand)) {
      // Friendly check: maybe they tapped a valve/cross joint already there?
      const hit = findComponentAt(gx, gy);
      if (hit && N.isValveComponent(hit)) {
        toggleValve(hit);
        return true;
      }
      if (hit && hit.type === "cross_joint" && !hit.fixed) {
        toggleBridge(hit);
        return true;
      }
      A.playError();
      setStatus("Space blocked! Move or pick an empty grid cell.", "warn");
      return false;
    }

    pushUndo();
    playerComponents.push(cand);
    selectedId = cand.id;
    hintObj = null;
    stopSimulation(true);
    updateInspection();

    // Play snap chime if it connected to something!
    const hasConn = inspection.connectedEdges.some((e) => {
      const cells = N.getOccupiedCells(cand);
      return cells.some((ci) => (e.x1 === ci.x && e.y1 === ci.y) || (e.x2 === ci.x && e.y2 === ci.y));
    });
    if (hasConn) A.playConnect();
    else A.playPlace();

    if (inspection.mismatches.length > 0) {
      setStatus("Heads up: Hot & Cold or Drain pipe mismatch detected (red dot)!", "err");
    } else if (def.supportsBridge) {
      setStatus("Cross Joint placed! Tap it in Move mode to toggle Crossover Bridge mode.", "");
    } else {
      setStatus(`${def.name} placed.`, "");
    }
    return true;
  }

  function toggleValve(comp) {
    pushUndo();
    comp.open = comp.open === false ? true : false;
    A.playValve(comp.open);
    stopSimulation(true);
    updateInspection();
    setStatus(comp.open ? "Valve OPEN — water can flow through." : "Valve CLOSED — flow blocked.", comp.open ? "ok" : "warn");
  }

  function toggleBridge(comp) {
    pushUndo();
    comp.bridgeMode = !comp.bridgeMode;
    A.playConnect();
    stopSimulation(true);
    updateInspection();
    setStatus(
      comp.bridgeMode
        ? "Bridge Mode ON — N↔S and E↔W pipes now cross without mixing!"
        : "Standard 4-Way Cross Joint active.",
      "ok"
    );
  }

  function rotateSelectedOrActive() {
    A.unlock();
    const sel = playerComponents.find((c) => c.id === selectedId);
    if (sel && !sel.fixed) {
      const nextRot = ((sel.rotation || 0) + 1) % 4;
      const test = N.cloneComponent(sel);
      test.rotation = nextRot;
      if (N.isGeyserComponent(test)) {
        test.coldPort = C.rotateDir("W", nextRot);
        test.hotPort = C.rotateDir("E", nextRot);
      }
      if (N.canPlace(currentLevel.cols, currentLevel.rows, getAllComponents(), test, sel.id)) {
        pushUndo();
        sel.rotation = nextRot;
        if (N.isGeyserComponent(sel)) {
          sel.coldPort = test.coldPort;
          sel.hotPort = test.hotPort;
        }
        stopSimulation(true);
        updateInspection();
        A.playRotate();
        setStatus("Rotated component.", "");
        return;
      } else {
        A.playError();
        setStatus("Not enough room to rotate there.", "warn");
        return;
      }
    }
    activeRotation = (activeRotation + 1) % 4;
    A.playRotate();
    const label = activeRotation % 2 === 1 ? "Vertical / " + activeRotation * 90 + "°" : "Horizontal / " + activeRotation * 90 + "°";
    setStatus(`Next placement rotated: ${label}`, "");
  }

  function deleteComponent(comp) {
    if (!comp || comp.fixed) {
      A.playError();
      setStatus("Fixed fixtures cannot be deleted.", "warn");
      return;
    }
    const idx = playerComponents.indexOf(comp);
    if (idx === -1) return;
    pushUndo();
    playerComponents.splice(idx, 1);
    if (selectedId === comp.id) selectedId = null;
    hintObj = null;
    stopSimulation(true);
    updateInspection();
    A.playDelete();
    setStatus("Component removed.", "");
  }

  function tryCutAt(fx, fy) {
    const gx = Math.floor(fx);
    const gy = Math.floor(fy);
    const hit = findComponentAt(gx, gy);
    if (!hit || hit.fixed || !N.isPipeComponent(hit)) {
      setStatus("Tap a dotted scissors line on an editable pipe (length ≥ 2) to cut.", "warn");
      A.playError();
      return;
    }
    const len = Math.max(1, Math.floor(hit.length || 1));
    if (len < 2) {
      setStatus("This pipe is already 1 cell long! Use Delete to remove it.", "warn");
      A.playError();
      return;
    }
    const vertical = ((hit.rotation || 0) % 2) === 1;
    // Choose nearest interior boundary index k in [1..len-1]
    const rawPos = vertical ? fy - hit.y : fx - hit.x;
    const cutIdx = Math.max(1, Math.min(len - 1, Math.round(rawPos)));
    const result = N.cutPipe(hit, cutIdx, (suf) => nextId("cut_" + suf));
    if (!result) return;

    pushUndo();
    const idx = playerComponents.indexOf(hit);
    playerComponents.splice(idx, 1, result.partA, result.partB);
    selectedId = result.partA.id;
    stopSimulation(true);
    updateInspection();
    A.playCut();
    setStatus(`Pipe cut into ${result.partA.length}u and ${result.partB.length}u sections!`, "ok");
  }

  function showHint() {
    A.unlock();
    const hint = N.computeHint(currentLevel, getAllComponents());
    hintObj = hint;
    A.playHint();
    if (!hint) {
      setStatus("Keep connecting the source to every required appliance!", "hint");
      return;
    }
    if (hint.kind === "place" && C.PLACEABLE_MAP[hint.type]) {
      // Gently pre-select the suggested tool & rotation so player learns smoothly!
      activePartType = hint.type;
      activeRotation = hint.rotation || 0;
      setTool("place");
      renderPalette();
    }
    setStatus("💡 Hint: " + hint.message, "hint");
  }

  // ------------------------------------------------------------------
  // Water Flow Simulation Controls
  // ------------------------------------------------------------------
  function startOrToggleFlow() {
    A.unlock();
    if (simActive) {
      // Toggle pause/resume
      simPaused = !simPaused;
      btnFlowPause.textContent = simPaused ? "▶" : "⏸";
      setStatus(simPaused ? "Water flow paused." : "Water flowing...", "");
      return;
    }

    stopSimulation(true);
    hintObj = null;
    simResult = N.simulateFlow(currentLevel.cols, currentLevel.rows, getAllComponents());
    simActive = true;
    simPaused = false;
    simStep = 0;
    simCompleteTriggered = false;
    announcedDrops = new Set();

    btnStartFlow.hidden = true;
    btnFlowPause.hidden = false;
    btnFlowReset.hidden = false;
    btnFlowStop.hidden = false;
    btnFlowPause.textContent = "⏸";

    A.playFlowStart();
    setStatus("💧 Water flowing through your pipe network...", "");
  }

  function resetFlow() {
    if (!simActive) return;
    simStep = 0;
    simPaused = false;
    simCompleteTriggered = false;
    announcedDrops = new Set();
    renderer.clearParticles();
    btnFlowPause.textContent = "⏸";
    A.playFlowStart();
    setStatus("Resetting water flow...", "");
  }

  function stopSimulation(silent) {
    if (simWinTimer) {
      clearTimeout(simWinTimer);
      simWinTimer = null;
    }
    simActive = false;
    simPaused = false;
    simResult = null;
    simStep = 0;
    simCompleteTriggered = false;
    announcedDrops = new Set();

    btnStartFlow.hidden = false;
    btnFlowPause.hidden = true;
    btnFlowReset.hidden = true;
    btnFlowStop.hidden = true;

    if (!silent) {
      updateInspection();
      setStatus("Simulation stopped. Edit pipes and try again!", "");
    }
  }

  function evaluateFlowOutcome() {
    if (!simResult || simCompleteTriggered) return;
    simCompleteTriggered = true;

    if (simResult.success) {
      const partsUsed = playerComponents.length;
      const firstClear = S.markLevelComplete(currentLevel.id, partsUsed);
      const best = S.getState().bestParts[String(currentLevel.id)] || partsUsed;
      renderer.spawnCelebration(currentLevel.cols, currentLevel.rows);
      A.playWin();
      setStatus("Level Complete! Every appliance received water with zero leaks!", "ok");
      hudProgress.textContent = `${simResult.satisfiedCount}/${simResult.totalAppliances}`;
      hudProgress.classList.add("done");

      simWinTimer = setTimeout(() => {
        $("win-title").textContent = currentLevel.id === L.TOTAL_LEVELS ? "Master Plumber!" : "Level Complete!";
        $("win-subtitle").textContent = firstClear
          ? "Awesome plumbing! Zero leaks and every appliance is happy."
          : "Great run! Every connection works perfectly.";
        $("win-level").textContent = `${currentLevel.id} / ${L.TOTAL_LEVELS}`;
        $("win-parts").textContent = String(partsUsed);
        $("win-best").textContent = String(best);
        $("btn-win-next").textContent = currentLevel.id < L.TOTAL_LEVELS ? "Next Level ▶" : "All Levels";
        openModal("modal-win");
      }, 650);
    } else if (simResult.mismatches.length > 0) {
      A.playLeak();
      setStatus(simResult.mismatches[0].reason, "err");
    } else if (simResult.leaks.length > 0) {
      A.playLeak();
      setStatus(`Found ${simResult.leaks.length} leak${simResult.leaks.length > 1 ? "s" : ""}! Connect open ends or add a Pipe Cap.`, "err");
    } else if (simResult.valveBlocked.length > 0) {
      A.playError();
      setStatus("Water stopped at a CLOSED valve! Stop flow & tap the valve to open it.", "warn");
    } else {
      const unsat = simResult.appliances.find((a) => !a.satisfied);
      A.playError();
      if (unsat && unsat.requireFilter && unsat.receivedType === unsat.requiredType && !unsat.filtered) {
        setStatus(`${unsat.label} needs a WATER FILTER upstream!`, "warn");
      } else if (unsat) {
        setStatus(`${unsat.label} isn't receiving ${unsat.requiredType} water yet. (${simResult.satisfiedCount}/${simResult.totalAppliances})`, "warn");
      } else {
        setStatus("Check disconnected pipes and press START WATER FLOW again.", "warn");
      }
    }
  }

  // ------------------------------------------------------------------
  // Pointer / Touch / Pinch / Drag-and-Drop Handlers
  // ------------------------------------------------------------------
  function canvasPoint(e) {
    const r = canvas.getBoundingClientRect();
    return { sx: e.clientX - r.left, sy: e.clientY - r.top };
  }

  function isTipHandleHit(pipe, fx, fy) {
    if (!pipe || pipe.fixed || pipe.type !== "adjustable_pipe") return false;
    const vert = ((pipe.rotation || 0) % 2) === 1;
    const len = pipe.length || 1;
    const tipX = vert ? pipe.x + 0.5 : pipe.x + len;
    const tipY = vert ? pipe.y + len : pipe.y + 0.5;
    return Math.hypot(fx - tipX, fy - tipY) < 0.48;
  }

  canvas.addEventListener("pointerdown", (e) => {
    A.unlock();
    if (e.button === 2) {
      // Right-click deletes immediately on desktop!
      const pt = canvasPoint(e);
      const g = renderer.screenToGrid(pt.sx, pt.sy);
      const hit = findComponentAt(g.x, g.y);
      if (hit && !hit.fixed) deleteComponent(hit);
      return;
    }

    canvas.setPointerCapture(e.pointerId);
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    // Multi-touch pinch/pan start
    if (activePointers.size === 2) {
      const pts = Array.from(activePointers.values());
      lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      lastPanCenter = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      draggingComp = null;
      resizingPipe = null;
      return;
    }

    const pt = canvasPoint(e);
    const g = renderer.screenToGrid(pt.sx, pt.sy);
    if (g.x < 0 || g.y < 0 || g.x >= currentLevel.cols || g.y >= currentLevel.rows) return;

    // Middle mouse button pans
    if (e.button === 1) {
      lastPanCenter = { x: e.clientX, y: e.clientY };
      return;
    }

    const hit = findComponentAt(g.x, g.y);

    if (activeTool === "cut") {
      tryCutAt(g.fx, g.fy);
      return;
    }

    if (activeTool === "delete") {
      if (hit) deleteComponent(hit);
      return;
    }

    // Check adjustable pipe resize handle first
    if (hit && hit.id === selectedId && isTipHandleHit(hit, g.fx, g.fy)) {
      resizingPipe = hit;
      dragSnapshot = JSON.stringify({
        player: playerComponents,
        fixedValves: fixedComponents.filter((c) => N.isValveComponent(c)).map((c) => ({ id: c.id, open: c.open }))
      });
      return;
    }

    if (activeTool === "move") {
      if (hit) {
        selectedId = hit.id;
        // Start potential drag or click-toggle
        dragStartPos = { gx: g.x, gy: g.y, sx: e.clientX, sy: e.clientY, moved: false };
        if (!hit.fixed) {
          draggingComp = hit;
          dragSnapshot = JSON.stringify({
            player: playerComponents,
            fixedValves: fixedComponents.filter((c) => N.isValveComponent(c)).map((c) => ({ id: c.id, open: c.open }))
          });
        } else if (N.isValveComponent(hit)) {
          toggleValve(hit);
        }
      } else {
        selectedId = null;
      }
      return;
    }

    // PLACE mode:
    if (hit) {
      selectedId = hit.id;
      if (N.isValveComponent(hit)) {
        toggleValve(hit);
        return;
      }
      if (hit.type === "cross_joint" && !hit.fixed) {
        toggleBridge(hit);
        return;
      }
      if (!hit.fixed) {
        // Allow quick drag-to-move even in place mode!
        draggingComp = hit;
        dragStartPos = { gx: g.x, gy: g.y, sx: e.clientX, sy: e.clientY, moved: false };
        dragSnapshot = JSON.stringify({
          player: playerComponents,
          fixedValves: fixedComponents.filter((c) => N.isValveComponent(c)).map((c) => ({ id: c.id, open: c.open }))
        });
      }
      return;
    }

    placePartAt(g.x, g.y, activePartType, activeRotation);
  });

  canvas.addEventListener("pointermove", (e) => {
    if (activePointers.has(e.pointerId)) {
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    // Two-finger pinch zoom & pan!
    if (activePointers.size === 2) {
      const pts = Array.from(activePointers.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const center = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      const cam = renderer.getCamera();
      const nextZoom = lastPinchDist > 0 ? cam.zoom * (dist / lastPinchDist) : cam.zoom;
      const dx = lastPanCenter ? center.x - lastPanCenter.x : 0;
      const dy = lastPanCenter ? center.y - lastPanCenter.y : 0;
      renderer.setCamera(nextZoom, cam.panX + dx, cam.panY + dy, currentLevel.cols, currentLevel.rows);
      lastPinchDist = dist;
      lastPanCenter = center;
      return;
    }

    const pt = canvasPoint(e);
    const g = renderer.screenToGrid(pt.sx, pt.sy);
    hoverCell = g.x >= 0 && g.y >= 0 && g.x < currentLevel.cols && g.y < currentLevel.rows ? { x: g.x, y: g.y } : null;

    // Resizing adjustable pipe
    if (resizingPipe) {
      const vert = ((resizingPipe.rotation || 0) % 2) === 1;
      const targetLen = vert ? Math.max(1, Math.min(6, Math.round(g.fy - resizingPipe.y))) : Math.max(1, Math.min(6, Math.round(g.fx - resizingPipe.x)));
      if (targetLen !== resizingPipe.length) {
        const test = N.cloneComponent(resizingPipe);
        test.length = targetLen;
        if (N.canPlace(currentLevel.cols, currentLevel.rows, getAllComponents(), test, resizingPipe.id)) {
          resizingPipe.length = targetLen;
          stopSimulation(true);
          updateInspection();
        }
      }
      return;
    }

    // Moving placed component
    if (draggingComp && dragStartPos) {
      const movedDist = Math.hypot(e.clientX - dragStartPos.sx, e.clientY - dragStartPos.sy);
      if (movedDist > 10) dragStartPos.moved = true;
      if (dragStartPos.moved && (g.x !== draggingComp.x || g.y !== draggingComp.y)) {
        const test = N.cloneComponent(draggingComp);
        test.x = g.x;
        test.y = g.y;
        if (N.canPlace(currentLevel.cols, currentLevel.rows, getAllComponents(), test, draggingComp.id)) {
          draggingComp.x = g.x;
          draggingComp.y = g.y;
          stopSimulation(true);
          updateInspection();
        }
      }
    }
  });

  function endPointer(e) {
    activePointers.delete(e.pointerId);
    if (activePointers.size < 2) {
      lastPinchDist = 0;
      lastPanCenter = null;
    }

    if (resizingPipe) {
      if (dragSnapshot) {
        undoStack.push(dragSnapshot);
        redoStack = [];
        updateUndoButtons();
      }
      resizingPipe = null;
      dragSnapshot = null;
      A.playPlace();
      return;
    }

    if (draggingComp) {
      const wasMove = dragStartPos && dragStartPos.moved;
      const comp = draggingComp;
      draggingComp = null;
      if (wasMove) {
        if (dragSnapshot) {
          undoStack.push(dragSnapshot);
          redoStack = [];
          updateUndoButtons();
        }
        A.playConnect();
      } else if (N.isValveComponent(comp)) {
        toggleValve(comp);
      } else if (comp.type === "cross_joint" && activeTool === "move") {
        toggleBridge(comp);
      }
      dragStartPos = null;
      dragSnapshot = null;
    }
  }

  canvas.addEventListener("pointerup", endPointer);
  canvas.addEventListener("pointercancel", endPointer);
  canvas.addEventListener("pointerleave", () => {
    hoverCell = null;
  });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  // Mouse wheel zoom
  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    const cam = renderer.getCamera();
    const factor = e.deltaY < 0 ? 1.1 : 0.9;
    renderer.setCamera(cam.zoom * factor, cam.panX, cam.panY, currentLevel.cols, currentLevel.rows);
  }, { passive: false });

  // Global toolbar drag-to-grid completion (desktop mouse)
  window.addEventListener("pointermove", (e) => {
    if (!paletteDrag) return;
    const dist = Math.hypot(e.clientX - paletteDrag.startX, e.clientY - paletteDrag.startY);
    if (dist > 8) {
      paletteDrag.started = true;
      const def = C.getPlaceable(paletteDrag.type);
      dragPill.textContent = def ? def.name : paletteDrag.type;
      dragPill.style.left = e.clientX + "px";
      dragPill.style.top = e.clientY + "px";
      dragPill.hidden = false;
    }
  });

  window.addEventListener("pointerup", (e) => {
    if (!paletteDrag) return;
    const d = paletteDrag;
    paletteDrag = null;
    dragPill.hidden = true;
    if (!d.started) return;
    const rect = canvas.getBoundingClientRect();
    if (e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom) {
      const g = renderer.screenToGrid(e.clientX - rect.left, e.clientY - rect.top);
      activePartType = d.type;
      setTool("place");
      renderPalette();
      placePartAt(g.x, g.y, d.type, activeRotation);
    }
  });

  // ------------------------------------------------------------------
  // Animation Loop
  // ------------------------------------------------------------------
  function tick(time) {
    const dt = lastFrameTime ? Math.min(0.08, (time - lastFrameTime) / 1000) : 0.016;
    lastFrameTime = time;

    const settings = S.getSettings();

    if (simActive && !simPaused && simResult) {
      const speed = (settings.flowSpeed || 1) * 3.8;
      simStep += dt * speed;

      // Play gentle water droplet sound as each appliance fills!
      simResult.appliances.forEach((a) => {
        if (a.satisfied && simStep >= a.step && !announcedDrops.has(a.id)) {
          announcedDrops.add(a.id);
          A.playDrop();
        }
      });

      const doneStep = simResult.maxStep + 1.2;
      if (simStep >= doneStep) {
        simStep = doneStep;
        evaluateFlowOutcome();
      }
    }

    if (screenGame.classList.contains("active")) {
      let ghost = null;
      if (activeTool === "place" && hoverCell && !simActive && !draggingComp) {
        const hit = findComponentAt(hoverCell.x, hoverCell.y);
        if (!hit) {
          ghost = createComponentInstance(activePartType, hoverCell.x, hoverCell.y, activeRotation);
        }
      }

      renderer.render(
        {
          level: currentLevel,
          allComponents: getAllComponents(),
          selectedId,
          tool: activeTool,
          inspection,
          hint: hintObj,
          ghost,
          showLabels: settings.showLabels,
          flowSpeed: settings.flowSpeed || 1,
          simActive,
          simResult,
          simStep
        },
        time
      );
    }

    rafId = requestAnimationFrame(tick);
  }

  // ------------------------------------------------------------------
  // Keyboard Shortcuts & UI Bindings
  // ------------------------------------------------------------------
  function bindEvents() {
    // Menu
    $("btn-play").addEventListener("click", () => {
      A.unlock();
      loadLevel(S.getNextPlayableLevel());
    });
    $("btn-open-levels").addEventListener("click", () => {
      A.unlock();
      showScreen("levels");
    });
    $("btn-open-howto").addEventListener("click", () => openModal("modal-howto"));
    $("btn-open-settings").addEventListener("click", () => {
      syncSettingsModal();
      openModal("modal-settings");
    });

    // Levels screen
    $("btn-levels-back").addEventListener("click", () => showScreen("menu"));

    // Gameplay header
    $("btn-game-levels").addEventListener("click", () => showScreen("levels"));
    $("btn-game-restart").addEventListener("click", restartLevel);
    $("btn-game-pause").addEventListener("click", () => openModal("modal-pause"));

    // Sound toggles
    ["btn-menu-sound", "btn-game-sound"].forEach((id) => {
      $(id).addEventListener("click", () => {
        const next = !S.getSettings().soundEnabled;
        S.updateSettings({ soundEnabled: next });
        syncSoundButtons();
      });
    });

    // Fullscreen
    $("btn-menu-fullscreen").addEventListener("click", () => {
      if (root.GPG && root.GPG.fullscreen && root.GPG.fullscreen.toggle) {
        root.GPG.fullscreen.toggle();
      } else if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => {});
      } else {
        document.exitFullscreen && document.exitFullscreen().catch(() => {});
      }
    });

    // Zoom controls
    $("btn-zoom-in").addEventListener("click", () => {
      const c = renderer.getCamera();
      renderer.setCamera(c.zoom * 1.2, c.panX, c.panY, currentLevel.cols, currentLevel.rows);
    });
    $("btn-zoom-out").addEventListener("click", () => {
      const c = renderer.getCamera();
      renderer.setCamera(c.zoom / 1.2, c.panX, c.panY, currentLevel.cols, currentLevel.rows);
    });
    $("btn-zoom-fit").addEventListener("click", () => {
      renderer.fitGrid(currentLevel.cols, currentLevel.rows);
    });

    // Action row
    $("tool-move").addEventListener("click", () => setTool("move"));
    $("tool-cut").addEventListener("click", () => setTool(activeTool === "cut" ? "place" : "cut"));
    $("tool-delete").addEventListener("click", () => setTool(activeTool === "delete" ? "place" : "delete"));
    $("btn-rotate").addEventListener("click", rotateSelectedOrActive);
    btnUndo.addEventListener("click", undo);
    btnRedo.addEventListener("click", redo);
    $("btn-hint").addEventListener("click", showHint);

    // Water flow buttons
    btnStartFlow.addEventListener("click", startOrToggleFlow);
    btnFlowPause.addEventListener("click", startOrToggleFlow);
    btnFlowReset.addEventListener("click", resetFlow);
    btnFlowStop.addEventListener("click", () => stopSimulation(false));

    // Category tabs
    document.querySelectorAll(".cat-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        activeCategory = tab.getAttribute("data-cat") || "all";
        document.querySelectorAll(".cat-tab").forEach((t) => {
          const active = t === tab;
          t.classList.toggle("active", active);
          t.setAttribute("aria-selected", active ? "true" : "false");
        });
        renderPalette();
      });
    });

    // Modal close buttons
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => closeModal(btn.getAttribute("data-close-modal")));
    });
    document.querySelectorAll(".modal-backdrop").forEach((bd) => {
      bd.addEventListener("click", (e) => {
        if (e.target === bd) bd.hidden = true;
      });
    });

    // Pause modal
    $("btn-pause-resume").addEventListener("click", () => closeModal("modal-pause"));
    $("btn-pause-restart").addEventListener("click", restartLevel);
    $("btn-pause-howto").addEventListener("click", () => {
      closeModal("modal-pause");
      openModal("modal-howto");
    });
    $("btn-pause-levels").addEventListener("click", () => {
      closeModal("modal-pause");
      showScreen("levels");
    });
    $("btn-pause-menu").addEventListener("click", () => {
      closeModal("modal-pause");
      showScreen("menu");
    });

    // Win modal
    $("btn-win-next").addEventListener("click", () => {
      if (currentLevel.id < L.TOTAL_LEVELS) {
        loadLevel(currentLevel.id + 1);
      } else {
        closeModal("modal-win");
        showScreen("levels");
      }
    });
    $("btn-win-replay").addEventListener("click", restartLevel);
    $("btn-win-levels").addEventListener("click", () => {
      closeModal("modal-win");
      showScreen("levels");
    });

    // Settings
    $("set-sound").addEventListener("change", (e) => {
      S.updateSettings({ soundEnabled: e.target.checked });
      syncSoundButtons();
    });
    $("set-labels").addEventListener("change", (e) => {
      S.updateSettings({ showLabels: e.target.checked });
    });
    $("set-tips").addEventListener("change", (e) => {
      S.updateSettings({ showTips: e.target.checked });
    });
    $("set-speed").addEventListener("change", (e) => {
      S.updateSettings({ flowSpeed: Number(e.target.value) || 1 });
    });
    $("btn-reset-progress").addEventListener("click", () => {
      if (window.confirm("Reset all 50 levels of Connect Pipe progress?")) {
        S.resetProgress();
        updateMenuUI();
        renderLevelGrid();
        closeModal("modal-settings");
      }
    });

    // Keyboard shortcuts
    window.addEventListener("keydown", (e) => {
      if (!screenGame.classList.contains("active")) return;
      if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "SELECT")) return;

      const key = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && key === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && key === "y") {
        e.preventDefault();
        redo();
        return;
      }
      if (key === "r") {
        e.preventDefault();
        rotateSelectedOrActive();
      } else if (key === "c") {
        e.preventDefault();
        setTool(activeTool === "cut" ? "place" : "cut");
      } else if (key === "m" || key === "v") {
        e.preventDefault();
        setTool("move");
      } else if (key === "x" || key === "delete" || key === "backspace") {
        e.preventDefault();
        const sel = playerComponents.find((c) => c.id === selectedId);
        if (sel && !sel.fixed) deleteComponent(sel);
        else setTool("delete");
      } else if (key === "h") {
        e.preventDefault();
        showHint();
      } else if (key === " " || key === "enter") {
        e.preventDefault();
        startOrToggleFlow();
      } else if (key === "escape") {
        const anyOpen = ["modal-howto", "modal-settings", "modal-pause", "modal-win"].some((id) => !$(id).hidden);
        if (anyOpen) closeAllModals();
        else if (activeTool !== "place") setTool("place");
        else openModal("modal-pause");
      }
    });

    // Responsive resize
    const onResize = () => {
      if (screenGame.classList.contains("active")) {
        renderer.resize();
        renderer.fitGrid(currentLevel.cols, currentLevel.rows);
      }
    };
    window.addEventListener("resize", onResize);
    if (root.GPG && root.GPG.viewport && root.GPG.viewport.onResize) {
      root.GPG.viewport.onResize(onResize);
    }
  }

  function syncSettingsModal() {
    const s = S.getSettings();
    $("set-sound").checked = s.soundEnabled;
    $("set-labels").checked = s.showLabels;
    $("set-tips").checked = s.showTips;
    $("set-speed").value = String(s.flowSpeed || 1);
  }

  function init() {
    syncSoundButtons();
    syncSettingsModal();
    bindEvents();
    updateMenuUI();
    renderPalette();
    rafId = requestAnimationFrame(tick);

    // Offline Service Worker
    if (
      "serviceWorker" in navigator &&
      (window.location.protocol === "https:" ||
        window.location.hostname === "localhost" ||
        window.location.hostname === "127.0.0.1")
    ) {
      window.addEventListener("load", () => {
        if (root.GPG && root.GPG.registerSW) {
          root.GPG.registerSW("./service-worker.js", "./");
        } else {
          navigator.serviceWorker.register("./service-worker.js", { scope: "./" }).catch(() => {});
        }
      });
    }
  }

  // Expose tiny debug/test API (non-invasive, helpful for automated verification)
  root.ConnectPipeApp = {
    loadLevel,
    getState: () => ({
      levelId: currentLevel.id,
      playerCount: playerComponents.length,
      simActive,
      simSuccess: Boolean(simResult && simResult.success)
    }),
    applySolution() {
      // Used ONLY by automated tests to confirm every UI flow completes cleanly
      playerComponents = [];
      currentLevel.solution.forEach((s) => {
        const fixedMatch = fixedComponents.find((f) => f.x === s.x && f.y === s.y && f.type === s.type);
        if (fixedMatch && N.isValveComponent(fixedMatch)) {
          fixedMatch.open = s.open !== false;
        } else {
          playerComponents.push(N.cloneComponent(s));
        }
      });
      updateInspection();
    }
  };

  init();
})(window);
