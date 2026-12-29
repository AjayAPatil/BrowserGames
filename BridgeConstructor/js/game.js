/* ============================================================================
   Bridge Constructor — Main Game Orchestrator
   Coordinates UI screens, Campaign (50 levels), Endless Mode, Construction
   Tools, XPBD Physics Engine, Canvas Renderer, Audio, Scoring, and Storage.
   ============================================================================ */
(function (root) {
  "use strict";

  const BC = (root.BC = root.BC || {});

  const state = {
    screen: "menu", // menu | levels | play
    mode: "campaign", // campaign | endless
    currentLevel: null,
    levelFilter: "all",
    isSimulating: false,
    hasLastSimResults: false,
    endlessRun: {
      seed: 0,
      index: 1,
      score: 0,
      bridgesCompleted: 0,
      streak: 0,
      vehiclesTransported: 0
    },
    lastMemberForces: new Map(), // preserved briefly after failure/stop for inspection
    unsupportedMembers: new Set(),
    toastTimer: null,
    rafId: 0,
    lastFrameTs: 0,
    elapsedTime: 0,
    selectedInspectMemberId: null
  };

  let builder = null;
  let physics = null;
  let renderer = null;
  let tools = null;
  let dom = {};

  function $(id) {
    return document.getElementById(id);
  }

  function cacheDom() {
    dom = {
      screenMenu: $("screen-menu"),
      screenLevels: $("screen-levels"),
      screenPlay: $("screen-play"),
      canvas: $("bridge-canvas"),

      // Menu buttons & summary
      btnPlayCampaign: $("btn-play-campaign"),
      btnEndless: $("btn-endless"),
      btnLevels: $("btn-levels"),
      btnHelp: $("btn-help"),
      btnSettings: $("btn-settings"),
      menuStars: $("menu-stars"),
      menuCompleted: $("menu-completed"),
      menuEndlessBest: $("menu-endless-best"),

      // Levels screen
      levelsGrid: $("levels-grid"),
      levelsBack: $("levels-back"),
      levelsSummary: $("levels-summary"),
      tierTabs: Array.from(document.querySelectorAll(".tier-tab")),

      // Top HUD
      btnPlayBack: $("btn-play-back"),
      hudLevelTitle: $("hud-level-title"),
      hudTierBadge: $("hud-tier-badge"),
      hudBudgetTotal: $("hud-budget-total"),
      hudBudgetSpent: $("hud-budget-spent"),
      hudBudgetLeft: $("hud-budget-left"),
      hudVehicles: $("hud-vehicles"),
      btnHudHelp: $("btn-hud-help"),
      btnHudSound: $("btn-hud-sound"),
      btnToggleHint: $("btn-toggle-hint"),

      // Canvas overlays
      toast: $("bc-toast"),
      inspector: $("beam-inspector"),
      inspectorBody: $("inspector-body"),
      inspectorClose: $("inspector-close"),
      objectivePill: $("objective-pill"),
      zoomIn: $("btn-zoom-in"),
      zoomOut: $("btn-zoom-out"),
      zoomFit: $("btn-zoom-fit"),

      // Bottom build toolbar
      buildBar: $("build-toolbar"),
      matButtons: Array.from(document.querySelectorAll(".mat-btn")),
      btnToolBuild: $("tool-build"),
      btnToolMove: $("tool-move"),
      btnToolDelete: $("tool-delete"),
      btnToolPan: $("tool-pan"),
      btnUndo: $("btn-undo"),
      btnRedo: $("btn-redo"),
      btnClear: $("btn-clear"),
      btnRestartLevel: $("btn-restart-level"),
      btnTestBridge: $("btn-test-bridge"),

      // Bottom simulation toolbar
      simBar: $("sim-toolbar"),
      btnSimPlayPause: $("btn-sim-play-pause"),
      btnSimRestart: $("btn-sim-restart"),
      btnSimEdit: $("btn-sim-edit"),
      speedButtons: Array.from(document.querySelectorAll(".speed-btn")),
      simProgressFill: $("sim-progress-fill"),
      simProgressText: $("sim-progress-text"),
      simStatusTag: $("sim-status-tag"),

      // Result modal
      modalResult: $("modal-result"),
      resultTitle: $("result-title"),
      resultSubtitle: $("result-subtitle"),
      resultStars: $("result-stars"),
      resultStats: $("result-stats"),
      btnResultRetry: $("btn-result-retry"),
      btnResultEdit: $("btn-result-edit"),
      btnResultNext: $("btn-result-next"),
      btnResultLevels: $("btn-result-levels"),

      // Help modal
      modalHelp: $("modal-help"),
      btnHelpClose: $("btn-help-close"),

      // Settings modal
      modalSettings: $("modal-settings"),
      btnSettingsClose: $("btn-settings-close"),
      chkSound: $("chk-sound"),
      chkGrid: $("chk-grid"),
      chkStressLabels: $("chk-stress-labels"),
      chkGuideDefault: $("chk-guide-default"),
      btnResetProgress: $("btn-reset-progress")
    };
  }

  function init() {
    cacheDom();
    const saved = BC.storage.load();
    BC.audio.setEnabled(saved.settings.soundEnabled);

    builder = new BC.BridgeBuilder();
    physics = new BC.PhysicsEngine();
    renderer = new BC.BridgeRenderer(dom.canvas);

    builder.onChange = () => {
      updateConstructionHUD();
      refreshStaticValidation();
      saveCurrentBlueprint();
    };

    tools = new BC.ConstructionTools(dom.canvas, renderer, builder, {
      onDirty: () => {},
      onToast: (msg) => showToast(msg),
      onSelect: (sel) => {
        if (sel && sel.member) {
          state.selectedInspectMemberId = sel.member.id;
          updateInspector();
        } else {
          state.selectedInspectMemberId = null;
          hideInspector();
        }
      },
      onInspectPoint: (wx, wy, hitR) => {
        inspectSimMemberAt(wx, wy, hitR);
      },
      onKeyDown: handleGlobalKey
    });

    bindEvents();
    syncSettingsUI();
    updateMenuStats();
    showScreen("menu");

    // Viewport resize listener
    if (root.GPG && root.GPG.viewport && root.GPG.viewport.onResize) {
      root.GPG.viewport.onResize(() => {
        if (state.screen === "play") {
          renderer.resize();
          if (state.currentLevel) renderer.fitLevel(state.currentLevel);
        }
      });
    }
    root.addEventListener("resize", () => {
      if (state.screen === "play") {
        renderer.resize();
      }
    });

    // Register service worker (offline PWA)
    if (root.GPG && root.GPG.registerSW) {
      root.GPG.registerSW("./service-worker.js", "./");
    }

    // Start render loop
    state.lastFrameTs = performance.now();
    state.rafId = requestAnimationFrame(loop);

    // Expose read-only inspection API for automated verification
    BC._debug = {
      getState: () => ({
        screen: state.screen,
        mode: state.mode,
        levelId: state.currentLevel && state.currentLevel.id,
        isSimulating: state.isSimulating,
        simStatus: physics.status,
        budgetSpent: builder.getTotalCost(),
        nodeCount: builder.nodes.length,
        memberCount: builder.members.length,
        vehiclesCrossed: physics.vehiclesCrossed,
        brokenCount: physics.brokenCount,
        maxStressRatio: physics.maxStressRatio
      }),
      loadGuideAndTest: () => {
        if (!state.currentLevel || !state.currentLevel.guide) return false;
        if (state.isSimulating) returnToEdit();
        builder.loadGuideAsBridge(state.currentLevel.guide);
        startSimulation();
        return true;
      },
      getBuilder: () => builder,
      getPhysics: () => physics
    };
  }

  function bindEvents() {
    // Menu
    dom.btnPlayCampaign.addEventListener("click", () => {
      BC.audio.unlock();
      const unlocked = BC.storage.getState().unlockedLevel || 1;
      startCampaignLevel(unlocked);
    });
    dom.btnEndless.addEventListener("click", () => {
      BC.audio.unlock();
      startNewEndlessRun();
    });
    dom.btnLevels.addEventListener("click", () => {
      BC.audio.unlock();
      openLevelsScreen();
    });
    dom.btnHelp.addEventListener("click", () => openModal(dom.modalHelp));
    dom.btnSettings.addEventListener("click", () => openModal(dom.modalSettings));

    // Levels screen
    dom.levelsBack.addEventListener("click", () => {
      updateMenuStats();
      showScreen("menu");
    });
    dom.tierTabs.forEach((btn) => {
      btn.addEventListener("click", () => {
        state.levelFilter = btn.getAttribute("data-tier") || "all";
        dom.tierTabs.forEach((t) => t.setAttribute("aria-pressed", t === btn ? "true" : "false"));
        renderLevelGrid();
      });
    });

    // Top HUD
    dom.btnPlayBack.addEventListener("click", () => {
      stopSimulationCleanly();
      if (state.mode === "campaign") {
        openLevelsScreen();
      } else {
        updateMenuStats();
        showScreen("menu");
      }
    });
    dom.btnHudHelp.addEventListener("click", () => openModal(dom.modalHelp));
    dom.btnHudSound.addEventListener("click", toggleSound);
    dom.btnToggleHint.addEventListener("click", () => {
      const next = !BC.storage.getState().settings.showGuideHint;
      BC.storage.updateSettings({ showGuideHint: next });
      dom.btnToggleHint.setAttribute("aria-pressed", next ? "true" : "false");
      dom.chkGuideDefault.checked = next;
      showToast(next ? "Blueprint hint shown" : "Blueprint hint hidden");
    });

    // Zoom controls
    dom.zoomIn.addEventListener("click", () => {
      renderer.zoom = Math.min(renderer.maxZoom, renderer.zoom * 1.18);
    });
    dom.zoomOut.addEventListener("click", () => {
      renderer.zoom = Math.max(renderer.minZoom, renderer.zoom * 0.84);
    });
    dom.zoomFit.addEventListener("click", () => {
      if (state.currentLevel) renderer.fitLevel(state.currentLevel);
    });

    // Inspector close
    dom.inspectorClose.addEventListener("click", hideInspector);

    // Materials
    dom.matButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const mat = btn.getAttribute("data-material");
        if (builder.setMaterial(mat)) {
          tools.setTool("build");
          updateToolUI();
          const info = BC.MATERIALS[mat];
          showToast(`${info.fullName} — ${info.costPerMeter} Cr/m`);
        }
      });
    });

    // Mode tools
    dom.btnToolBuild.addEventListener("click", () => { tools.setTool("build"); updateToolUI(); });
    dom.btnToolMove.addEventListener("click", () => { tools.setTool("move"); updateToolUI(); });
    dom.btnToolDelete.addEventListener("click", () => { tools.setTool("delete"); updateToolUI(); });
    dom.btnToolPan.addEventListener("click", () => { tools.setTool("pan"); updateToolUI(); });

    // Edit actions
    dom.btnUndo.addEventListener("click", () => {
      if (builder.undo()) {
        BC.audio.playDelete();
      }
    });
    dom.btnRedo.addEventListener("click", () => {
      if (builder.redo()) {
        BC.audio.playNodePlace();
      }
    });
    dom.btnClear.addEventListener("click", () => {
      if (builder.clearBridge()) {
        BC.audio.playDelete();
        hideInspector();
        showToast("Bridge cleared");
      }
    });
    dom.btnRestartLevel.addEventListener("click", () => {
      if (state.mode === "endless") {
        startNewEndlessRun();
      } else if (state.currentLevel) {
        BC.storage.clearBlueprint(state.currentLevel.id);
        startCampaignLevel(state.currentLevel.id, true);
        showToast("Level restarted");
      }
    });
    dom.btnTestBridge.addEventListener("click", startSimulation);

    // Simulation toolbar
    dom.btnSimPlayPause.addEventListener("click", toggleSimPause);
    dom.btnSimRestart.addEventListener("click", () => {
      startSimulation();
    });
    dom.btnSimEdit.addEventListener("click", returnToEdit);
    dom.speedButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const s = Number(btn.getAttribute("data-speed")) || 1;
        physics.setSpeed(s);
        dom.speedButtons.forEach((b) => b.setAttribute("aria-pressed", b === btn ? "true" : "false"));
      });
    });

    // Result modal
    dom.btnResultRetry.addEventListener("click", () => {
      closeModal(dom.modalResult);
      startSimulation();
    });
    dom.btnResultEdit.addEventListener("click", () => {
      closeModal(dom.modalResult);
      returnToEdit();
    });
    dom.btnResultNext.addEventListener("click", () => {
      closeModal(dom.modalResult);
      if (state.mode === "endless") {
        advanceEndlessChallenge();
      } else {
        const nextId = state.currentLevel.id + 1;
        if (nextId <= BC.levels.getTotalLevels()) {
          startCampaignLevel(nextId);
        } else {
          openLevelsScreen();
        }
      }
    });
    dom.btnResultLevels.addEventListener("click", () => {
      closeModal(dom.modalResult);
      stopSimulationCleanly();
      if (state.mode === "endless") {
        updateMenuStats();
        showScreen("menu");
      } else {
        openLevelsScreen();
      }
    });

    // Help & Settings modals
    dom.btnHelpClose.addEventListener("click", () => closeModal(dom.modalHelp));
    dom.btnSettingsClose.addEventListener("click", () => closeModal(dom.modalSettings));
    [dom.modalHelp, dom.modalSettings].forEach((modal) => {
      modal.addEventListener("click", (e) => {
        if (e.target === modal) closeModal(modal);
      });
    });

    dom.chkSound.addEventListener("change", () => {
      BC.audio.setEnabled(dom.chkSound.checked);
      BC.storage.updateSettings({ soundEnabled: dom.chkSound.checked });
      syncSoundIcon();
    });
    dom.chkGrid.addEventListener("change", () => {
      BC.storage.updateSettings({ showGrid: dom.chkGrid.checked });
    });
    dom.chkStressLabels.addEventListener("change", () => {
      BC.storage.updateSettings({ showStressNumbers: dom.chkStressLabels.checked });
    });
    dom.chkGuideDefault.addEventListener("change", () => {
      BC.storage.updateSettings({ showGuideHint: dom.chkGuideDefault.checked });
      dom.btnToggleHint.setAttribute("aria-pressed", dom.chkGuideDefault.checked ? "true" : "false");
    });
    dom.btnResetProgress.addEventListener("click", () => {
      if (root.confirm("Reset all Bridge Constructor progress, stars, and endless records?")) {
        BC.storage.resetAll();
        syncSettingsUI();
        updateMenuStats();
        if (state.screen === "levels") renderLevelGrid();
        showToast("Progress reset");
        closeModal(dom.modalSettings);
      }
    });
  }

  function handleGlobalKey(e) {
    if (state.screen !== "play") return false;
    if (e.target && ["input", "textarea", "select"].includes(e.target.tagName.toLowerCase())) return false;

    if (e.key === " " || e.code === "Space") {
      if (state.isSimulating) {
        e.preventDefault();
        toggleSimPause();
        return true;
      }
    }
    if (e.key.toLowerCase() === "r" && !e.ctrlKey && !e.metaKey) {
      if (state.isSimulating) {
        e.preventDefault();
        startSimulation();
        return true;
      }
    }
    if (e.key === "Escape") {
      if (!dom.modalHelp.hidden) { closeModal(dom.modalHelp); return true; }
      if (!dom.modalSettings.hidden) { closeModal(dom.modalSettings); return true; }
      if (!dom.modalResult.hidden) { closeModal(dom.modalResult); returnToEdit(); return true; }
    }
    return false;
  }

  function showScreen(name) {
    state.screen = name;
    dom.screenMenu.classList.toggle("active", name === "menu");
    dom.screenLevels.classList.toggle("active", name === "levels");
    dom.screenPlay.classList.toggle("active", name === "play");

    if (name === "play") {
      requestAnimationFrame(() => {
        renderer.resize();
        if (state.currentLevel) renderer.fitLevel(state.currentLevel);
      });
    }
  }

  function openModal(el) {
    el.hidden = false;
    if (root.GPG && root.GPG.a11y) {
      root.GPG.a11y.trapFocus(el, {
        onEscape: () => closeModal(el)
      });
    }
  }

  function closeModal(el) {
    el.hidden = true;
    if (root.GPG && root.GPG.a11y) {
      root.GPG.a11y.releaseFocus();
    }
  }

  function toggleSound() {
    const next = !BC.audio.isEnabled();
    BC.audio.setEnabled(next);
    BC.storage.updateSettings({ soundEnabled: next });
    dom.chkSound.checked = next;
    syncSoundIcon();
    showToast(next ? "Sound enabled" : "Sound muted");
  }

  function syncSoundIcon() {
    const on = BC.audio.isEnabled();
    dom.btnHudSound.textContent = on ? "🔊" : "🔇";
    dom.btnHudSound.setAttribute("aria-label", on ? "Mute sound" : "Unmute sound");
  }

  function syncSettingsUI() {
    const s = BC.storage.getState().settings;
    dom.chkSound.checked = s.soundEnabled;
    dom.chkGrid.checked = s.showGrid;
    dom.chkStressLabels.checked = s.showStressNumbers;
    dom.chkGuideDefault.checked = s.showGuideHint;
    dom.btnToggleHint.setAttribute("aria-pressed", s.showGuideHint ? "true" : "false");
    syncSoundIcon();
  }

  function updateMenuStats() {
    const summary = BC.storage.getSummaryStats();
    const endless = BC.storage.getState().endless;
    dom.menuStars.textContent = `${summary.totalStars}/${summary.maxStars}`;
    dom.menuCompleted.textContent = `${summary.completedCount}/50`;
    dom.menuEndlessBest.textContent = endless.bestBridges > 0 ? `${endless.bestBridges} bridges` : "New";
  }

  function openLevelsScreen() {
    renderLevelGrid();
    showScreen("levels");
  }

  function renderLevelGrid() {
    const st = BC.storage.getState();
    const summary = BC.storage.getSummaryStats();
    const levels = BC.levels.getLevels();
    dom.levelsSummary.textContent = `${summary.completedCount}/50 Done • ⭐ ${summary.totalStars}/${summary.maxStars}`;
    dom.levelsGrid.innerHTML = "";

    const filtered = levels.filter((lv) => state.levelFilter === "all" || lv.tier === state.levelFilter);
    filtered.forEach((lv) => {
      const unlocked = lv.id <= st.unlockedLevel;
      const done = Boolean(st.completedLevels[lv.id]);
      const stars = st.levelStars[lv.id] || 0;

      const card = document.createElement("button");
      card.type = "button";
      card.className = `level-card tier-${lv.tier}${unlocked ? "" : " locked"}${done ? " completed" : ""}`;
      card.disabled = !unlocked;
      card.setAttribute("data-level-id", String(lv.id));
      card.setAttribute("aria-label", `Level ${lv.id}: ${lv.title}${unlocked ? "" : " (Locked)"}`);

      const num = document.createElement("div");
      num.className = "lv-num";
      num.textContent = unlocked ? `${lv.id}` : `🔒`;

      const title = document.createElement("div");
      title.className = "lv-title";
      title.textContent = lv.title;

      const meta = document.createElement("div");
      meta.className = "lv-meta";
      meta.textContent = `${BC.TIER_LABELS[lv.tier]} • ${lv.rightBankX - lv.leftBankX}m`;

      const starRow = document.createElement("div");
      starRow.className = "lv-stars";
      starRow.textContent = unlocked ? [1, 2, 3].map((s) => (s <= stars ? "★" : "☆")).join("") : "Locked";

      card.appendChild(num);
      card.appendChild(title);
      card.appendChild(meta);
      card.appendChild(starRow);

      if (unlocked) {
        card.addEventListener("click", () => startCampaignLevel(lv.id));
      }
      dom.levelsGrid.appendChild(card);
    });
  }

  function startCampaignLevel(levelId, ignoreSaved) {
    stopSimulationCleanly();
    state.mode = "campaign";
    const level = BC.levels.getLevelById(levelId);
    state.currentLevel = level;
    const savedBp = ignoreSaved ? null : BC.storage.getBlueprint(level.id);
    builder.loadLevel(level, savedBp);
    state.hasLastSimResults = false;
    state.lastMemberForces.clear();
    hideInspector();
    showScreen("play");
    renderer.resize();
    renderer.fitLevel(level);
    updateLevelHeader();
    updateMaterialAvailability();
    updateConstructionHUD();
    updateToolUI();
    refreshStaticValidation();
    setToolbarMode(false);
    showToast(`Level ${level.id}: ${level.title}`);
  }

  function startNewEndlessRun() {
    stopSimulationCleanly();
    state.mode = "endless";
    state.endlessRun = {
      seed: Math.floor(Date.now() & 0xfffffff),
      index: 1,
      score: 0,
      bridgesCompleted: 0,
      streak: 0,
      vehiclesTransported: 0
    };
    loadEndlessChallenge(1);
  }

  function advanceEndlessChallenge() {
    state.endlessRun.index += 1;
    loadEndlessChallenge(state.endlessRun.index);
  }

  function loadEndlessChallenge(idx) {
    stopSimulationCleanly();
    const challenge = BC.endless.generateChallenge(idx, state.endlessRun.seed);
    state.currentLevel = challenge;
    builder.loadLevel(challenge, null);
    state.hasLastSimResults = false;
    state.lastMemberForces.clear();
    hideInspector();
    showScreen("play");
    renderer.resize();
    renderer.fitLevel(challenge);
    updateLevelHeader();
    updateMaterialAvailability();
    updateConstructionHUD();
    updateToolUI();
    refreshStaticValidation();
    setToolbarMode(false);
    showToast(`Endless #${idx} — Build & Test!`);
  }

  function updateLevelHeader() {
    const lv = state.currentLevel;
    if (!lv) return;
    dom.hudLevelTitle.textContent = state.mode === "endless" ? `Endless #${lv.endlessIndex}` : `LV ${lv.id}: ${lv.title}`;
    dom.hudTierBadge.textContent = BC.TIER_LABELS[lv.tier] || "Beginner";
    dom.hudTierBadge.style.background = BC.TIER_COLORS[lv.tier] || "#16a34a";

    const vNames = (lv.vehicles || []).map((v) => {
      const id = typeof v === "string" ? v : v.type;
      return BC.VEHICLES[id] ? `${BC.VEHICLES[id].name} (${BC.VEHICLES[id].weightTonnes}t)` : id;
    });
    dom.hudVehicles.textContent = `🚗 ${lv.vehicles.length}`;
    dom.hudVehicles.title = `Traffic: ${vNames.join(", ")}`;
    dom.objectivePill.textContent = lv.description || "Build a bridge to carry traffic safely across.";
  }

  function updateMaterialAvailability() {
    const allowed = builder.getAvailableMaterials();
    const limits = state.currentLevel && state.currentLevel.materialLimits;
    const usage = builder.getMaterialUsage();

    dom.matButtons.forEach((btn) => {
      const mat = btn.getAttribute("data-material");
      const ok = allowed.includes(mat);
      btn.hidden = !ok;
      if (ok) {
        const capEl = btn.querySelector(".mat-cap");
        if (capEl) {
          if (limits && Number.isFinite(limits[mat])) {
            capEl.textContent = `${usage[mat] || 0}/${limits[mat]}`;
            capEl.hidden = false;
          } else {
            capEl.textContent = `${BC.MATERIALS[mat].costPerMeter}`;
            capEl.hidden = false;
          }
        }
      }
    });
  }

  function updateToolUI() {
    const t = tools.tool;
    dom.btnToolBuild.setAttribute("aria-pressed", t === "build" ? "true" : "false");
    dom.btnToolMove.setAttribute("aria-pressed", t === "move" ? "true" : "false");
    dom.btnToolDelete.setAttribute("aria-pressed", t === "delete" ? "true" : "false");
    dom.btnToolPan.setAttribute("aria-pressed", t === "pan" ? "true" : "false");

    dom.matButtons.forEach((btn) => {
      const mat = btn.getAttribute("data-material");
      btn.setAttribute("aria-pressed", t === "build" && builder.selectedMaterial === mat ? "true" : "false");
    });
  }

  function updateConstructionHUD() {
    const lv = state.currentLevel;
    if (!lv) return;
    const budget = lv.budget || 0;
    const spent = builder.getTotalCost();
    const remaining = budget - spent;

    dom.hudBudgetTotal.textContent = BC.formatCredits(budget);
    dom.hudBudgetSpent.textContent = BC.formatCredits(spent);
    dom.hudBudgetLeft.textContent = BC.formatCredits(remaining);
    dom.hudBudgetLeft.classList.toggle("over-budget", remaining < 0);

    dom.btnUndo.disabled = !builder.canUndo();
    dom.btnRedo.disabled = !builder.canRedo();
    updateMaterialAvailability();
  }

  function refreshStaticValidation() {
    const v = builder.getValidation();
    state.unsupportedMembers = new Set(v.unsupportedMembers || []);
  }

  function saveCurrentBlueprint() {
    if (state.mode !== "campaign" || !state.currentLevel) return;
    BC.storage.saveBlueprint(state.currentLevel.id, builder.exportBlueprint());
  }

  function setToolbarMode(simulating) {
    dom.buildBar.hidden = simulating;
    dom.simBar.hidden = !simulating;
    dom.objectivePill.hidden = simulating;
  }

  function startSimulation() {
    if (!state.currentLevel) return;
    const val = builder.getValidation();
    if (!val.valid) {
      BC.audio.playError();
      showToast(val.errors[0] || "Fix bridge errors before testing.");
      return;
    }

    if (val.warnings && val.warnings.length) {
      showToast(val.warnings[0]);
    }

    closeModal(dom.modalResult);
    state.isSimulating = true;
    state.hasLastSimResults = true;
    tools.setLocked(true);
    setToolbarMode(true);
    hideInspector();

    const speedBtnActive = dom.speedButtons.find((b) => b.getAttribute("aria-pressed") === "true");
    const activeSpeed = speedBtnActive ? Number(speedBtnActive.getAttribute("data-speed")) : 1;

    physics.init(state.currentLevel, builder.nodes, builder.members, builder.getTotalCost());
    physics.setSpeed(activeSpeed || 1);
    physics.start();

    const firstV = state.currentLevel.vehicles && state.currentLevel.vehicles[0];
    const heavy = ["bus", "lightTruck", "heavyTruck", "construction"].includes(typeof firstV === "string" ? firstV : firstV && firstV.type);
    BC.audio.startEngine(heavy);

    dom.btnSimPlayPause.textContent = "⏸ Pause";
    dom.simStatusTag.textContent = "Testing…";
    dom.simStatusTag.className = "sim-status running";
  }

  function toggleSimPause() {
    if (!state.isSimulating) return;
    if (physics.status !== "running") return;
    if (physics.paused) {
      physics.resume();
      dom.btnSimPlayPause.textContent = "⏸ Pause";
      dom.simStatusTag.textContent = "Testing…";
    } else {
      physics.pause();
      BC.audio.stopEngine();
      dom.btnSimPlayPause.textContent = "▶ Resume";
      dom.simStatusTag.textContent = "Paused";
    }
  }

  function returnToEdit() {
    BC.audio.stopEngine();
    state.isSimulating = false;
    physics.running = false;
    physics.paused = false;
    tools.setLocked(false);
    setToolbarMode(false);
    hideInspector();
    if (state.currentLevel) updateConstructionHUD();
  }

  function stopSimulationCleanly() {
    BC.audio.stopEngine();
    state.isSimulating = false;
    physics.running = false;
    tools.setLocked(false);
  }

  function inspectSimMemberAt(wx, wy, hitR) {
    let best = null;
    let bestD = hitR;
    for (let i = 0; i < physics.members.length; i++) {
      const m = physics.members[i];
      if (!m.na || !m.nb) continue;
      const dx = m.nb.x - m.na.x;
      const dy = m.nb.y - m.na.y;
      const lenSq = dx * dx + dy * dy;
      let t = lenSq > 1e-8 ? ((wx - m.na.x) * dx + (wy - m.na.y) * dy) / lenSq : 0;
      t = Math.max(0, Math.min(1, t));
      const d = Math.hypot(wx - (m.na.x + t * dx), wy - (m.na.y + t * dy));
      if (d <= bestD) {
        bestD = d;
        best = m;
      }
    }
    if (best) {
      state.selectedInspectMemberId = best.id;
      updateInspector();
    } else {
      state.selectedInspectMemberId = null;
      hideInspector();
    }
  }

  function updateInspector() {
    const id = state.selectedInspectMemberId;
    if (!id) {
      hideInspector();
      return;
    }

    if (state.isSimulating || state.hasLastSimResults) {
      const pm = physics.getMemberById(id);
      if (pm) {
        const pct = Math.min(999, Math.round(pm.stressRatio * 100));
        const mode = pm.forceKN >= 0 ? "Tension" : "Compression";
        const cap = pm.forceKN >= 0 ? pm.props.maxTension : pm.props.maxCompression;
        const label = BC.getStressLabel(pm.stressRatio, pm.broken);
        const col = BC.getStressColor(pm.stressRatio, pm.broken);
        dom.inspectorBody.innerHTML =
          `<strong>${pm.props.fullName}</strong><br>` +
          `Length: ${pm.L0.toFixed(1)}m<br>` +
          `Force: <strong>${Math.abs(pm.forceKN).toFixed(1)} kN</strong> (${mode})<br>` +
          `Capacity: ${cap.toFixed(0)} kN<br>` +
          `Stress: <strong style="color:${col}">${pct}% — ${label}</strong>`;
        dom.inspector.hidden = false;
        return;
      }
    }

    const bm = builder.getMember(id);
    if (bm) {
      const props = BC.getMemberProps(bm.material, bm.reinforcedBy, bm.length);
      dom.inspectorBody.innerHTML =
        `<strong>${props.fullName}</strong><br>` +
        `Length: ${bm.length.toFixed(1)}m • Cost: ${BC.formatCredits(bm.cost)}<br>` +
        `Max Tension: ${props.maxTension.toFixed(0)} kN<br>` +
        `Max Comp.: ${props.tensionOnly ? "0 (Tension only)" : props.maxCompression.toFixed(0) + " kN"}`;
      dom.inspector.hidden = false;
    } else {
      hideInspector();
    }
  }

  function hideInspector() {
    state.selectedInspectMemberId = null;
    dom.inspector.hidden = true;
  }

  function handleSimEvents() {
    const events = physics.consumeEvents();
    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      if (ev.type === "memberBreak") {
        BC.audio.playBeamBreak(ev.member.material);
      } else if (ev.type === "splash") {
        BC.audio.playSplash();
      } else if (ev.type === "vehicleArrived") {
        BC.audio.playVehicleCross();
      } else if (ev.type === "success") {
        BC.audio.playSuccess();
        showResultModal(true, ev.summary);
      } else if (ev.type === "failed") {
        BC.audio.playFailure();
        showResultModal(false, ev.summary, ev.reason);
      }
    }
  }

  function showResultModal(success, summary, failReason) {
    const lv = state.currentLevel;
    dom.simStatusTag.textContent = success ? "Success!" : "Failed";
    dom.simStatusTag.className = `sim-status ${success ? "success" : "failed"}`;

    if (success) {
      if (state.mode === "campaign") {
        const res = BC.scoring.evaluateCampaign(lv, summary);
        BC.storage.recordLevelResult(lv.id, res, BC.levels.getTotalLevels());
        dom.resultTitle.textContent = "Bridge Passed!";
        dom.resultSubtitle.textContent = `Level ${lv.id}: ${lv.title} completed.`;
        dom.resultStars.textContent = [1, 2, 3].map((s) => (s <= res.stars ? "★" : "☆")).join(" ");
        dom.resultStars.className = "result-stars earned";
        dom.resultStats.innerHTML =
          `<div><small>Score</small><strong>${res.score.toLocaleString()}</strong></div>` +
          `<div><small>Budget Spent</small><strong>${BC.formatCredits(res.budgetSpent)}</strong></div>` +
          `<div><small>Remaining</small><strong>${BC.formatCredits(res.budgetRemaining)}</strong></div>` +
          `<div><small>Stability</small><strong>${res.stability}%</strong></div>` +
          `<div><small>Vehicles</small><strong>${res.vehiclesCrossed}/${summary.totalVehicles}</strong></div>` +
          `<div><small>3★ Target</small><strong>${BC.formatCredits(res.targetBudget)}</strong></div>`;
        dom.btnResultNext.hidden = false;
        dom.btnResultNext.textContent = lv.id < BC.levels.getTotalLevels() ? "Next Level →" : "All Levels";
        dom.btnResultLevels.textContent = "Levels";
      } else {
        state.endlessRun.streak += 1;
        state.endlessRun.bridgesCompleted += 1;
        state.endlessRun.vehiclesTransported += summary.vehiclesCrossed;
        const eRes = BC.scoring.evaluateEndlessBridge(lv, summary, state.endlessRun.streak);
        state.endlessRun.score += eRes.bridgeScore;
        BC.storage.recordEndlessResult({
          score: state.endlessRun.score,
          bridgesCompleted: state.endlessRun.bridgesCompleted,
          streak: state.endlessRun.streak,
          vehiclesDelta: summary.vehiclesCrossed,
          bridgesDelta: 1,
          efficiency: eRes.efficiency
        });
        dom.resultTitle.textContent = `Endless #${lv.endlessIndex} Cleared!`;
        dom.resultSubtitle.textContent = `Streak: ${state.endlessRun.streak} • Total Score: ${state.endlessRun.score.toLocaleString()}`;
        dom.resultStars.textContent = "★ ★ ★";
        dom.resultStars.className = "result-stars earned";
        dom.resultStats.innerHTML =
          `<div><small>Bridge Score</small><strong>+${eRes.bridgeScore.toLocaleString()}</strong></div>` +
          `<div><small>Total Score</small><strong>${state.endlessRun.score.toLocaleString()}</strong></div>` +
          `<div><small>Efficiency</small><strong>${eRes.efficiency}%</strong></div>` +
          `<div><small>Stability</small><strong>${eRes.stability}%</strong></div>` +
          `<div><small>Remaining</small><strong>${BC.formatCredits(eRes.budgetRemaining)}</strong></div>` +
          `<div><small>Vehicles Total</small><strong>${state.endlessRun.vehiclesTransported}</strong></div>`;
        dom.btnResultNext.hidden = false;
        dom.btnResultNext.textContent = "Next Challenge →";
        dom.btnResultLevels.textContent = "Main Menu";
      }
      dom.btnResultRetry.hidden = true;
      dom.btnResultEdit.textContent = "Improve Bridge";
    } else {
      if (state.mode === "endless") {
        state.endlessRun.streak = 0;
      }
      dom.resultTitle.textContent = "Bridge Failed";
      dom.resultSubtitle.textContent = failReason || "Structural failure detected.";
      dom.resultStars.textContent = "☆ ☆ ☆";
      dom.resultStars.className = "result-stars failed";
      dom.resultStats.innerHTML =
        `<div><small>Peak Stress</small><strong>${Math.round(summary.maxStressRatio * 100)}%</strong></div>` +
        `<div><small>Broken Parts</small><strong>${summary.brokenCount}</strong></div>` +
        `<div><small>Crossed</small><strong>${summary.vehiclesCrossed}/${summary.totalVehicles}</strong></div>` +
        `<div><small>Budget Spent</small><strong>${BC.formatCredits(summary.budgetSpent)}</strong></div>`;
      dom.btnResultNext.hidden = true;
      dom.btnResultRetry.hidden = false;
      dom.btnResultEdit.textContent = "Back to Edit";
      dom.btnResultLevels.textContent = state.mode === "endless" ? "Main Menu" : "Levels";
    }

    openModal(dom.modalResult);
  }

  function showToast(msg) {
    if (!msg) return;
    dom.toast.textContent = msg;
    dom.toast.hidden = false;
    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => {
      dom.toast.hidden = true;
    }, 2400);
  }

  function loop(ts) {
    const dt = Math.min(0.05, Math.max(0.001, (ts - state.lastFrameTs) / 1000));
    state.lastFrameTs = ts;
    state.elapsedTime += dt;

    if (state.screen === "play" && state.currentLevel) {
      if (state.isSimulating) {
        physics.update(dt);
        handleSimEvents();
        const prog = physics.getProgressRatio();
        dom.simProgressFill.style.width = `${Math.round(prog * 100)}%`;
        dom.simProgressText.textContent = `${physics.vehiclesCrossed}/${physics.vehicles.length} • ${Math.round(physics.maxStressRatio * 100)}% max`;
        if (state.selectedInspectMemberId) {
          updateInspector();
        }
        // Subtle engine pitch feedback
        const activeV = physics.vehicles.find((v) => v.spawned && v.state === "driving");
        if (activeV) BC.audio.updateEngine(activeV.vx / Math.max(1, activeV.spec.speed));
      }

      const settings = BC.storage.getState().settings;
      renderer.render({
        level: state.currentLevel,
        nodes: state.isSimulating ? physics.nodes : builder.nodes,
        members: state.isSimulating ? physics.members : builder.members,
        vehicles: state.isSimulating ? physics.vehicles : null,
        particles: state.isSimulating ? physics.particles : null,
        isSimulating: state.isSimulating,
        hasLastSimResults: state.hasLastSimResults && state.isSimulating,
        showGrid: settings.showGrid,
        showStressNumbers: settings.showStressNumbers,
        showGuideHint: settings.showGuideHint,
        selectedMaterial: builder.selectedMaterial,
        selectedNodeId: state.isSimulating ? null : builder.selectedNodeId,
        selectedMemberId: state.selectedInspectMemberId || (state.isSimulating ? null : builder.selectedMemberId),
        hoveredNodeId: state.isSimulating ? null : tools.hoveredNodeId,
        hoveredMemberId: state.isSimulating ? null : tools.hoveredMemberId,
        dragPreview: state.isSimulating ? null : tools.dragPreview,
        hoverWorld: state.isSimulating ? null : tools.hoverWorld,
        unsupportedMembers: state.unsupportedMembers,
        tool: tools.tool,
        time: state.elapsedTime
      });
    }

    state.rafId = requestAnimationFrame(loop);
  }

  document.addEventListener("DOMContentLoaded", init);
})(window);
