/* ============================================================================
   Jigsaw Puzzle — Main Application Controller
   Coordinates gallery, Daily Puzzle, custom upload crop/rotate modal,
   optional AI image generator, IndexedDB persistence, gameplay HUD, modals,
   confetti celebration, keyboard shortcuts, PWA install & service worker.
   ============================================================================ */
(function () {
  "use strict";

  const S = window.JigsawStorage;
  const A = window.JigsawAudio;
  const AI = window.JigsawAI;
  const M = window.JigsawMath;
  const E = window.JigsawEngine;

  const CATEGORIES = [
    "All",
    "Nature and Landscapes",
    "Animals and Birds",
    "Vehicles and Machines",
    "Flowers and Gardens",
    "Buildings and Places",
    "Cartoon-style Illustrations",
    "Space and Fantasy"
  ];

  // ---------------- State ----------------
  let manifestImages = [];
  let activeTab = "gallery";
  let activeCategory = "All";
  let searchQuery = "";
  let engine = null;
  let activeObjectUrls = []; // track and revoke on teardown
  let activePlayUrl = null;
  let activePuzzleMeta = null;
  let savedProgressCache = null;
  let pendingAiResult = null; // { blob, url, prompt, style }
  let pendingUpload = null;   // { file, img, url, rotDeg, zoom, panX, panY, aspectMode, name }
  let toastTimer = null;
  let confirmCallback = null;
  let deferredInstallPrompt = null;
  let confettiRaf = 0;

  // ---------------- DOM ----------------
  const srStatus = document.getElementById("sr-status");
  const toastEl = document.getElementById("toast");
  const confettiCanvas = document.getElementById("confetti-canvas");

  const screenMenu = document.getElementById("screen-menu");
  const screenPlay = document.getElementById("screen-play");

  // Top utility buttons
  const btnInstall = document.getElementById("btn-install-pwa");
  const soundBtns = [document.getElementById("btn-menu-sound"), document.getElementById("btn-game-sound")].filter(Boolean);
  const fsBtns = [document.getElementById("btn-menu-fullscreen"), document.getElementById("btn-game-fullscreen")].filter(Boolean);

  // Daily card
  const dailyThumb = document.getElementById("daily-thumb");
  const dailyDateLabel = document.getElementById("daily-date-label");
  const dailyTitle = document.getElementById("daily-title");
  const btnPlayDaily = document.getElementById("btn-play-daily");
  const dailyDoneBadge = document.getElementById("daily-done-badge");

  // Main nav
  const navTabs = Array.prototype.slice.call(document.querySelectorAll(".nav-card[data-tab]"));
  const navContinue = document.getElementById("nav-continue");
  const navContinueMeta = document.getElementById("nav-continue-meta");
  const navUploadsCount = document.getElementById("nav-uploads-count");
  const navAiStatus = document.getElementById("nav-ai-status");
  const navCompletedCount = document.getElementById("nav-completed-count");

  const tabPanels = {
    gallery: document.getElementById("panel-gallery"),
    uploads: document.getElementById("panel-uploads"),
    ai: document.getElementById("panel-ai"),
    completed: document.getElementById("panel-completed"),
    settings: document.getElementById("panel-settings")
  };

  // Setup bar
  const selectDifficulty = document.getElementById("select-difficulty");
  const modeBtns = Array.prototype.slice.call(document.querySelectorAll(".seg-btn[data-mode]"));
  const chkRotatePieces = document.getElementById("chk-rotate-pieces");
  const chkCountdown = document.getElementById("chk-countdown");
  const wrapCountdown = document.getElementById("wrap-countdown");

  // Gallery
  const galleryCount = document.getElementById("gallery-count");
  const gallerySearch = document.getElementById("gallery-search");
  const categoryPills = document.getElementById("category-pills");
  const galleryGrid = document.getElementById("gallery-grid");
  const galleryEmpty = document.getElementById("gallery-empty");
  const btnResetGalleryFilter = document.getElementById("btn-reset-gallery-filter");

  // Uploads & folder picker
  const uploadInput = document.getElementById("upload-file-input");
  const uploadFolderInput = document.getElementById("upload-folder-input");
  const btnTriggerUpload = document.getElementById("btn-trigger-upload");
  const btnBrowseFolder = document.getElementById("btn-browse-folder");
  const btnClearLibrary = document.getElementById("btn-clear-library");
  const uploadDropzone = document.getElementById("upload-dropzone");
  const folderCapTitle = document.getElementById("folder-cap-title");
  const folderCapDesc = document.getElementById("folder-cap-desc");
  const maxUploadMb = document.getElementById("max-upload-mb");
  const uploadStatus = document.getElementById("upload-status");
  const uploadError = document.getElementById("upload-error");
  const uploadsGrid = document.getElementById("uploads-grid");
  const uploadsEmpty = document.getElementById("uploads-empty");

  // Batch / folder picker modal
  const modalBatchImport = document.getElementById("modal-batch-import");
  const batchTitle = document.getElementById("batch-title");
  const batchSummary = document.getElementById("batch-summary");
  const batchSkippedNote = document.getElementById("batch-skipped-note");
  const batchGrid = document.getElementById("batch-grid");
  const batchSelectedCount = document.getElementById("batch-selected-count");
  const batchLoading = document.getElementById("batch-loading");
  const batchLoadingText = document.getElementById("batch-loading-text");
  const btnBatchSelectAll = document.getElementById("btn-batch-select-all");
  const btnBatchSelectNone = document.getElementById("btn-batch-select-none");
  const btnBatchImport = document.getElementById("btn-batch-import");

  let batchItems = []; // [{ id, file, url, name, sizeLabel, selected }]

  // AI
  const aiUnconfiguredBanner = document.getElementById("ai-unconfigured-banner");
  const btnAiBrowseBuiltin = document.getElementById("btn-ai-browse-builtin");
  const btnAiOpenConfig = document.getElementById("btn-ai-open-config");
  const aiConfigBox = document.getElementById("ai-config-box");
  const aiEndpointInput = document.getElementById("ai-endpoint-input");
  const btnAiSaveEndpoint = document.getElementById("btn-ai-save-endpoint");
  const btnAiClearEndpoint = document.getElementById("btn-ai-clear-endpoint");
  const aiPrompt = document.getElementById("ai-prompt");
  const aiStyle = document.getElementById("ai-style");
  const btnAiGenerate = document.getElementById("btn-ai-generate");
  const aiLoading = document.getElementById("ai-loading");
  const aiError = document.getElementById("ai-error");
  const aiPreviewCard = document.getElementById("ai-preview-card");
  const aiPreviewImg = document.getElementById("ai-preview-img");
  const btnAiStartPuzzle = document.getElementById("btn-ai-start-puzzle");
  const btnAiSaveImage = document.getElementById("btn-ai-save-image");
  const btnAiRegenerate = document.getElementById("btn-ai-regenerate");

  // Completed / Stats
  const statTotalCompleted = document.getElementById("stat-total-completed");
  const statUniqueCompleted = document.getElementById("stat-unique-completed");
  const statDailyCompleted = document.getElementById("stat-daily-completed");
  const statBestTime = document.getElementById("stat-best-time");
  const recentPlayedSection = document.getElementById("recent-played-section");
  const recentPlayedList = document.getElementById("recent-played-list");
  const completedList = document.getElementById("completed-list");
  const completedEmpty = document.getElementById("completed-empty");

  // Settings
  const optSound = document.getElementById("opt-sound");
  const optVolume = document.getElementById("opt-volume");
  const volumeLabel = document.getElementById("volume-label");
  const optSnapHint = document.getElementById("opt-snap-hint");
  const optDefaultRotate = document.getElementById("opt-default-rotate");
  const optSnapTolerance = document.getElementById("opt-snap-tolerance");
  const optMaxUpload = document.getElementById("opt-max-upload");
  const btnResetProgress = document.getElementById("btn-reset-progress");

  // Play HUD
  const btnGameBack = document.getElementById("btn-game-back");
  const hudTitle = document.getElementById("hud-title");
  const hudMeta = document.getElementById("hud-meta");
  const hudPercent = document.getElementById("hud-percent");
  const hudMoves = document.getElementById("hud-moves");
  const hudTimer = document.getElementById("hud-timer");
  const boardLoading = document.getElementById("board-loading");
  const puzzleCanvas = document.getElementById("puzzle-canvas");
  const dragGhostLayer = document.getElementById("drag-ghost-layer");
  const refImage = document.getElementById("ref-image");
  const btnRefOverlay = document.getElementById("btn-ref-overlay");
  const sidePlaced = document.getElementById("side-placed");
  const sideTotal = document.getElementById("side-total");
  const sideHints = document.getElementById("side-hints");
  const playProgressBar = document.getElementById("play-progress-bar");
  const playProgressFill = document.getElementById("play-progress-fill");
  const trayPane = document.getElementById("tray-pane");
  const trayCount = document.getElementById("tray-count");
  const pieceTray = document.getElementById("piece-tray");
  const btnShuffleTray = document.getElementById("btn-shuffle-tray");

  // Play controls
  const btnUndo = document.getElementById("btn-undo");
  const btnRotatePiece = document.getElementById("btn-rotate-piece");
  const btnHint = document.getElementById("btn-hint");
  const ctrlHintsBadge = document.getElementById("ctrl-hints-badge");
  const btnPreviewRef = document.getElementById("btn-preview-ref");
  const btnPause = document.getElementById("btn-pause");
  const btnRestart = document.getElementById("btn-restart");

  // Pause overlay
  const pauseOverlay = document.getElementById("pause-overlay");
  const btnResume = document.getElementById("btn-resume");
  const btnPauseRestart = document.getElementById("btn-pause-restart");
  const btnPauseMenu = document.getElementById("btn-pause-menu");

  // Crop modal
  const modalCrop = document.getElementById("modal-crop");
  const cropStage = document.getElementById("crop-stage");
  const cropCanvas = document.getElementById("crop-canvas");
  const cropName = document.getElementById("crop-name");
  const cropZoom = document.getElementById("crop-zoom");
  const cropZoomVal = document.getElementById("crop-zoom-val");
  const cropAspect = document.getElementById("crop-aspect");
  const btnCropRotLeft = document.getElementById("btn-crop-rot-left");
  const btnCropRotRight = document.getElementById("btn-crop-rot-right");
  const btnCropSave = document.getElementById("btn-crop-save");
  const btnCropStart = document.getElementById("btn-crop-start");

  // Preview modal
  const modalPreview = document.getElementById("modal-preview");
  const previewModalImg = document.getElementById("preview-modal-img");
  const chkModalOverlay = document.getElementById("chk-modal-overlay");

  // Confirm modal
  const modalConfirm = document.getElementById("modal-confirm");
  const confirmTitle = document.getElementById("confirm-title");
  const confirmMessage = document.getElementById("confirm-message");
  const btnConfirmCancel = document.getElementById("btn-confirm-cancel");
  const btnConfirmOk = document.getElementById("btn-confirm-ok");

  // Complete modal
  const modalComplete = document.getElementById("modal-complete");
  const completeBadge = document.getElementById("complete-badge");
  const completeTitle = document.getElementById("complete-title");
  const completeSubtitle = document.getElementById("complete-subtitle");
  const completePreview = document.getElementById("complete-preview");
  const resTime = document.getElementById("res-time");
  const resMoves = document.getElementById("res-moves");
  const resBestChip = document.getElementById("res-best-chip");
  const btnCompleteNext = document.getElementById("btn-complete-next");
  const btnCompleteReplay = document.getElementById("btn-complete-replay");
  const btnCompleteMenu = document.getElementById("btn-complete-menu");

  // ---------------- Helpers ----------------
  function announce(msg) {
    if (window.GPG && window.GPG.a11y && window.GPG.a11y.announce) {
      window.GPG.a11y.announce(srStatus, msg);
    } else if (srStatus) {
      srStatus.textContent = msg;
    }
  }

  function showToast(msg, ms) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.hidden = true; }, ms || 2600);
    announce(msg);
  }

  function revokeUploadGalleryUrls() {
    while (activeObjectUrls.length) {
      try { URL.revokeObjectURL(activeObjectUrls.pop()); } catch (err) { /* ignore */ }
    }
  }

  function revokePlayUrl() {
    if (activePlayUrl) {
      try { URL.revokeObjectURL(activePlayUrl); } catch (err) { /* ignore */ }
      activePlayUrl = null;
    }
  }

  function openModal(modal) {
    if (!modal) return;
    modal.hidden = false;
    if (window.GPG && window.GPG.a11y) {
      window.GPG.a11y.trapFocus(modal, { onEscape: () => closeModal(modal) });
    }
  }

  function closeModal(modal) {
    if (!modal) return;
    modal.hidden = true;
    if (window.GPG && window.GPG.a11y) {
      window.GPG.a11y.releaseFocus();
    }
  }

  function askConfirm(title, message, onYes, okLabel) {
    confirmTitle.textContent = title;
    confirmMessage.textContent = message;
    btnConfirmOk.textContent = okLabel || "Confirm";
    confirmCallback = onYes;
    openModal(modalConfirm);
  }

  function syncSoundButtons() {
    const enabled = Boolean(S.getMeta().settings.soundEnabled);
    soundBtns.forEach((b) => {
      b.setAttribute("aria-pressed", enabled ? "true" : "false");
      b.setAttribute("aria-label", enabled ? "Mute sound effects" : "Enable sound effects");
    });
    if (optSound) optSound.checked = enabled;
  }

  function syncSetupUI() {
    const s = S.getMeta().settings;
    if (selectDifficulty) selectDifficulty.value = String(s.difficulty);
    modeBtns.forEach((btn) => {
      btn.setAttribute("aria-checked", btn.getAttribute("data-mode") === s.mode ? "true" : "false");
    });
    if (wrapCountdown) wrapCountdown.hidden = s.mode !== "challenge";
    if (chkCountdown) chkCountdown.checked = Boolean(s.countdown);
    if (chkRotatePieces) chkRotatePieces.checked = Boolean(s.rotatePieces);
    if (optVolume) optVolume.value = String(Math.round(s.volume * 100));
    if (volumeLabel) volumeLabel.textContent = Math.round(s.volume * 100) + "%";
    if (optSnapHint) optSnapHint.checked = Boolean(s.showOverlay);
    if (optDefaultRotate) optDefaultRotate.checked = Boolean(s.rotatePieces);
    if (optSnapTolerance) optSnapTolerance.value = Number(s.snapTolerance).toFixed(2);
    if (optMaxUpload) optMaxUpload.value = String(s.maxUploadMB);
    if (maxUploadMb) maxUploadMb.textContent = String(s.maxUploadMB);
    syncSoundButtons();
    syncAiUI();
  }

  function switchTab(tabName) {
    if (!tabPanels[tabName]) return;
    activeTab = tabName;
    navTabs.forEach((b) => {
      const isActive = b.getAttribute("data-tab") === tabName;
      b.classList.toggle("active", isActive);
      b.setAttribute("aria-pressed", isActive ? "true" : "false");
    });
    Object.keys(tabPanels).forEach((k) => {
      tabPanels[k].hidden = k !== tabName;
    });
    if (tabName === "uploads") refreshUploadsGallery();
    if (tabName === "completed") renderCompletedStats();
    if (tabName === "ai") syncAiUI();
  }

  // ---------------- Built-in Gallery (50 Images) ----------------
  async function loadManifest() {
    try {
      const res = await fetch("./data/images-manifest.json");
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      manifestImages = Array.isArray(data.images) ? data.images : [];
    } catch (err) {
      console.error("[Jigsaw] Failed to load images manifest:", err);
      manifestImages = [];
      showToast("Unable to load built-in image list. Please reload.");
    }
    renderCategoryPills();
    renderGallery();
    renderDailyCard();
    renderCompletedStats();
  }

  function renderCategoryPills() {
    if (!categoryPills) return;
    categoryPills.innerHTML = "";
    CATEGORIES.forEach((cat) => {
      const count = cat === "All"
        ? manifestImages.length
        : manifestImages.filter((i) => i.category === cat).length;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cat-pill";
      btn.setAttribute("aria-pressed", cat === activeCategory ? "true" : "false");
      btn.textContent = `${cat} (${count})`;
      btn.addEventListener("click", () => {
        activeCategory = cat;
        renderCategoryPills();
        renderGallery();
      });
      categoryPills.appendChild(btn);
    });
  }

  function renderGallery() {
    if (!galleryGrid) return;
    const completed = S.getMeta().stats.completedBuiltIn || {};
    const q = searchQuery.trim().toLowerCase();
    const filtered = manifestImages.filter((item) => {
      const catOk = activeCategory === "All" || item.category === activeCategory;
      const qOk = !q || item.name.toLowerCase().includes(q) || item.category.toLowerCase().includes(q);
      return catOk && qOk;
    });

    galleryGrid.innerHTML = "";
    const frag = document.createDocumentFragment();
    filtered.forEach((item) => {
      const card = document.createElement("article");
      card.className = "img-card";
      card.setAttribute("role", "listitem");

      const media = document.createElement("div");
      media.className = "img-card-media";
      const img = document.createElement("img");
      img.src = item.thumb;
      img.alt = item.name;
      img.loading = "lazy";
      img.width = 320;
      img.height = 240;
      media.appendChild(img);
      if (completed[item.id]) {
        const badge = document.createElement("span");
        badge.className = "img-card-done";
        badge.textContent = "Solved";
        media.appendChild(badge);
      }

      const body = document.createElement("div");
      body.className = "img-card-body";
      const name = document.createElement("h3");
      name.className = "img-card-name";
      name.textContent = item.name;
      const cat = document.createElement("span");
      cat.className = "img-card-cat";
      cat.textContent = item.category;
      const actions = document.createElement("div");
      actions.className = "img-card-actions";
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn btn-sm btn-primary btn-start";
      btn.textContent = "Start Puzzle";
      btn.addEventListener("click", () => startBuiltInPuzzle(item));
      actions.appendChild(btn);

      body.appendChild(name);
      body.appendChild(cat);
      body.appendChild(actions);
      card.appendChild(media);
      card.appendChild(body);
      frag.appendChild(card);
    });
    galleryGrid.appendChild(frag);

    if (galleryCount) {
      galleryCount.textContent = `Showing ${filtered.length} of ${manifestImages.length} offline images`;
    }
    if (galleryEmpty) galleryEmpty.hidden = filtered.length > 0;
  }

  function renderDailyCard() {
    if (!manifestImages.length) return;
    const todayKey = M.getLocalDateKey();
    const idx = M.getDailyPuzzleIndex(manifestImages.length);
    const item = manifestImages[idx];
    if (dailyThumb) dailyThumb.src = item.thumb;
    if (dailyTitle) dailyTitle.textContent = item.name;
    if (dailyDateLabel) dailyDateLabel.textContent = todayKey;
    const isDone = Boolean(S.getMeta().stats.completedDaily[todayKey]);
    if (dailyDoneBadge) dailyDoneBadge.hidden = !isDone;
    if (btnPlayDaily) {
      btnPlayDaily.onclick = () => startBuiltInPuzzle(item, { dailyDate: todayKey });
    }
  }

  // ---------------- Custom Image Uploads (IndexedDB) ----------------
  async function refreshUploadsGallery() {
    revokeUploadGalleryUrls();
    const records = await S.getAllImageRecords();
    if (navUploadsCount) {
      navUploadsCount.textContent = `${records.length} saved photo${records.length === 1 ? "" : "s"}`;
    }
    if (!uploadsGrid) return;
    uploadsGrid.innerHTML = "";
    const frag = document.createDocumentFragment();

    records.forEach((rec) => {
      const card = document.createElement("article");
      card.className = "img-card";
      card.setAttribute("role", "listitem");

      const media = document.createElement("div");
      media.className = "img-card-media";
      const img = document.createElement("img");
      const thumbBlob = rec.thumbBlob || rec.blob;
      const url = thumbBlob ? URL.createObjectURL(thumbBlob) : "";
      if (url) activeObjectUrls.push(url);
      img.src = url;
      img.alt = rec.name;
      img.loading = "lazy";
      media.appendChild(img);

      const body = document.createElement("div");
      body.className = "img-card-body";
      const name = document.createElement("h3");
      name.className = "img-card-name";
      name.textContent = rec.name;
      const cat = document.createElement("span");
      cat.className = "img-card-cat";
      cat.textContent = rec.source === "ai" ? "AI Generated" : "My Upload";

      const actions = document.createElement("div");
      actions.className = "img-card-actions";
      const startBtn = document.createElement("button");
      startBtn.type = "button";
      startBtn.className = "btn btn-sm btn-primary btn-start";
      startBtn.textContent = "Start Puzzle";
      startBtn.addEventListener("click", () => startStoredImagePuzzle(rec));

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn btn-sm btn-danger-outline";
      delBtn.setAttribute("aria-label", `Delete ${rec.name}`);
      delBtn.textContent = "Delete";
      delBtn.addEventListener("click", () => {
        askConfirm(
          "Delete Image?",
          `Remove "${rec.name}" from My Images on this device?`,
          async () => {
            await S.deleteImageRecord(rec.id);
            showToast("Image deleted.");
            refreshUploadsGallery();
            refreshContinueButton();
          },
          "Delete"
        );
      });

      actions.appendChild(startBtn);
      actions.appendChild(delBtn);
      body.appendChild(name);
      body.appendChild(cat);
      body.appendChild(actions);
      card.appendChild(media);
      card.appendChild(body);
      frag.appendChild(card);
    });

    if (btnClearLibrary) btnClearLibrary.disabled = records.length === 0;
    uploadsGrid.appendChild(frag);
    if (uploadsEmpty) uploadsEmpty.hidden = records.length > 0;
  }

  function showUploadStatus(msg) {
    if (!uploadStatus) return;
    if (!msg) {
      uploadStatus.hidden = true;
      uploadStatus.textContent = "";
      return;
    }
    uploadStatus.textContent = msg;
    uploadStatus.hidden = false;
  }

  function showUploadError(msg) {
    if (!uploadError) return;
    if (!msg) {
      uploadError.hidden = true;
      uploadError.textContent = "";
      return;
    }
    uploadError.textContent = msg;
    uploadError.hidden = false;
  }

  function hasDirectoryPickerAPI() {
    return typeof window.showDirectoryPicker === "function";
  }

  function hasWebkitDirectorySupport() {
    const el = document.createElement("input");
    el.type = "file";
    return "webkitdirectory" in el || "directory" in el;
  }

  function syncFolderCapabilityUI() {
    if (!folderCapTitle || !folderCapDesc || !btnBrowseFolder) return;
    if (hasDirectoryPickerAPI()) {
      folderCapTitle.textContent = "Advanced Folder Selection Supported";
      folderCapDesc.textContent =
        "Use Browse Folder to pick a folder (such as Pictures, Downloads, or a visible custom/hidden folder) via your browser's folder picker. Access is strictly limited to the folder you choose.";
      btnBrowseFolder.querySelector("span:last-child").textContent = "Browse Folder";
    } else if (hasWebkitDirectorySupport()) {
      folderCapTitle.textContent = "Folder Selection Available (Fallback Picker)";
      folderCapDesc.textContent =
        "Your browser does not expose the File System Access API, so Browse Folder uses the standard folder file input when supported. On Android, use Choose Image to open Gallery, Google Photos, or File Manager.";
      btnBrowseFolder.querySelector("span:last-child").textContent = "Browse Folder";
    } else {
      folderCapTitle.textContent = "Standard File Picker Active";
      folderCapDesc.textContent =
        "Direct folder browsing is not supported in this browser (common on some mobile browsers). Tap Choose Image to browse Gallery, Google Photos, or File Manager — including accessible folders and dot-prefixed folders if your file manager displays them.";
      btnBrowseFolder.querySelector("span:last-child").textContent = "Browse Files";
    }
  }

  function validateCandidateFile(file) {
    if (!file) return { ok: false, reason: "Missing file" };
    const name = file.name || "Untitled";
    const validExt = /\.(jpe?g|png|webp)$/i.test(name);
    const validMime = ["image/jpeg", "image/png", "image/webp"].includes(file.type);
    if (!validMime && !validExt) {
      return { ok: false, reason: "Unsupported format (use JPG, JPEG, PNG, or WebP)" };
    }
    const maxMB = S.getMeta().settings.maxUploadMB || 15;
    if (file.size > maxMB * 1024 * 1024) {
      return { ok: false, reason: `Too large (${(file.size / 1048576).toFixed(1)} MB > ${maxMB} MB)` };
    }
    if (file.size < 32) {
      return { ok: false, reason: "File appears empty or corrupted" };
    }
    return { ok: true, reason: "" };
  }

  function cleanupBatchItems() {
    batchItems.forEach((it) => {
      if (it.url) {
        try { URL.revokeObjectURL(it.url); } catch (err) { /* ignore */ }
      }
    });
    batchItems = [];
    if (batchGrid) batchGrid.innerHTML = "";
  }

  function updateBatchCountUI() {
    const selCount = batchItems.filter((it) => it.selected).length;
    if (batchSelectedCount) batchSelectedCount.textContent = `${selCount} selected`;
    if (btnBatchImport) {
      btnBatchImport.disabled = selCount === 0;
      btnBatchImport.textContent = selCount > 0 ? `Add ${selCount} to My Images` : "Add Selected to My Images";
    }
  }

  function openBatchImportModal(files, sourceLabel, skippedReasons) {
    cleanupBatchItems();
    const skipped = Array.isArray(skippedReasons) ? skippedReasons.slice() : [];
    const candidates = [];

    Array.from(files || []).forEach((file) => {
      const check = validateCandidateFile(file);
      if (!check.ok) {
        skipped.push(`${file.name || "file"}: ${check.reason}`);
        return;
      }
      const cleanName = (file.name || "My Photo").replace(/\.[^/.]+$/, "").slice(0, 40) || "My Photo";
      candidates.push({
        id: "cand-" + candidates.length + "-" + Math.random().toString(36).slice(2, 6),
        file,
        url: URL.createObjectURL(file),
        name: cleanName,
        sizeLabel: (file.size / 1024 >= 1024)
          ? `${(file.size / 1048576).toFixed(1)} MB`
          : `${Math.max(1, Math.round(file.size / 1024))} KB`,
        selected: true
      });
    });

    if (!candidates.length) {
      showUploadError(
        skipped.length
          ? `No valid JPG/PNG/WebP images found. ${skipped.slice(0, 3).join(" • ")}`
          : "No supported images were found in that selection. If a folder is hidden (such as .photos or .myphoto), Android or your browser may restrict access."
      );
      return;
    }

    batchItems = candidates;
    if (batchTitle) batchTitle.textContent = sourceLabel || "Select Images to Import";
    if (batchSummary) {
      batchSummary.textContent = `Found ${batchItems.length} valid image${batchItems.length === 1 ? "" : "s"}. Copies are resized locally for smooth puzzles; your original files are never modified.`;
    }
    if (batchSkippedNote) {
      if (skipped.length) {
        batchSkippedNote.hidden = false;
        batchSkippedNote.textContent = `Skipped ${skipped.length} unsupported/oversized item${skipped.length === 1 ? "" : "s"} (${skipped.slice(0, 2).join("; ")}${skipped.length > 2 ? "..." : ""}).`;
      } else {
        batchSkippedNote.hidden = true;
      }
    }

    if (batchGrid) {
      const frag = document.createDocumentFragment();
      batchItems.forEach((item) => {
        const card = document.createElement("div");
        card.className = "batch-card is-selected";
        card.setAttribute("role", "listitem");

        const check = document.createElement("input");
        check.type = "checkbox";
        check.className = "batch-card-check";
        check.checked = true;
        check.setAttribute("aria-label", `Select ${item.name}`);

        const img = document.createElement("img");
        img.src = item.url;
        img.alt = item.name;
        img.loading = "lazy";

        const info = document.createElement("div");
        info.className = "batch-card-info";
        const strong = document.createElement("strong");
        strong.textContent = item.name;
        const small = document.createElement("small");
        small.textContent = item.sizeLabel;
        info.appendChild(strong);
        info.appendChild(small);

        const editBtn = document.createElement("button");
        editBtn.type = "button";
        editBtn.className = "btn btn-sm btn-secondary batch-card-edit";
        editBtn.textContent = "Crop / Rotate";
        editBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          const chosenFile = item.file;
          closeModal(modalBatchImport);
          cleanupBatchItems();
          handleUploadFile(chosenFile);
        });

        card.addEventListener("click", (e) => {
          if (e.target === editBtn) return;
          if (e.target !== check) check.checked = !check.checked;
          item.selected = check.checked;
          card.classList.toggle("is-selected", item.selected);
          updateBatchCountUI();
        });
        check.addEventListener("change", () => {
          item.selected = check.checked;
          card.classList.toggle("is-selected", item.selected);
          updateBatchCountUI();
        });

        card.appendChild(check);
        card.appendChild(img);
        card.appendChild(info);
        card.appendChild(editBtn);
        frag.appendChild(card);
      });
      batchGrid.appendChild(frag);
    }

    updateBatchCountUI();
    openModal(modalBatchImport);
  }

  function handleSelectedFiles(fileList, sourceLabel) {
    showUploadError("");
    showUploadStatus("");
    const arr = Array.from(fileList || []);
    if (!arr.length) return;
    if (arr.length === 1) {
      handleUploadFile(arr[0]);
      return;
    }
    openBatchImportModal(arr, sourceLabel || "Selected Photos", []);
  }

  async function compressFileToRecord(file, displayName) {
    const url = URL.createObjectURL(file);
    try {
      const img = await loadImageElement(url);
      if (img.naturalWidth < 16 || img.naturalHeight < 16) {
        throw new Error("Image too small or corrupted");
      }
      // Resize large photos safely (max edge 1200px) without modifying the original device file
      const maxEdge = 1200;
      let w = img.naturalWidth;
      let h = img.naturalHeight;
      if (w > maxEdge || h > maxEdge) {
        if (w >= h) { h = Math.round((h / w) * maxEdge); w = maxEdge; }
        else { w = Math.round((w / h) * maxEdge); h = maxEdge; }
      }
      const fullCanvas = document.createElement("canvas");
      fullCanvas.width = w;
      fullCanvas.height = h;
      fullCanvas.getContext("2d").drawImage(img, 0, 0, w, h);
      const blob = await canvasToBlob(fullCanvas, "image/webp", 0.86);

      const thumbCanvas = document.createElement("canvas");
      const tw = 320;
      const th = Math.max(1, Math.round((h / w) * tw));
      thumbCanvas.width = tw;
      thumbCanvas.height = th;
      thumbCanvas.getContext("2d").drawImage(fullCanvas, 0, 0, tw, th);
      const thumbBlob = await canvasToBlob(thumbCanvas, "image/webp", 0.78);

      return {
        id: "upload-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7),
        name: displayName || (file.name || "My Photo").replace(/\.[^/.]+$/, "").slice(0, 48) || "My Photo",
        category: "My Images",
        source: "upload",
        width: w,
        height: h,
        blob,
        thumbBlob,
        createdAt: Date.now()
      };
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  async function importSelectedBatchItems() {
    const chosen = batchItems.filter((it) => it.selected);
    if (!chosen.length) return;
    if (btnBatchImport) btnBatchImport.disabled = true;
    if (batchLoading) batchLoading.hidden = false;
    let saved = 0;
    let failed = 0;
    for (let i = 0; i < chosen.length; i++) {
      if (batchLoadingText) {
        batchLoadingText.textContent = `Saving locally (${i + 1}/${chosen.length})...`;
      }
      try {
        const rec = await compressFileToRecord(chosen[i].file, chosen[i].name);
        await S.saveImageRecord(rec);
        saved++;
      } catch (err) {
        console.warn("[Jigsaw] Failed importing batch image:", chosen[i].name, err);
        failed++;
      }
    }
    if (batchLoading) batchLoading.hidden = true;
    closeModal(modalBatchImport);
    cleanupBatchItems();
    await refreshUploadsGallery();
    if (saved > 0) {
      showToast(`Added ${saved} photo${saved === 1 ? "" : "s"} to My Images${failed ? ` (${failed} unreadable skipped)` : ""}.`);
    } else {
      showUploadError("Could not read the selected images. They may be corrupted or unsupported.");
    }
  }

  async function handleBrowseFolder() {
    showUploadError("");
    showUploadStatus("");

    if (hasDirectoryPickerAPI()) {
      try {
        const dirHandle = await window.showDirectoryPicker({ mode: "read" });
        const files = [];
        const skipped = [];
        let inspected = 0;
        const maxFiles = 200;

        for await (const [name, handle] of dirHandle.entries()) {
          if (handle.kind !== "file") continue;
          inspected++;
          if (inspected > maxFiles) {
            skipped.push(`More than ${maxFiles} files in folder (showing first ${maxFiles})`);
            break;
          }
          try {
            const file = await handle.getFile();
            files.push(file);
          } catch (err) {
            skipped.push(`${name}: unreadable or restricted`);
          }
        }

        const folderLabel = dirHandle.name ? `Folder: ${dirHandle.name}` : "Selected Folder";
        openBatchImportModal(files, folderLabel, skipped);
        return;
      } catch (err) {
        if (err && err.name === "AbortError") {
          return; // User cancelled picker
        }
        if (err && (err.name === "SecurityError" || err.name === "NotAllowedError")) {
          showUploadError(
            "Folder access was denied or restricted by your browser or device (Android and browsers may block system or hidden folders such as .photos or .myphoto). Try Choose Image to pick photos manually."
          );
          return;
        }
        console.warn("[Jigsaw] showDirectoryPicker failed; falling back:", err);
      }
    }

    // Fallback: <input webkitdirectory> when supported, otherwise standard multi-file picker
    if (uploadFolderInput && hasWebkitDirectorySupport()) {
      uploadFolderInput.click();
    } else if (uploadInput) {
      showUploadStatus("Folder browsing isn't supported here — opening your device file/gallery picker instead.");
      uploadInput.click();
    }
  }

  function handleUploadFile(file) {
    showUploadError("");
    showUploadStatus("");
    const check = validateCandidateFile(file);
    if (!check.ok) {
      showUploadError(check.reason);
      return;
    }

    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      if (img.naturalWidth < 16 || img.naturalHeight < 16) {
        URL.revokeObjectURL(url);
        showUploadError("This image appears too small or corrupted. Please choose another photo.");
        return;
      }
      const cleanName = (file.name || "My Photo").replace(/\.[^/.]+$/, "").slice(0, 40) || "My Photo";
      pendingUpload = {
        file,
        img,
        url,
        rotDeg: 0,
        zoom: 1,
        panX: 0,
        panY: 0,
        aspectMode: "original",
        name: cleanName
      };
      cropName.value = cleanName;
      cropZoom.value = "100";
      cropZoomVal.textContent = "100%";
      cropAspect.value = "original";
      renderCropCanvas();
      openModal(modalCrop);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      showUploadError("Could not read this image. It may be corrupted or an unsupported format.");
    };
    img.src = url;
  }

  function getCropDimensions() {
    if (!pendingUpload) return { w: 800, h: 600 };
    const img = pendingUpload.img;
    const swapped = (pendingUpload.rotDeg % 180) !== 0;
    const natW = swapped ? img.naturalHeight : img.naturalWidth;
    const natH = swapped ? img.naturalWidth : img.naturalHeight;
    let aspect = natW / Math.max(1, natH);
    if (pendingUpload.aspectMode === "4:3") aspect = 4 / 3;
    else if (pendingUpload.aspectMode === "1:1") aspect = 1;
    else if (pendingUpload.aspectMode === "3:4") aspect = 3 / 4;
    aspect = Math.max(0.55, Math.min(1.85, aspect));

    let w = 800;
    let h = Math.round(w / aspect);
    if (h > 800) { h = 800; w = Math.round(h * aspect); }
    return { w, h };
  }

  function renderCropToTarget(targetCanvas) {
    if (!pendingUpload || !targetCanvas) return;
    const { w, h } = getCropDimensions();
    targetCanvas.width = w;
    targetCanvas.height = h;
    const cctx = targetCanvas.getContext("2d");
    cctx.fillStyle = "#f4f8fc";
    cctx.fillRect(0, 0, w, h);

    const img = pendingUpload.img;
    const swapped = (pendingUpload.rotDeg % 180) !== 0;
    const natW = swapped ? img.naturalHeight : img.naturalWidth;
    const natH = swapped ? img.naturalWidth : img.naturalHeight;

    // Cover scaling + zoom
    const coverScale = Math.max(w / natW, h / natH) * pendingUpload.zoom;
    const maxPanX = Math.max(0, (natW * coverScale - w) / 2);
    const maxPanY = Math.max(0, (natH * coverScale - h) / 2);
    pendingUpload.panX = Math.max(-maxPanX, Math.min(maxPanX, pendingUpload.panX));
    pendingUpload.panY = Math.max(-maxPanY, Math.min(maxPanY, pendingUpload.panY));

    cctx.save();
    cctx.translate(w / 2 + pendingUpload.panX, h / 2 + pendingUpload.panY);
    cctx.rotate((pendingUpload.rotDeg * Math.PI) / 180);
    cctx.scale(coverScale, coverScale);
    cctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
    cctx.restore();
  }

  function renderCropCanvas() {
    renderCropToTarget(cropCanvas);
  }

  function cleanupPendingUpload() {
    if (pendingUpload && pendingUpload.url) {
      URL.revokeObjectURL(pendingUpload.url);
    }
    pendingUpload = null;
  }

  async function canvasToBlob(canvas, type, quality) {
    return new Promise((resolve) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else canvas.toBlob((fallback) => resolve(fallback), "image/png");
      }, type || "image/webp", quality || 0.86);
    });
  }

  async function savePreparedUpload(startImmediately) {
    if (!pendingUpload) return;
    const name = (cropName.value || "").trim().slice(0, 48) || "My Photo Puzzle";
    const fullCanvas = document.createElement("canvas");
    renderCropToTarget(fullCanvas);
    const blob = await canvasToBlob(fullCanvas, "image/webp", 0.86);

    const thumbCanvas = document.createElement("canvas");
    const tw = 320;
    const th = Math.round((fullCanvas.height / fullCanvas.width) * tw);
    thumbCanvas.width = tw;
    thumbCanvas.height = th;
    thumbCanvas.getContext("2d").drawImage(fullCanvas, 0, 0, tw, th);
    const thumbBlob = await canvasToBlob(thumbCanvas, "image/webp", 0.78);

    const record = {
      id: "upload-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
      name,
      category: "My Upload",
      source: "upload",
      width: fullCanvas.width,
      height: fullCanvas.height,
      blob,
      thumbBlob,
      createdAt: Date.now()
    };

    try {
      await S.saveImageRecord(record);
      closeModal(modalCrop);
      cleanupPendingUpload();
      await refreshUploadsGallery();
      showToast(`Saved "${name}" to My Images.`);
      if (startImmediately) {
        startStoredImagePuzzle(record);
      }
    } catch (err) {
      console.error("[Jigsaw] Failed saving upload:", err);
      showToast("Unable to save image (storage may be full).");
    }
  }

  // ---------------- AI Generator (Optional Adapter) ----------------
  function syncAiUI() {
    const configured = AI.isConfigured();
    if (aiUnconfiguredBanner) aiUnconfiguredBanner.hidden = configured;
    if (navAiStatus) navAiStatus.textContent = configured ? "Endpoint ready" : "Optional adapter";
    if (aiEndpointInput && document.activeElement !== aiEndpointInput) {
      aiEndpointInput.value = S.getMeta().settings.aiEndpoint || "";
    }
  }

  function showAiError(msg) {
    if (!aiError) return;
    if (!msg) { aiError.hidden = true; aiError.textContent = ""; return; }
    aiError.textContent = msg;
    aiError.hidden = false;
  }

  async function runAiGeneration() {
    showAiError("");
    const prompt = (aiPrompt.value || "").trim();
    const style = aiStyle.value || "Custom Description";
    if (!AI.isConfigured()) {
      showAiError("AI image generation is unavailable because no generation endpoint is configured. You can use all 50 built-in images offline or configure an optional HTTPS endpoint.");
      return;
    }
    if (!prompt) {
      showAiError("Please enter a description for the puzzle image.");
      return;
    }
    btnAiGenerate.disabled = true;
    aiLoading.hidden = false;
    aiPreviewCard.hidden = true;
    try {
      const result = await AI.generateImage({ prompt, style });
      if (pendingAiResult && pendingAiResult.url) URL.revokeObjectURL(pendingAiResult.url);
      const url = URL.createObjectURL(result.blob);
      pendingAiResult = { blob: result.blob, url, prompt: result.prompt, style: result.style };
      aiPreviewImg.src = url;
      aiPreviewCard.hidden = false;
      showToast("AI image generated!");
    } catch (err) {
      showAiError(err && err.message ? err.message : "Image generation failed.");
    } finally {
      aiLoading.hidden = true;
      btnAiGenerate.disabled = false;
    }
  }

  async function saveAiResult(startImmediately) {
    if (!pendingAiResult) return;
    const img = new Image();
    img.src = pendingAiResult.url;
    await new Promise((res) => { img.onload = res; img.onerror = res; });
    const thumbCanvas = document.createElement("canvas");
    thumbCanvas.width = 320;
    thumbCanvas.height = 240;
    thumbCanvas.getContext("2d").drawImage(img, 0, 0, 320, 240);
    const thumbBlob = await canvasToBlob(thumbCanvas, "image/webp", 0.78);

    const record = {
      id: "ai-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
      name: pendingAiResult.prompt.slice(0, 38) || "AI Puzzle",
      category: `AI • ${pendingAiResult.style}`,
      source: "ai",
      width: img.naturalWidth || 800,
      height: img.naturalHeight || 600,
      blob: pendingAiResult.blob,
      thumbBlob,
      createdAt: Date.now()
    };
    await S.saveImageRecord(record);
    await refreshUploadsGallery();
    showToast("AI image saved locally in My Images.");
    if (startImmediately) startStoredImagePuzzle(record);
  }

  // ---------------- Continue / Completed / Stats ----------------
  async function refreshContinueButton() {
    savedProgressCache = await S.loadProgress();
    if (!navContinue || !navContinueMeta) return;
    if (savedProgressCache && Array.isArray(savedProgressCache.pieces)) {
      const placed = savedProgressCache.pieces.filter((p) => p.location === "placed").length;
      const total = savedProgressCache.pieces.length;
      navContinue.disabled = false;
      navContinueMeta.textContent = `${savedProgressCache.name} (${placed}/${total})`;
    } else {
      navContinue.disabled = true;
      navContinueMeta.textContent = "No saved puzzle yet";
    }
  }

  function renderCompletedStats() {
    const stats = S.getMeta().stats;
    if (navCompletedCount) navCompletedCount.textContent = `${stats.totalCompleted} completed`;
    if (statTotalCompleted) statTotalCompleted.textContent = String(stats.totalCompleted);
    if (statUniqueCompleted) {
      statUniqueCompleted.textContent = `${Object.keys(stats.completedBuiltIn).length} / ${manifestImages.length || 50}`;
    }
    if (statDailyCompleted) statDailyCompleted.textContent = String(Object.keys(stats.completedDaily).length);
    if (statBestTime) {
      const times = Object.values(stats.bestTimes).map((b) => b.timeSec);
      statBestTime.textContent = times.length ? M.formatTime(Math.min.apply(null, times)) : "—";
    }

    // Recently played strip
    if (recentPlayedSection && recentPlayedList) {
      const recent = (stats.recentlyPlayed || []).filter((r) => r.source === "builtin" && r.thumb);
      recentPlayedSection.hidden = recent.length === 0;
      recentPlayedList.innerHTML = "";
      recent.slice(0, 6).forEach((r) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "recent-chip";
        const img = document.createElement("img");
        img.src = r.thumb;
        img.alt = "";
        const span = document.createElement("span");
        span.textContent = r.name;
        btn.appendChild(img);
        btn.appendChild(span);
        btn.addEventListener("click", () => {
          const found = manifestImages.find((m) => m.id === r.id);
          if (found) startBuiltInPuzzle(found);
        });
        recentPlayedList.appendChild(btn);
      });
    }

    // History list
    if (completedList && completedEmpty) {
      completedList.innerHTML = "";
      const hist = stats.history || [];
      completedEmpty.hidden = hist.length > 0;
      hist.forEach((h) => {
        const row = document.createElement("div");
        row.className = "comp-item";
        if (h.thumb) {
          const img = document.createElement("img");
          img.src = h.thumb;
          img.alt = h.name;
          img.loading = "lazy";
          row.appendChild(img);
        }
        const meta = document.createElement("div");
        meta.className = "comp-meta";
        const strong = document.createElement("strong");
        strong.textContent = h.name;
        const small = document.createElement("small");
        small.textContent = `${h.pieces} pcs • ${h.mode} • ${M.formatTime(h.timeSec)} • ${h.moves} moves`;
        meta.appendChild(strong);
        meta.appendChild(small);
        row.appendChild(meta);
        completedList.appendChild(row);
      });
    }
  }

  // ---------------- Launch / Gameplay Lifecycle ----------------
  function loadImageElement(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Image failed to load"));
      img.src = src;
    });
  }

  async function launchPuzzle(imageSrc, config, isObjectUrl) {
    revokePlayUrl();
    if (isObjectUrl) activePlayUrl = imageSrc;

    screenMenu.hidden = true;
    screenPlay.hidden = false;
    pauseOverlay.hidden = true;
    document.body.classList.add("mode-playing");
    if (boardLoading) boardLoading.hidden = false;

    try {
      const imgEl = await loadImageElement(imageSrc);
      if (refImage) refImage.src = imageSrc;
      if (previewModalImg) previewModalImg.src = imageSrc;
      if (completePreview) completePreview.src = imageSrc;

      if (engine) engine.destroy();
      engine = E.createEngine({
        canvas: puzzleCanvas,
        trayEl: pieceTray,
        ghostLayer: dragGhostLayer,
        callbacks: {
          onStateChange: updateHud,
          onTick: updateHudTimer,
          onTrayChange: (count) => { if (trayCount) trayCount.textContent = `Pieces (${count})`; },
          onComplete: handlePuzzleComplete,
          onTimeUp: handleTimeUp
        }
      });

      activePuzzleMeta = { ...config, src: isObjectUrl ? null : imageSrc };
      engine.start(imgEl, config);

      // Update title bar
      const diff = M.getDifficultyInfo(config.pieces);
      if (hudTitle) hudTitle.textContent = config.name;
      const modeLabel = config.dailyDate ? "Daily" : (config.mode === "challenge" ? "Challenge" : "Relax");
      if (hudMeta) hudMeta.textContent = `${diff.label} (${config.pieces}) • ${modeLabel}`;
      if (btnRotatePiece) btnRotatePiece.hidden = !config.rotatePieces;
      if (btnRefOverlay) btnRefOverlay.setAttribute("aria-pressed", config.showOverlay !== false ? "true" : "false");
      if (chkModalOverlay) chkModalOverlay.checked = config.showOverlay !== false;

      S.recordRecent({
        id: config.imageId,
        source: config.source,
        name: config.name,
        thumb: config.thumb || ""
      });
    } catch (err) {
      console.error("[Jigsaw] Failed to start puzzle:", err);
      showToast("Could not load this puzzle image.");
      returnToMenu();
    } finally {
      if (boardLoading) boardLoading.hidden = true;
    }
  }

  function startBuiltInPuzzle(item, extra) {
    const s = S.getMeta().settings;
    const opts = extra || {};
    return launchPuzzle(item.file, {
      imageId: item.id,
      source: "builtin",
      name: item.name,
      category: item.category,
      file: item.file,
      thumb: item.thumb,
      pieces: opts.pieces || s.difficulty,
      mode: opts.dailyDate ? "relax" : s.mode,
      dailyDate: opts.dailyDate || null,
      countdownEnabled: !opts.dailyDate && s.mode === "challenge" && s.countdown,
      rotatePieces: s.rotatePieces,
      snapTolerance: s.snapTolerance,
      showOverlay: s.showOverlay
    }, false);
  }

  async function startStoredImagePuzzle(record) {
    if (!record || !record.blob) {
      showToast("Image file is missing. Try re-uploading it.");
      return;
    }
    const s = S.getMeta().settings;
    const url = URL.createObjectURL(record.blob);
    launchPuzzle(url, {
      imageId: record.id,
      source: record.source || "upload",
      name: record.name,
      category: record.category || "My Upload",
      pieces: s.difficulty,
      mode: s.mode,
      countdownEnabled: s.mode === "challenge" && s.countdown,
      rotatePieces: s.rotatePieces,
      snapTolerance: s.snapTolerance,
      showOverlay: s.showOverlay
    }, true);
  }

  async function resumeSavedPuzzle() {
    const saved = await S.loadProgress();
    if (!saved || !Array.isArray(saved.pieces)) {
      showToast("No unfinished puzzle found.");
      return;
    }
    let src = saved.file || "";
    let isObj = false;
    if (saved.source === "upload" || saved.source === "ai") {
      const rec = await S.getImageRecord(saved.imageId);
      if (!rec || !rec.blob) {
        await S.clearProgress();
        refreshContinueButton();
        showToast("The saved custom image was deleted.");
        return;
      }
      src = URL.createObjectURL(rec.blob);
      isObj = true;
    }
    launchPuzzle(src, {
      imageId: saved.imageId,
      source: saved.source,
      name: saved.name,
      category: saved.category,
      file: saved.file,
      thumb: saved.thumb,
      pieces: saved.pieces.length,
      mode: saved.mode,
      dailyDate: saved.dailyDate,
      countdownEnabled: saved.countdownEnabled,
      countdownLimitSec: saved.countdownLimitSec,
      rotatePieces: saved.rotateMode,
      snapTolerance: saved.snapTolerance,
      showOverlay: saved.showOverlay,
      seed: saved.seed,
      moves: saved.moves,
      elapsedSec: saved.elapsedSec,
      hintsLeft: saved.hintsLeft,
      trayOrder: saved.trayOrder,
      zOrder: saved.zOrder,
      savedPieces: saved.pieces
    }, isObj);
  }

  function updateHud(h) {
    if (!h) return;
    if (hudPercent) hudPercent.textContent = h.percent + "%";
    if (hudMoves) hudMoves.textContent = String(h.moves);
    if (sidePlaced) sidePlaced.textContent = String(h.placed);
    if (sideTotal) sideTotal.textContent = String(h.total);
    if (playProgressFill) playProgressFill.style.width = h.percent + "%";
    if (playProgressBar) playProgressBar.setAttribute("aria-valuenow", String(h.percent));
    if (btnUndo) btnUndo.disabled = !h.canUndo;
    const hintText = h.mode === "challenge" ? String(h.hintsLeft) : "∞";
    if (sideHints) sideHints.textContent = hintText;
    if (ctrlHintsBadge) ctrlHintsBadge.textContent = h.mode === "challenge" ? `(${h.hintsLeft})` : "";
    updateHudTimer(h);
  }

  function updateHudTimer(h) {
    if (!h || !hudTimer) return;
    hudTimer.textContent = M.formatTime(h.displaySec);
  }

  function handlePuzzleComplete(h) {
    S.clearProgress();
    const res = S.recordCompletion({
      imageId: h.imageId,
      source: h.source,
      name: h.name,
      thumb: activePuzzleMeta ? activePuzzleMeta.thumb : "",
      pieces: h.total,
      mode: h.dailyDate ? "daily" : h.mode,
      dailyDate: h.dailyDate,
      timeSec: h.elapsedSec,
      moves: h.moves
    });

    completeBadge.textContent = "🎉";
    completeTitle.textContent = "Puzzle Complete!";
    completeSubtitle.textContent = h.dailyDate
      ? `Today's Daily Puzzle ("${h.name}") is complete!`
      : `You completed "${h.name}" with ${h.total} pieces!`;
    resTime.textContent = M.formatTime(h.elapsedSec);
    resMoves.textContent = String(h.moves);
    resBestChip.hidden = !res.isNewBest;
    btnCompleteNext.hidden = h.source !== "builtin";
    fireConfetti();
    openModal(modalComplete);
    announce("Congratulations! Puzzle complete!");
  }

  function handleTimeUp(h) {
    S.clearProgress();
    completeBadge.textContent = "⏰";
    completeTitle.textContent = "Time's Up!";
    completeSubtitle.textContent = `You placed ${h.placed} of ${h.total} pieces. Try again or switch to Relax Mode!`;
    resTime.textContent = M.formatTime(h.elapsedSec);
    resMoves.textContent = String(h.moves);
    resBestChip.hidden = true;
    btnCompleteNext.hidden = true;
    openModal(modalComplete);
  }

  function returnToMenu() {
    stopConfetti();
    if (engine) { engine.destroy(); engine = null; }
    revokePlayUrl();
    pauseOverlay.hidden = true;
    document.body.classList.remove("mode-playing");
    screenPlay.hidden = true;
    screenMenu.hidden = false;
    renderGallery();
    renderDailyCard();
    renderCompletedStats();
    refreshContinueButton();
  }

  function restartCurrentPuzzle() {
    if (!activePuzzleMeta) return;
    if (activePuzzleMeta.source === "builtin") {
      const item = manifestImages.find((m) => m.id === activePuzzleMeta.imageId);
      if (item) startBuiltInPuzzle(item, { dailyDate: activePuzzleMeta.dailyDate, pieces: activePuzzleMeta.pieces });
    } else {
      S.getImageRecord(activePuzzleMeta.imageId).then((rec) => {
        if (rec) startStoredImagePuzzle(rec);
      });
    }
  }

  // ---------------- Subtle Confetti Celebration ----------------
  function stopConfetti() {
    if (confettiRaf) { cancelAnimationFrame(confettiRaf); confettiRaf = 0; }
    if (confettiCanvas) {
      const cctx = confettiCanvas.getContext("2d");
      cctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
    }
  }

  function fireConfetti() {
    if (window.GPG && window.GPG.a11y && window.GPG.a11y.prefersReducedMotion()) return;
    if (!confettiCanvas) return;
    confettiCanvas.width = window.innerWidth;
    confettiCanvas.height = window.innerHeight;
    const cctx = confettiCanvas.getContext("2d");
    const colors = ["#4e9af1", "#ffd166", "#58c78a", "#c8431e", "#9d4edd"];
    const parts = Array.from({ length: 65 }, () => ({
      x: Math.random() * confettiCanvas.width,
      y: -15 - Math.random() * 140,
      w: 6 + Math.random() * 6,
      h: 4 + Math.random() * 5,
      vx: (Math.random() - 0.5) * 2.6,
      vy: 2.2 + Math.random() * 3.0,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.14,
      color: colors[Math.floor(Math.random() * colors.length)]
    }));
    let frames = 0;
    function step() {
      cctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
      let alive = 0;
      for (const p of parts) {
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vr;
        if (p.y < confettiCanvas.height + 20) alive++;
        cctx.save();
        cctx.translate(p.x, p.y);
        cctx.rotate(p.rot);
        cctx.fillStyle = p.color;
        cctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        cctx.restore();
      }
      frames++;
      if (alive > 0 && frames < 220) confettiRaf = requestAnimationFrame(step);
      else stopConfetti();
    }
    stopConfetti();
    confettiRaf = requestAnimationFrame(step);
  }

  // ---------------- Wire Events ----------------
  function bindEvents() {
    // Sound toggles
    soundBtns.forEach((b) => b.addEventListener("click", () => {
      const next = !S.getMeta().settings.soundEnabled;
      S.updateSettings({ soundEnabled: next });
      syncSoundButtons();
      if (next) { A.unlock(); A.playClick(); }
    }));

    // Fullscreen toggles
    if (window.GPG && window.GPG.fullscreen) {
      fsBtns.forEach((b) => window.GPG.fullscreen.bindButton(b));
    }

    // Main menu nav tabs
    navTabs.forEach((b) => b.addEventListener("click", () => {
      A.unlock();
      A.playClick();
      switchTab(b.getAttribute("data-tab"));
    }));
    if (navContinue) navContinue.addEventListener("click", () => { A.unlock(); resumeSavedPuzzle(); });

    // Setup bar
    if (selectDifficulty) {
      selectDifficulty.addEventListener("change", () => {
        S.updateSettings({ difficulty: Number(selectDifficulty.value) });
      });
    }
    modeBtns.forEach((btn) => btn.addEventListener("click", () => {
      S.updateSettings({ mode: btn.getAttribute("data-mode") });
      syncSetupUI();
    }));
    if (chkCountdown) chkCountdown.addEventListener("change", () => S.updateSettings({ countdown: chkCountdown.checked }));
    if (chkRotatePieces) chkRotatePieces.addEventListener("change", () => {
      S.updateSettings({ rotatePieces: chkRotatePieces.checked });
      if (optDefaultRotate) optDefaultRotate.checked = chkRotatePieces.checked;
    });

    // Gallery search
    if (gallerySearch) {
      gallerySearch.addEventListener("input", () => {
        searchQuery = gallerySearch.value;
        renderGallery();
      });
    }
    if (btnResetGalleryFilter) {
      btnResetGalleryFilter.addEventListener("click", () => {
        activeCategory = "All";
        searchQuery = "";
        if (gallerySearch) gallerySearch.value = "";
        renderCategoryPills();
        renderGallery();
      });
    }

    // Uploads & folder browsing
    syncFolderCapabilityUI();
    if (btnTriggerUpload) btnTriggerUpload.addEventListener("click", () => uploadInput && uploadInput.click());
    if (btnBrowseFolder) btnBrowseFolder.addEventListener("click", handleBrowseFolder);
    if (btnClearLibrary) {
      btnClearLibrary.addEventListener("click", () => {
        askConfirm(
          "Clear My Images Library?",
          "This removes all saved copies from Jigsaw Puzzle's local browser library. Your original photos stored on your device will NOT be deleted.",
          async () => {
            await S.clearAllImageRecords();
            await refreshUploadsGallery();
            await refreshContinueButton();
            showToast("Saved image library cleared.");
          },
          "Clear Library"
        );
      });
    }
    if (uploadDropzone) {
      uploadDropzone.addEventListener("click", () => uploadInput && uploadInput.click());
      uploadDropzone.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); uploadInput && uploadInput.click(); }
      });
      uploadDropzone.addEventListener("dragover", (e) => { e.preventDefault(); uploadDropzone.classList.add("drag-over"); });
      uploadDropzone.addEventListener("dragleave", () => uploadDropzone.classList.remove("drag-over"));
      uploadDropzone.addEventListener("drop", (e) => {
        e.preventDefault();
        uploadDropzone.classList.remove("drag-over");
        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
          handleSelectedFiles(e.dataTransfer.files, "Dropped Photos");
        }
      });
    }
    if (uploadInput) {
      uploadInput.addEventListener("change", () => {
        const files = uploadInput.files ? Array.from(uploadInput.files) : [];
        uploadInput.value = "";
        if (files.length) handleSelectedFiles(files, "Selected Photos");
      });
    }
    if (uploadFolderInput) {
      uploadFolderInput.addEventListener("change", () => {
        const files = uploadFolderInput.files ? Array.from(uploadFolderInput.files) : [];
        uploadFolderInput.value = "";
        if (files.length) openBatchImportModal(files, "Selected Folder Images", []);
      });
    }
    if (btnBatchSelectAll) btnBatchSelectAll.addEventListener("click", () => {
      batchItems.forEach((it) => { it.selected = true; });
      if (batchGrid) {
        batchGrid.querySelectorAll(".batch-card").forEach((c) => {
          c.classList.add("is-selected");
          const cb = c.querySelector(".batch-card-check");
          if (cb) cb.checked = true;
        });
      }
      updateBatchCountUI();
    });
    if (btnBatchSelectNone) btnBatchSelectNone.addEventListener("click", () => {
      batchItems.forEach((it) => { it.selected = false; });
      if (batchGrid) {
        batchGrid.querySelectorAll(".batch-card").forEach((c) => {
          c.classList.remove("is-selected");
          const cb = c.querySelector(".batch-card-check");
          if (cb) cb.checked = false;
        });
      }
      updateBatchCountUI();
    });
    if (btnBatchImport) btnBatchImport.addEventListener("click", importSelectedBatchItems);

    // Crop modal drag/pan/zoom/rotate
    let cropDrag = null;
    if (cropStage) {
      cropStage.addEventListener("pointerdown", (e) => {
        if (!pendingUpload) return;
        cropDrag = { x: e.clientX, y: e.clientY, px: pendingUpload.panX, py: pendingUpload.panY };
        e.preventDefault();
      });
      window.addEventListener("pointermove", (e) => {
        if (!cropDrag || !pendingUpload) return;
        pendingUpload.panX = cropDrag.px + (e.clientX - cropDrag.x) * 1.4;
        pendingUpload.panY = cropDrag.py + (e.clientY - cropDrag.y) * 1.4;
        renderCropCanvas();
      });
      window.addEventListener("pointerup", () => { cropDrag = null; });
    }
    if (cropZoom) cropZoom.addEventListener("input", () => {
      if (!pendingUpload) return;
      pendingUpload.zoom = Number(cropZoom.value) / 100;
      cropZoomVal.textContent = cropZoom.value + "%";
      renderCropCanvas();
    });
    if (cropAspect) cropAspect.addEventListener("change", () => {
      if (!pendingUpload) return;
      pendingUpload.aspectMode = cropAspect.value;
      renderCropCanvas();
    });
    if (btnCropRotLeft) btnCropRotLeft.addEventListener("click", () => {
      if (!pendingUpload) return;
      pendingUpload.rotDeg = (pendingUpload.rotDeg + 270) % 360;
      renderCropCanvas();
    });
    if (btnCropRotRight) btnCropRotRight.addEventListener("click", () => {
      if (!pendingUpload) return;
      pendingUpload.rotDeg = (pendingUpload.rotDeg + 90) % 360;
      renderCropCanvas();
    });
    if (btnCropSave) btnCropSave.addEventListener("click", () => savePreparedUpload(false));
    if (btnCropStart) btnCropStart.addEventListener("click", () => savePreparedUpload(true));

    // AI events
    if (btnAiBrowseBuiltin) btnAiBrowseBuiltin.addEventListener("click", () => switchTab("gallery"));
    if (btnAiOpenConfig) btnAiOpenConfig.addEventListener("click", () => {
      aiConfigBox.hidden = !aiConfigBox.hidden;
    });
    if (btnAiSaveEndpoint) btnAiSaveEndpoint.addEventListener("click", () => {
      const check = AI.validateEndpoint(aiEndpointInput.value);
      if (!check.valid && aiEndpointInput.value.trim()) {
        showAiError(check.reason);
        return;
      }
      S.updateSettings({ aiEndpoint: check.url });
      showAiError("");
      syncAiUI();
      showToast(check.url ? "AI endpoint configured." : "AI endpoint cleared.");
    });
    if (btnAiClearEndpoint) btnAiClearEndpoint.addEventListener("click", () => {
      aiEndpointInput.value = "";
      S.updateSettings({ aiEndpoint: "" });
      showAiError("");
      syncAiUI();
      showToast("AI endpoint cleared.");
    });
    document.querySelectorAll(".chip-btn[data-prompt]").forEach((chip) => {
      chip.addEventListener("click", () => {
        aiPrompt.value = chip.getAttribute("data-prompt");
        aiPrompt.focus();
      });
    });
    if (btnAiGenerate) btnAiGenerate.addEventListener("click", runAiGeneration);
    if (btnAiRegenerate) btnAiRegenerate.addEventListener("click", runAiGeneration);
    if (btnAiSaveImage) btnAiSaveImage.addEventListener("click", () => saveAiResult(false));
    if (btnAiStartPuzzle) btnAiStartPuzzle.addEventListener("click", () => saveAiResult(true));

    // Settings
    if (optSound) optSound.addEventListener("change", () => {
      S.updateSettings({ soundEnabled: optSound.checked });
      syncSoundButtons();
    });
    if (optVolume) optVolume.addEventListener("input", () => {
      const v = Number(optVolume.value) / 100;
      S.updateSettings({ volume: v });
      volumeLabel.textContent = optVolume.value + "%";
    });
    if (optSnapHint) optSnapHint.addEventListener("change", () => S.updateSettings({ showOverlay: optSnapHint.checked }));
    if (optDefaultRotate) optDefaultRotate.addEventListener("change", () => {
      S.updateSettings({ rotatePieces: optDefaultRotate.checked });
      if (chkRotatePieces) chkRotatePieces.checked = optDefaultRotate.checked;
    });
    if (optSnapTolerance) optSnapTolerance.addEventListener("change", () => S.updateSettings({ snapTolerance: Number(optSnapTolerance.value) }));
    if (optMaxUpload) optMaxUpload.addEventListener("change", () => {
      S.updateSettings({ maxUploadMB: Number(optMaxUpload.value) });
      if (maxUploadMb) maxUploadMb.textContent = optMaxUpload.value;
    });
    if (btnResetProgress) btnResetProgress.addEventListener("click", () => {
      askConfirm(
        "Reset Progress?",
        "This clears your completion history, best times, saved puzzle, and settings. Uploaded photos remain in My Images.",
        async () => {
          await S.clearProgress();
          S.resetStatsAndSettings(false);
          syncSetupUI();
          renderGallery();
          renderDailyCard();
          renderCompletedStats();
          refreshContinueButton();
          showToast("Progress and settings reset.");
        },
        "Reset"
      );
    });

    // Gameplay controls
    if (btnGameBack) btnGameBack.addEventListener("click", returnToMenu);
    if (btnUndo) btnUndo.addEventListener("click", () => engine && engine.undo());
    if (btnRotatePiece) btnRotatePiece.addEventListener("click", () => engine && engine.rotatePiece());
    if (btnShuffleTray) btnShuffleTray.addEventListener("click", () => engine && engine.shuffleTray());
    if (btnHint) btnHint.addEventListener("click", () => {
      if (!engine) return;
      const res = engine.useHint();
      if (!res.ok && res.reason === "no_hints") showToast("No hints remaining in Challenge Mode!");
    });
    if (btnRefOverlay) btnRefOverlay.addEventListener("click", () => {
      if (!engine) return;
      const next = btnRefOverlay.getAttribute("aria-pressed") !== "true";
      btnRefOverlay.setAttribute("aria-pressed", next ? "true" : "false");
      if (chkModalOverlay) chkModalOverlay.checked = next;
      engine.setOverlay(next);
    });
    if (chkModalOverlay) chkModalOverlay.addEventListener("change", () => {
      if (!engine) return;
      if (btnRefOverlay) btnRefOverlay.setAttribute("aria-pressed", chkModalOverlay.checked ? "true" : "false");
      engine.setOverlay(chkModalOverlay.checked);
    });
    if (btnPreviewRef) btnPreviewRef.addEventListener("click", () => openModal(modalPreview));
    if (btnPause) btnPause.addEventListener("click", () => {
      if (!engine) return;
      engine.setPaused(true);
      openModal(pauseOverlay);
    });
    if (btnResume) btnResume.addEventListener("click", () => {
      closeModal(pauseOverlay);
      if (engine) engine.setPaused(false);
    });
    if (btnPauseRestart) btnPauseRestart.addEventListener("click", () => {
      closeModal(pauseOverlay);
      restartCurrentPuzzle();
    });
    if (btnPauseMenu) btnPauseMenu.addEventListener("click", () => {
      closeModal(pauseOverlay);
      returnToMenu();
    });
    if (btnRestart) btnRestart.addEventListener("click", () => {
      askConfirm("Restart Puzzle?", "Shuffle all pieces and start this puzzle again?", restartCurrentPuzzle, "Restart");
    });

    // Completion modal
    if (btnCompleteReplay) btnCompleteReplay.addEventListener("click", () => {
      closeModal(modalComplete);
      stopConfetti();
      restartCurrentPuzzle();
    });
    if (btnCompleteMenu) btnCompleteMenu.addEventListener("click", () => {
      closeModal(modalComplete);
      returnToMenu();
    });
    if (btnCompleteNext) btnCompleteNext.addEventListener("click", () => {
      closeModal(modalComplete);
      stopConfetti();
      const idx = manifestImages.findIndex((m) => activePuzzleMeta && m.id === activePuzzleMeta.imageId);
      const next = manifestImages[(idx + 1) % Math.max(1, manifestImages.length)];
      if (next) startBuiltInPuzzle(next);
    });

    // Generic modal close buttons
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-close-modal");
        const el = document.getElementById(id);
        if (id === "modal-crop") cleanupPendingUpload();
        if (id === "modal-batch-import") cleanupBatchItems();
        closeModal(el);
      });
    });

    // Confirm modal buttons
    if (btnConfirmCancel) btnConfirmCancel.addEventListener("click", () => { confirmCallback = null; closeModal(modalConfirm); });
    if (btnConfirmOk) btnConfirmOk.addEventListener("click", () => {
      const cb = confirmCallback;
      confirmCallback = null;
      closeModal(modalConfirm);
      if (cb) cb();
    });

    // Global keyboard shortcuts
    window.addEventListener("keydown", (e) => {
      if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA" || e.target.tagName === "SELECT")) return;
      if (e.key === "m" || e.key === "M") {
        soundBtns[0] && soundBtns[0].click();
      } else if (e.key === "f" || e.key === "F") {
        if (window.GPG && window.GPG.fullscreen && window.GPG.fullscreen.isSupported()) {
          window.GPG.fullscreen.toggle();
        }
      } else if (!screenPlay.hidden && engine) {
        if (e.key === "z" || e.key === "Z") { e.preventDefault(); engine.undo(); }
        else if (e.key === "h" || e.key === "H") { e.preventDefault(); btnHint && btnHint.click(); }
        else if (e.key === "p" || e.key === "P") {
          e.preventDefault();
          if (pauseOverlay.hidden) btnPause.click();
          else btnResume.click();
        }
      }
    });

    // Resize & Android viewport sync
    const onResize = () => { if (engine && !screenPlay.hidden) engine.resize(); };
    window.addEventListener("resize", onResize, { passive: true });
    window.addEventListener("orientationchange", () => setTimeout(onResize, 120), { passive: true });
    if (window.GPG && window.GPG.viewport) {
      window.GPG.viewport.onResize(onResize);
    }

    // PWA install prompt
    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      if (btnInstall) btnInstall.hidden = false;
    });
    if (btnInstall) {
      btnInstall.addEventListener("click", async () => {
        if (!deferredInstallPrompt) return;
        deferredInstallPrompt.prompt();
        try { await deferredInstallPrompt.userChoice; } catch (err) { /* ignore */ }
        deferredInstallPrompt = null;
        btnInstall.hidden = true;
      });
    }
    window.addEventListener("appinstalled", () => {
      deferredInstallPrompt = null;
      if (btnInstall) btnInstall.hidden = true;
      showToast("Jigsaw Puzzle installed!");
    });
  }

  // Test & inspection hook
  window.__JIGSAW__ = {
    getManifest: () => manifestImages,
    getEngine: () => engine,
    getMeta: () => S.getMeta(),
    startBuiltInById: (id, extra) => {
      const item = manifestImages.find((m) => m.id === id);
      return item ? startBuiltInPuzzle(item, extra) : Promise.resolve();
    },
    switchTab
  };

  // ---------------- Boot ----------------
  async function init() {
    syncSetupUI();
    bindEvents();
    await loadManifest();
    await refreshUploadsGallery();
    await refreshContinueButton();

    if (window.GPG && window.GPG.registerSW) {
      if (document.readyState === "complete") {
        window.GPG.registerSW("./service-worker.js", "./");
      } else {
        window.addEventListener("load", () => {
          window.GPG.registerSW("./service-worker.js", "./");
        });
      }
    }
  }

  init();
})();
