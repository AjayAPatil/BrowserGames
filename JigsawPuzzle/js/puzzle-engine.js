/* ============================================================================
   Jigsaw Puzzle — Canvas Engine & Piece Interaction Controller
   - Pre-renders each interlocking piece once into an offscreen sprite canvas
     (crisp Bezier clip, subtle bevel highlight & dark edge) for 60 FPS drag
     even on 100-piece puzzles on mobile devices.
   - Reliable piece state:
       correctX, correctY   (normalized target slot center)
       currentX, currentY   (normalized current board center; synced w/ bx, by)
       isDragging           (true only during active pointer gesture)
       isPlaced             (true only when snapped to correct slot)
       isLocked             (true only when isPlaced === true)
   - Complete Pointer Events lifecycle (pointerdown, pointermove, pointerup,
     pointercancel) with accurate grab offsets and safe pointer capture.
   - Touch-safe (never scrolls page when dragging pieces).
   - Supports optional piece rotation, snapping, undo, hints, overlay toggle,
     pause/resume, countdown/elapsed timer, and full save/restore serialization.
   Exposed on window.JigsawEngine.
   ============================================================================ */
(function (root) {
  "use strict";

  const M = root.JigsawMath;
  const TAB_RATIO = 0.21;

  function createEngine(opts) {
    const canvas = opts.canvas;
    const ctx = canvas.getContext("2d");
    const trayEl = opts.trayEl;
    const ghostLayer = opts.ghostLayer;
    const callbacks = opts.callbacks || {};

    let state = null;
    let img = null;
    let sprites = []; // Array of { canvas, w, h, padX, padY } indexed by piece.id
    let trayCanvases = new Map(); // pieceId -> slot element
    let rafId = 0;
    let dirty = true;
    let tickTimer = null;
    let snapParticles = [];
    let hintedPieceId = null;
    let hintTimer = null;
    let selectedPieceId = null;
    let captureTarget = null;
    let capturePointerId = null;

    // Board layout in CSS px inside canvas
    let viewW = 600;
    let viewH = 420;
    let dpr = 1;
    let boardX = 0;
    let boardY = 0;
    let boardW = 400;
    let boardH = 300;
    let cellW = 100;
    let cellH = 75;

    // Active pointer drag state (shared between board & tray!)
    // { pieceId, fromTray, pointerId, ghost, startX, startY, offsetX, offsetY, moved, prev }
    let drag = null;

    function syncPieceCoords(piece) {
      piece.correctX = (piece.col + 0.5) / state.cols;
      piece.correctY = (piece.row + 0.5) / state.rows;
      piece.currentX = piece.bx;
      piece.currentY = piece.by;
      piece.isPlaced = piece.location === "placed";
      piece.isLocked = piece.isPlaced;
    }

    function ensureZOrderIncludesAllBoardPieces() {
      if (!state) return;
      const inZ = new Set(state.zOrder);
      for (const p of state.pieces) {
        if (p.location === "board" && !p.isLocked && !inZ.has(p.id)) {
          state.zOrder.push(p.id);
          inZ.add(p.id);
        }
      }
      // Remove stale IDs that are no longer loose on the board
      state.zOrder = state.zOrder.filter((id) => {
        const p = state.pieces[id];
        return p && p.location === "board" && !p.isLocked;
      });
    }

    function scheduleRender() {
      dirty = true;
      ensureLoop();
    }

    function destroySprites() {
      sprites.forEach((sp) => {
        if (sp && sp.canvas) {
          sp.canvas.width = 0;
          sp.canvas.height = 0;
        }
      });
      sprites = [];
      trayCanvases.clear();
      if (trayEl) trayEl.innerHTML = "";
      clearGhost();
    }

    function releaseActiveCapture() {
      if (captureTarget && capturePointerId != null) {
        try {
          if (captureTarget.hasPointerCapture && captureTarget.hasPointerCapture(capturePointerId)) {
            captureTarget.releasePointerCapture(capturePointerId);
          }
        } catch (err) {
          // Ignore browsers where pointer capture was already released
        }
      }
      captureTarget = null;
      capturePointerId = null;
    }

    function destroy() {
      stopTimer();
      releaseActiveCapture();
      drag = null;
      if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
      if (hintTimer) { clearTimeout(hintTimer); hintTimer = null; }
      detachEvents();
      destroySprites();
      img = null;
      state = null;
    }

    function clearGhost() {
      if (ghostLayer) ghostLayer.innerHTML = "";
    }

    function computeBoardRect() {
      if (!state || !img) return;
      const pad = Math.min(20, Math.max(8, Math.min(viewW, viewH) * 0.035));
      const availW = Math.max(120, viewW - pad * 2);
      const availH = Math.max(120, viewH - pad * 2);
      const aspect = state.aspect || (img.naturalWidth / Math.max(1, img.naturalHeight)) || (4 / 3);

      if (availW / availH > aspect) {
        boardH = availH;
        boardW = boardH * aspect;
      } else {
        boardW = availW;
        boardH = boardW / aspect;
      }
      boardX = Math.round((viewW - boardW) / 2);
      boardY = Math.round((viewH - boardH) / 2);
      cellW = boardW / state.cols;
      cellH = boardH / state.rows;
    }

    function resize() {
      if (!canvas || !canvas.parentElement) return;
      const rect = canvas.parentElement.getBoundingClientRect();
      viewW = Math.max(100, Math.floor(rect.width));
      viewH = Math.max(100, Math.floor(rect.height));
      dpr = Math.min(2, root.devicePixelRatio || 1);
      canvas.width = Math.round(viewW * dpr);
      canvas.height = Math.round(viewH * dpr);
      canvas.style.width = viewW + "px";
      canvas.style.height = viewH + "px";
      computeBoardRect();
      dirty = true;
      renderNow();
    }

    /**
     * Pre-render crisp offscreen sprites sized for smooth 100-piece mobile perf.
     */
    function buildPieceSprites() {
      destroySprites();
      const cols = state.cols;
      const rows = state.rows;
      // Cap sprite texture size so 100-piece puzzles stay fast & low-memory
      const maxBoardPx = state.pieces.length >= 64 ? 920 : 880;
      const aspect = state.aspect;
      let texW = maxBoardPx;
      let texH = maxBoardPx / aspect;
      if (texH > maxBoardPx) { texH = maxBoardPx; texW = texH * aspect; }

      const pw = texW / cols;
      const ph = texH / rows;
      const padX = Math.ceil(Math.max(pw, ph) * (TAB_RATIO + 0.06));
      const padY = Math.ceil(Math.max(pw, ph) * (TAB_RATIO + 0.06));
      const fullW = Math.ceil(pw + padX * 2);
      const fullH = Math.ceil(ph + padY * 2);

      // Draw source image scaled once onto a scratch canvas matching exact puzzle dims
      const srcCanvas = document.createElement("canvas");
      srcCanvas.width = Math.round(texW);
      srcCanvas.height = Math.round(texH);
      const sctx = srcCanvas.getContext("2d");
      sctx.drawImage(img, 0, 0, srcCanvas.width, srcCanvas.height);

      sprites = new Array(state.pieces.length);
      for (const piece of state.pieces) {
        const spCanvas = document.createElement("canvas");
        spCanvas.width = fullW;
        spCanvas.height = fullH;
        const pctx = spCanvas.getContext("2d");

        pctx.save();
        M.tracePiecePath(pctx, padX, padY, pw, ph, piece.edges, TAB_RATIO);
        pctx.clip();

        // Draw exact matching slice from source canvas (including neighbor bleed for tabs!)
        const sx = piece.col * pw - padX;
        const sy = piece.row * ph - padY;
        pctx.drawImage(srcCanvas, -sx, -sy);

        // Subtle inner highlight bevel
        pctx.strokeStyle = "rgba(255,255,255,0.42)";
        pctx.lineWidth = Math.max(2, Math.min(4, pw * 0.035));
        M.tracePiecePath(pctx, padX + 1, padY + 1, pw, ph, piece.edges, TAB_RATIO);
        pctx.stroke();
        pctx.restore();

        // Crisp ink outline for clear piece readability
        pctx.strokeStyle = "rgba(29,43,83,0.72)";
        pctx.lineWidth = Math.max(1.5, Math.min(2.8, pw * 0.022));
        pctx.lineJoin = "round";
        M.tracePiecePath(pctx, padX, padY, pw, ph, piece.edges, TAB_RATIO);
        pctx.stroke();

        sprites[piece.id] = {
          canvas: spCanvas,
          w: fullW,
          h: fullH,
          pw,
          ph,
          padX,
          padY
        };
      }

      srcCanvas.width = 0;
      srcCanvas.height = 0;
    }

    function renderTray() {
      if (!trayEl || !state) return;
      trayEl.innerHTML = "";
      trayCanvases.clear();
      const frag = document.createDocumentFragment();
      const inTray = state.trayOrder
        .map((id) => state.pieces[id])
        .filter((p) => p && p.location === "tray" && !p.isLocked);

      for (const piece of inTray) {
        const slot = document.createElement("div");
        slot.className = "tray-slot";
        if (piece.id === selectedPieceId) slot.classList.add("is-selected");
        if (piece.id === hintedPieceId) slot.classList.add("is-hinted");
        slot.setAttribute("role", "listitem");
        slot.setAttribute("tabindex", "0");
        slot.setAttribute("data-piece-id", String(piece.id));
        slot.setAttribute("aria-label", `Puzzle piece ${piece.id + 1}${state.rotateMode ? `, rotated ${piece.rotation}°` : ""}`);

        const sp = sprites[piece.id];
        if (sp) {
          const thumb = document.createElement("canvas");
          const sz = 76;
          thumb.width = sz;
          thumb.height = sz;
          const tctx = thumb.getContext("2d");
          const sc = Math.min((sz - 6) / sp.w, (sz - 6) / sp.h);
          tctx.save();
          tctx.translate(sz / 2, sz / 2);
          tctx.rotate(((piece.rotation || 0) * Math.PI) / 180);
          tctx.drawImage(sp.canvas, (-sp.w * sc) / 2, (-sp.h * sc) / 2, sp.w * sc, sp.h * sc);
          tctx.restore();
          slot.appendChild(thumb);
        }

        slot.addEventListener("pointerdown", onTrayPointerDown);
        slot.addEventListener("keydown", (e) => {
          if (e.key === "r" || e.key === "R") {
            e.preventDefault();
            rotatePiece(piece.id);
          } else if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            if (selectedPieceId === piece.id) {
              // Move piece to center of board for accessible keyboard placement
              placeOnBoard(piece.id, 0.5, 0.5);
            } else {
              selectPiece(piece.id);
            }
          }
        });

        trayCanvases.set(piece.id, slot);
        frag.appendChild(slot);
      }

      trayEl.appendChild(frag);
      if (callbacks.onTrayChange) callbacks.onTrayChange(inTray.length);
    }

    function updateTraySlotClasses() {
      trayCanvases.forEach((slot, id) => {
        slot.classList.toggle("is-selected", id === selectedPieceId);
        slot.classList.toggle("is-hinted", id === hintedPieceId);
      });
    }

    function redrawTraySlot(pieceId) {
      const slot = trayCanvases.get(pieceId);
      const piece = state && state.pieces[pieceId];
      const sp = sprites[pieceId];
      if (!slot || !piece || !sp) return;
      const thumb = slot.querySelector("canvas");
      if (!thumb) return;
      const tctx = thumb.getContext("2d");
      const sz = thumb.width;
      tctx.clearRect(0, 0, sz, sz);
      const sc = Math.min((sz - 6) / sp.w, (sz - 6) / sp.h);
      tctx.save();
      tctx.translate(sz / 2, sz / 2);
      tctx.rotate(((piece.rotation || 0) * Math.PI) / 180);
      tctx.drawImage(sp.canvas, (-sp.w * sc) / 2, (-sp.h * sc) / 2, sp.w * sc, sp.h * sc);
      tctx.restore();
    }

    function selectPiece(pieceId) {
      selectedPieceId = pieceId;
      updateTraySlotClasses();
      scheduleRender();
      if (callbacks.onSelectChange) callbacks.onSelectChange(pieceId);
    }

    function pushUndo(entry) {
      state.undoStack.push(entry);
      if (state.undoStack.length > 60) state.undoStack.shift();
      if (callbacks.onStateChange) callbacks.onStateChange(getHudState());
    }

    function addSnapParticles(cx, cy) {
      if (root.GPG && root.GPG.a11y && root.GPG.a11y.prefersReducedMotion()) return;
      const colors = ["#1f8f53", "#ffd166", "#4e9af1", "#fff"];
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + Math.random() * 0.3;
        const speed = 1.8 + Math.random() * 2.8;
        snapParticles.push({
          x: cx,
          y: cy,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          r: 3 + Math.random() * 3,
          life: 1,
          color: colors[i % colors.length]
        });
      }
      scheduleRender();
    }

    function getSnapDistPx() {
      const tol = state.snapTolerance || 0.38;
      return Math.max(18, Math.min(cellW, cellH) * tol);
    }

    function getPieceTargetCenter(piece) {
      return {
        x: boardX + (piece.col + 0.5) * cellW,
        y: boardY + (piece.row + 0.5) * cellH
      };
    }

    function getPieceScreenCenter(piece) {
      return {
        x: boardX + piece.bx * boardW,
        y: boardY + piece.by * boardH
      };
    }

    function clampBoardCenter(cx, cy) {
      const minX = Math.min(viewW / 2, Math.max(cellW * 0.35, 16));
      const maxX = Math.max(viewW / 2, Math.min(viewW - cellW * 0.35, viewW - 16));
      const minY = Math.min(viewH / 2, Math.max(cellH * 0.35, 16));
      const maxY = Math.max(viewH / 2, Math.min(viewH - cellH * 0.35, viewH - 16));
      return {
        x: Math.max(minX, Math.min(maxX, cx)),
        y: Math.max(minY, Math.min(maxY, cy))
      };
    }

    function trySnapOrDrop(piece, centerScreenX, centerScreenY, prevState) {
      // Never move or alter an already locked piece
      if (!piece || piece.isLocked || piece.isPlaced) return;

      const target = getPieceTargetCenter(piece);
      const dist = Math.hypot(centerScreenX - target.x, centerScreenY - target.y);
      const rotOk = !state.rotateMode || (piece.rotation % 360 === 0);

      // Clamp drop inside visible canvas boundaries so pieces never get lost off-screen
      const clamped = clampBoardCenter(centerScreenX, centerScreenY);

      piece.isDragging = false;
      state.moves += 1;

      if (dist <= getSnapDistPx() && rotOk) {
        // Correct placement -> snap accurately & lock permanently
        piece.location = "placed";
        piece.bx = (piece.col + 0.5) / state.cols;
        piece.by = (piece.row + 0.5) / state.rows;
        piece.rotation = 0;
        syncPieceCoords(piece); // sets isPlaced = true, isLocked = true
        state.zOrder = state.zOrder.filter((id) => id !== piece.id);
        if (hintedPieceId === piece.id) { hintedPieceId = null; }
        selectedPieceId = null;

        pushUndo({ pieceId: piece.id, prev: prevState });
        addSnapParticles(target.x, target.y);
        if (root.JigsawAudio) root.JigsawAudio.playCorrect();
        renderTray();
        scheduleRender();
        emitProgress();
        checkComplete();
      } else {
        // Incorrect placement -> remain movable & unlocked on the board!
        piece.location = "board";
        piece.bx = (clamped.x - boardX) / boardW;
        piece.by = (clamped.y - boardY) / boardH;
        syncPieceCoords(piece); // sets isPlaced = false, isLocked = false
        // Bring newly dropped movable piece to the topmost foreground z-order
        state.zOrder = state.zOrder.filter((id) => id !== piece.id).concat([piece.id]);
        pushUndo({ pieceId: piece.id, prev: prevState });
        if (root.JigsawAudio) root.JigsawAudio.playPlace();
        selectedPieceId = piece.id;
        renderTray();
        scheduleRender();
        emitProgress();
      }
      saveCurrentProgress();
    }

    function placeOnBoard(pieceId, normX, normY) {
      const piece = state && state.pieces[pieceId];
      if (!piece || piece.isLocked || piece.location === "placed") return;
      const prev = { location: piece.location, bx: piece.bx, by: piece.by, rotation: piece.rotation };
      const sx = boardX + normX * boardW;
      const sy = boardY + normY * boardH;
      trySnapOrDrop(piece, sx, sy, prev);
    }

    function rotatePiece(pieceId) {
      const targetId = pieceId != null ? pieceId : selectedPieceId;
      if (targetId == null || !state || state.paused || state.completed) return false;
      const piece = state.pieces[targetId];
      if (!piece || piece.isLocked || piece.location === "placed") return false;
      const prev = { location: piece.location, bx: piece.bx, by: piece.by, rotation: piece.rotation };
      piece.rotation = ((piece.rotation || 0) + 90) % 360;
      pushUndo({ pieceId: piece.id, prev });
      if (root.JigsawAudio) root.JigsawAudio.playRotate();

      // Auto-snap if already sitting right on its target slot on board!
      if (piece.location === "board" && piece.rotation === 0) {
        const cur = getPieceScreenCenter(piece);
        const tgt = getPieceTargetCenter(piece);
        if (Math.hypot(cur.x - tgt.x, cur.y - tgt.y) <= getSnapDistPx()) {
          piece.location = "placed";
          piece.bx = (piece.col + 0.5) / state.cols;
          piece.by = (piece.row + 0.5) / state.rows;
          syncPieceCoords(piece);
          state.zOrder = state.zOrder.filter((id) => id !== piece.id);
          addSnapParticles(tgt.x, tgt.y);
          if (root.JigsawAudio) root.JigsawAudio.playCorrect();
          selectedPieceId = null;
          checkComplete();
        }
      }

      if (piece.location === "tray") redrawTraySlot(piece.id);
      scheduleRender();
      emitProgress();
      saveCurrentProgress();
      return true;
    }

    function undo() {
      if (!state || state.paused || state.completed || !state.undoStack.length) return false;
      const entry = state.undoStack.pop();
      const piece = state.pieces[entry.pieceId];
      if (!piece) return false;
      piece.location = entry.prev.location;
      piece.bx = entry.prev.bx;
      piece.by = entry.prev.by;
      piece.rotation = entry.prev.rotation;
      piece.isDragging = false;
      syncPieceCoords(piece);
      if (piece.location === "board") {
        state.zOrder = state.zOrder.filter((id) => id !== piece.id).concat([piece.id]);
      } else {
        state.zOrder = state.zOrder.filter((id) => id !== piece.id);
      }
      if (root.JigsawAudio) root.JigsawAudio.playUndo();
      renderTray();
      scheduleRender();
      emitProgress();
      saveCurrentProgress();
      return true;
    }

    function useHint() {
      if (!state || state.paused || state.completed) return { ok: false, reason: "inactive" };
      if (state.mode === "challenge" && state.hintsLeft <= 0) {
        return { ok: false, reason: "no_hints" };
      }
      const unplaced = state.pieces.filter((p) => !p.isLocked && p.location !== "placed");
      if (!unplaced.length) return { ok: false, reason: "done" };
      const chosen = unplaced[Math.floor(Math.random() * unplaced.length)];
      hintedPieceId = chosen.id;
      selectedPieceId = chosen.id;
      if (state.mode === "challenge") state.hintsLeft = Math.max(0, state.hintsLeft - 1);
      if (root.JigsawAudio) root.JigsawAudio.playHint();

      // Scroll hinted piece into view if it's in the tray
      const slot = trayCanvases.get(chosen.id);
      if (slot && typeof slot.scrollIntoView === "function") {
        slot.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
      }
      updateTraySlotClasses();
      scheduleRender();
      emitProgress();

      if (hintTimer) clearTimeout(hintTimer);
      hintTimer = setTimeout(() => {
        hintedPieceId = null;
        updateTraySlotClasses();
        scheduleRender();
      }, 4500);

      saveCurrentProgress();
      return { ok: true, pieceId: chosen.id };
    }

    function shuffleTray() {
      if (!state || state.paused) return;
      state.trayOrder = M.shuffleArray(state.trayOrder);
      renderTray();
      if (root.JigsawAudio) root.JigsawAudio.playClick();
      saveCurrentProgress();
    }

    function setOverlay(show) {
      if (!state) return;
      state.showOverlay = Boolean(show);
      dirty = true;
      renderNow();
      saveCurrentProgress();
    }

    function setPaused(paused) {
      if (!state || state.completed) return;
      state.paused = Boolean(paused);
      if (state.paused) {
        cancelActiveDrag();
        stopTimer();
        saveCurrentProgress();
      } else {
        startTimer();
      }
      if (callbacks.onStateChange) callbacks.onStateChange(getHudState());
    }

    function checkComplete() {
      if (!state || state.completed) return;
      const placed = state.pieces.filter((p) => p.isPlaced).length;
      if (placed === state.pieces.length) {
        state.completed = true;
        stopTimer();
        if (root.JigsawAudio) root.JigsawAudio.playComplete();
        if (callbacks.onComplete) callbacks.onComplete(getHudState());
      }
    }

    function startTimer() {
      stopTimer();
      if (!state || state.paused || state.completed) return;
      tickTimer = setInterval(() => {
        if (!state || state.paused || state.completed) return;
        state.elapsedSec += 1;
        if (state.mode === "challenge" && state.countdownEnabled && state.countdownLimitSec > 0) {
          const remaining = state.countdownLimitSec - state.elapsedSec;
          if (remaining <= 0) {
            state.completed = true;
            stopTimer();
            if (callbacks.onTimeUp) callbacks.onTimeUp(getHudState());
            return;
          }
        }
        if (callbacks.onTick) callbacks.onTick(getHudState());
      }, 1000);
    }

    function stopTimer() {
      if (tickTimer) { clearInterval(tickTimer); tickTimer = null; }
    }

    function getHudState() {
      if (!state) return null;
      const total = state.pieces.length;
      const placed = state.pieces.filter((p) => p.isPlaced).length;
      const percent = Math.round((placed / Math.max(1, total)) * 100);
      const displaySec =
        state.mode === "challenge" && state.countdownEnabled && state.countdownLimitSec > 0
          ? Math.max(0, state.countdownLimitSec - state.elapsedSec)
          : state.elapsedSec;
      return {
        imageId: state.imageId,
        source: state.source,
        name: state.name,
        category: state.category,
        total,
        placed,
        percent,
        moves: state.moves,
        elapsedSec: state.elapsedSec,
        displaySec,
        mode: state.mode,
        dailyDate: state.dailyDate || null,
        countdownEnabled: Boolean(state.countdownEnabled),
        rotateMode: Boolean(state.rotateMode),
        hintsLeft: state.mode === "challenge" ? state.hintsLeft : Infinity,
        canUndo: state.undoStack.length > 0,
        paused: Boolean(state.paused),
        completed: Boolean(state.completed),
        showOverlay: Boolean(state.showOverlay)
      };
    }

    function emitProgress() {
      if (callbacks.onStateChange) callbacks.onStateChange(getHudState());
    }

    function serializeProgress() {
      if (!state || state.completed) return null;
      ensureZOrderIncludesAllBoardPieces();
      return {
        imageId: state.imageId,
        source: state.source,
        name: state.name,
        category: state.category,
        thumb: state.source === "builtin" ? state.thumb : "",
        file: state.source === "builtin" ? state.file : "",
        cols: state.cols,
        rows: state.rows,
        aspect: state.aspect,
        seed: state.seed,
        mode: state.mode,
        dailyDate: state.dailyDate || null,
        countdownEnabled: state.countdownEnabled,
        countdownLimitSec: state.countdownLimitSec,
        rotateMode: state.rotateMode,
        snapTolerance: state.snapTolerance,
        showOverlay: state.showOverlay,
        moves: state.moves,
        elapsedSec: state.elapsedSec,
        hintsLeft: state.hintsLeft,
        trayOrder: state.trayOrder.slice(),
        zOrder: state.zOrder.slice(),
        pieces: state.pieces.map((p) => ({
          id: p.id,
          row: p.row,
          col: p.col,
          edges: p.edges,
          location: p.location,
          bx: p.bx,
          by: p.by,
          rotation: p.rotation,
          isPlaced: Boolean(p.isPlaced),
          isLocked: Boolean(p.isLocked)
        }))
      };
    }

    const saveCurrentProgress = (root.GPG && root.GPG.debounce)
      ? root.GPG.debounce(() => {
          if (root.JigsawStorage) root.JigsawStorage.saveProgress(serializeProgress());
        }, 180)
      : () => {
          if (root.JigsawStorage) root.JigsawStorage.saveProgress(serializeProgress());
        };

    // ---------------- Pointer Dragging (Board + Tray) ----------------
    function createGhostForPiece(pieceId, centerClientX, centerClientY) {
      clearGhost();
      const sp = sprites[pieceId];
      const piece = state.pieces[pieceId];
      if (!sp || !piece || !ghostLayer) return null;
      const gCanvas = document.createElement("canvas");
      gCanvas.className = "drag-ghost-canvas";
      const drawW = cellW * (sp.w / sp.pw);
      const drawH = cellH * (sp.h / sp.ph);
      gCanvas.width = Math.max(16, Math.round(drawW * dpr));
      gCanvas.height = Math.max(16, Math.round(drawH * dpr));
      gCanvas.style.width = drawW + "px";
      gCanvas.style.height = drawH + "px";
      const gctx = gCanvas.getContext("2d");
      gctx.drawImage(sp.canvas, 0, 0, gCanvas.width, gCanvas.height);
      gCanvas.style.transform = `rotate(${piece.rotation || 0}deg)`;
      gCanvas.style.left = (centerClientX - drawW / 2) + "px";
      gCanvas.style.top = (centerClientY - drawH / 2) + "px";
      ghostLayer.appendChild(gCanvas);
      return { canvas: gCanvas, drawW, drawH };
    }

    function moveGhost(centerClientX, centerClientY) {
      if (!drag || !drag.ghost) return;
      drag.ghost.canvas.style.left = (centerClientX - drag.ghost.drawW / 2) + "px";
      drag.ghost.canvas.style.top = (centerClientY - drag.ghost.drawH / 2) + "px";
    }

    function cancelActiveDrag() {
      if (!drag) return;
      const activeDrag = drag;
      drag = null;
      releaseActiveCapture();
      canvas.classList.remove("is-dragging");
      clearGhost();

      const piece = state && state.pieces[activeDrag.pieceId];
      if (piece) {
        piece.isDragging = false;
        // Restore piece safely to its pre-drag position without locking it
        piece.location = activeDrag.prev.location;
        piece.bx = activeDrag.prev.bx;
        piece.by = activeDrag.prev.by;
        piece.rotation = activeDrag.prev.rotation;
        syncPieceCoords(piece);
        const slot = trayCanvases.get(piece.id);
        if (slot) slot.style.opacity = "";
      }
      scheduleRender();
    }

    function onTrayPointerDown(e) {
      if (!state || state.paused || state.completed || drag) return;
      if (e.button !== undefined && e.button !== 0) return;
      const slot = e.currentTarget;
      const pieceId = Number(slot.getAttribute("data-piece-id"));
      const piece = state.pieces[pieceId];
      if (!piece || piece.location !== "tray" || piece.isLocked) return;

      if (root.JigsawAudio) root.JigsawAudio.unlock();
      if (root.JigsawAudio) root.JigsawAudio.playPickup();
      selectPiece(pieceId);

      const prev = { location: piece.location, bx: piece.bx, by: piece.by, rotation: piece.rotation };
      piece.isDragging = true;
      const ghost = createGhostForPiece(pieceId, e.clientX, e.clientY);
      drag = {
        pieceId,
        fromTray: true,
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        offsetX: 0,
        offsetY: 0,
        moved: false,
        ghost,
        prev
      };
      slot.style.opacity = "0.3";
      canvas.classList.add("is-dragging");
      e.preventDefault();
    }

    /**
     * Hit-test only movable (unlocked, unplaced) pieces currently resting on the board.
     * Pass 1: exact core body (0.5 * cell) topmost-first so neighboring tab margins never steal clicks.
     * Pass 2: wider tab margin (0.5 + tab overhang) topmost-first for generous touch selection.
     */
    function hitTestBoardPiece(canvasX, canvasY) {
      ensureZOrderIncludesAllBoardPieces();
      const passes = [0.5, 0.5 + TAB_RATIO * 0.55];
      for (const factor of passes) {
        for (let i = state.zOrder.length - 1; i >= 0; i--) {
          const id = state.zOrder[i];
          const p = state.pieces[id];
          if (!p || p.location !== "board" || p.isLocked || p.isPlaced) continue;
          const c = getPieceScreenCenter(p);
          const halfW = cellW * factor;
          const halfH = cellH * factor;
          const rotSwapped = (Math.abs(p.rotation || 0) % 180) !== 0;
          const bw = rotSwapped ? halfH : halfW;
          const bh = rotSwapped ? halfW : halfH;
          if (Math.abs(canvasX - c.x) <= bw && Math.abs(canvasY - c.y) <= bh) {
            return p;
          }
        }
      }
      return null;
    }

    function onCanvasPointerDown(e) {
      if (!state || state.paused || state.completed || drag) return;
      if (e.button !== undefined && e.button !== 0) return;
      const rect = canvas.getBoundingClientRect();
      const cx = e.clientX - rect.left;
      const cy = e.clientY - rect.top;
      const hit = hitTestBoardPiece(cx, cy);
      if (!hit) {
        selectedPieceId = null;
        updateTraySlotClasses();
        scheduleRender();
        return;
      }

      if (root.JigsawAudio) root.JigsawAudio.unlock();
      if (root.JigsawAudio) root.JigsawAudio.playPickup();

      // Bring selected movable piece immediately to foreground
      state.zOrder = state.zOrder.filter((id) => id !== hit.id).concat([hit.id]);
      selectPiece(hit.id);

      const pieceCenter = getPieceScreenCenter(hit);
      const offsetX = pieceCenter.x - cx;
      const offsetY = pieceCenter.y - cy;

      const prev = { location: hit.location, bx: hit.bx, by: hit.by, rotation: hit.rotation };
      hit.isDragging = true;

      // Capture pointer on canvas so dragging smoothly continues outside canvas bounds
      try {
        if (canvas.setPointerCapture) {
          canvas.setPointerCapture(e.pointerId);
          captureTarget = canvas;
          capturePointerId = e.pointerId;
        }
      } catch (err) {
        captureTarget = null;
        capturePointerId = null;
      }

      const ghost = createGhostForPiece(hit.id, e.clientX + offsetX, e.clientY + offsetY);
      drag = {
        pieceId: hit.id,
        fromTray: false,
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        offsetX,
        offsetY,
        moved: false,
        ghost,
        prev
      };
      canvas.classList.add("is-dragging");
      scheduleRender();
      e.preventDefault();
    }

    function onWindowPointerMove(e) {
      if (!drag || e.pointerId !== drag.pointerId) return;
      if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 5) {
        drag.moved = true;
      }
      moveGhost(e.clientX + drag.offsetX, e.clientY + drag.offsetY);
      e.preventDefault();
    }

    function onWindowPointerUp(e) {
      if (!drag || e.pointerId !== drag.pointerId) return;
      const activeDrag = drag;
      drag = null;
      releaseActiveCapture();
      canvas.classList.remove("is-dragging");
      clearGhost();

      const piece = state && state.pieces[activeDrag.pieceId];
      if (!piece) return;
      piece.isDragging = false;

      const slot = trayCanvases.get(piece.id);
      if (slot) slot.style.opacity = "";

      // Quick tap without dragging rotates piece if Rotate Mode is enabled!
      if (!activeDrag.moved) {
        if (state.rotateMode) {
          rotatePiece(piece.id);
        } else {
          scheduleRender();
        }
        return;
      }

      const boardRect = canvas.getBoundingClientRect();
      const dropX = (e.clientX + activeDrag.offsetX) - boardRect.left;
      const dropY = (e.clientY + activeDrag.offsetY) - boardRect.top;

      // Check if released inside board pane (with small forgiving margin)
      const overBoard =
        dropX >= -cellW * 0.4 &&
        dropX <= viewW + cellW * 0.4 &&
        dropY >= -cellH * 0.4 &&
        dropY <= viewH + cellH * 0.4;

      if (overBoard) {
        trySnapOrDrop(piece, dropX, dropY, activeDrag.prev);
      } else {
        // Released back over tray -> return movable piece to tray cleanly
        if (piece.location === "board" && !piece.isLocked) {
          piece.location = "tray";
          syncPieceCoords(piece);
          state.zOrder = state.zOrder.filter((id) => id !== piece.id);
          state.moves += 1;
          pushUndo({ pieceId: piece.id, prev: activeDrag.prev });
          renderTray();
          scheduleRender();
          emitProgress();
          saveCurrentProgress();
        } else {
          scheduleRender();
        }
      }
    }

    function onWindowPointerCancel(e) {
      if (!drag || (e.pointerId !== undefined && e.pointerId !== drag.pointerId)) return;
      cancelActiveDrag();
    }

    function onCanvasLostPointerCapture(e) {
      if (drag && !drag.fromTray && e.pointerId === drag.pointerId) {
        // Browser lost capture unexpectedly; don't lock or orphan the piece
        cancelActiveDrag();
      }
    }

    function onCanvasKeyDown(e) {
      if (!state || state.paused || state.completed) return;
      if (e.key === "r" || e.key === "R") {
        e.preventDefault();
        rotatePiece(selectedPieceId);
        return;
      }
      if (selectedPieceId == null) return;
      const piece = state.pieces[selectedPieceId];
      if (!piece || piece.location !== "board" || piece.isLocked) return;
      const step = 0.04;
      let handled = true;
      if (e.key === "ArrowLeft") piece.bx -= step;
      else if (e.key === "ArrowRight") piece.bx += step;
      else if (e.key === "ArrowUp") piece.by -= step;
      else if (e.key === "ArrowDown") piece.by += step;
      else if (e.key === "Enter" || e.key === " ") {
        const cur = getPieceScreenCenter(piece);
        trySnapOrDrop(piece, cur.x, cur.y, { location: piece.location, bx: piece.bx, by: piece.by, rotation: piece.rotation });
        return;
      } else {
        handled = false;
      }
      if (handled) {
        e.preventDefault();
        const clamped = clampBoardCenter(boardX + piece.bx * boardW, boardY + piece.by * boardH);
        piece.bx = (clamped.x - boardX) / boardW;
        piece.by = (clamped.y - boardY) / boardH;
        syncPieceCoords(piece);
        scheduleRender();
        saveCurrentProgress();
      }
    }

    function attachEvents() {
      canvas.addEventListener("pointerdown", onCanvasPointerDown);
      canvas.addEventListener("lostpointercapture", onCanvasLostPointerCapture);
      canvas.addEventListener("keydown", onCanvasKeyDown);
      root.addEventListener("pointermove", onWindowPointerMove, { passive: false });
      root.addEventListener("pointerup", onWindowPointerUp);
      root.addEventListener("pointercancel", onWindowPointerCancel);
    }

    function detachEvents() {
      if (!canvas) return;
      canvas.removeEventListener("pointerdown", onCanvasPointerDown);
      canvas.removeEventListener("lostpointercapture", onCanvasLostPointerCapture);
      canvas.removeEventListener("keydown", onCanvasKeyDown);
      root.removeEventListener("pointermove", onWindowPointerMove);
      root.removeEventListener("pointerup", onWindowPointerUp);
      root.removeEventListener("pointercancel", onWindowPointerCancel);
    }

    // ---------------- Render Loop (On-demand + Particles) ----------------
    function drawPiece(piece, xCenter, yCenter, alpha) {
      const sp = sprites[piece.id];
      if (!sp) return;
      const drawW = cellW * (sp.w / sp.pw);
      const drawH = cellH * (sp.h / sp.ph);
      ctx.save();
      ctx.globalAlpha = alpha == null ? 1 : alpha;
      ctx.translate(xCenter, yCenter);
      if (piece.rotation) ctx.rotate((piece.rotation * Math.PI) / 180);
      if (!piece.isLocked) {
        ctx.shadowColor = "rgba(29,43,83,0.28)";
        ctx.shadowBlur = 8;
        ctx.shadowOffsetY = 3;
      }
      ctx.drawImage(sp.canvas, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();
    }

    function renderNow() {
      if (!state || !img) return;
      ensureZOrderIncludesAllBoardPieces();

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, viewW, viewH);

      // Draw subtle board mat
      ctx.fillStyle = "#eef4fa";
      ctx.fillRect(boardX, boardY, boardW, boardH);

      // Optional faint guide picture overlay
      if (state.showOverlay) {
        ctx.save();
        ctx.globalAlpha = 0.22;
        ctx.drawImage(img, boardX, boardY, boardW, boardH);
        ctx.restore();
      }

      // Draw subtle interlocking slot grid lines for unplaced slots
      ctx.save();
      ctx.strokeStyle = "rgba(29,43,83,0.16)";
      ctx.lineWidth = 1;
      for (const p of state.pieces) {
        if (p.isPlaced) continue;
        M.tracePiecePath(
          ctx,
          boardX + p.col * cellW,
          boardY + p.row * cellH,
          cellW,
          cellH,
          p.edges,
          TAB_RATIO
        );
        ctx.stroke();
      }
      ctx.restore();

      // Draw placed & locked pieces cleanly flush onto board
      for (const p of state.pieces) {
        if (p.isPlaced) {
          const tgt = getPieceTargetCenter(p);
          drawPiece(p, tgt.x, tgt.y, 1);
        }
      }

      // Board outer frame
      ctx.strokeStyle = "#1d2b53";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(boardX, boardY, boardW, boardH);

      // Hint target slot glow
      if (hintedPieceId != null && state.pieces[hintedPieceId] && !state.pieces[hintedPieceId].isPlaced) {
        const hp = state.pieces[hintedPieceId];
        ctx.save();
        M.tracePiecePath(
          ctx,
          boardX + hp.col * cellW,
          boardY + hp.row * cellH,
          cellW,
          cellH,
          hp.edges,
          TAB_RATIO
        );
        ctx.fillStyle = "rgba(255, 209, 102, 0.42)";
        ctx.fill();
        ctx.strokeStyle = "#d98d0b";
        ctx.lineWidth = 3.5;
        ctx.stroke();
        ctx.restore();
      }

      // Draw loose (movable) pieces resting on board in foreground z-order
      for (const id of state.zOrder) {
        const p = state.pieces[id];
        if (!p || p.location !== "board" || p.isLocked || p.isDragging) continue;
        const c = getPieceScreenCenter(p);
        drawPiece(p, c.x, c.y, 1);
        if (p.id === selectedPieceId) {
          ctx.save();
          ctx.strokeStyle = "#c8431e";
          ctx.lineWidth = 2.2;
          ctx.setLineDash([5, 4]);
          ctx.strokeRect(c.x - cellW * 0.52, c.y - cellH * 0.52, cellW * 1.04, cellH * 1.04);
          ctx.restore();
        }
      }

      // Draw snap particles
      for (let i = snapParticles.length - 1; i >= 0; i--) {
        const pt = snapParticles[i];
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.life -= 0.045;
        if (pt.life <= 0) { snapParticles.splice(i, 1); continue; }
        ctx.globalAlpha = pt.life;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r * pt.life, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.restore();
    }

    function loop() {
      rafId = 0;
      if (dirty || snapParticles.length > 0) {
        dirty = false;
        renderNow();
      }
      if (snapParticles.length > 0) {
        rafId = requestAnimationFrame(loop);
      }
    }

    function ensureLoop() {
      if (!rafId) rafId = requestAnimationFrame(loop);
    }

    // ---------------- Public Start / Restore ----------------
    function start(imageEl, config) {
      img = imageEl;
      const diff = M.getDifficultyInfo(config.pieces);
      const cols = diff.cols;
      const rows = diff.rows;
      const seed = config.seed || Math.floor(Math.random() * 10000000);
      const aspect = Math.max(0.55, Math.min(1.85, (img.naturalWidth || 800) / Math.max(1, img.naturalHeight || 600)));

      const layout = config.savedPieces || M.generatePiecesLayout(cols, rows, seed);
      const pieces = layout.map((p) => {
        const location = p.location || "tray";
        const bx = typeof p.bx === "number" ? p.bx : 0.5;
        const by = typeof p.by === "number" ? p.by : 0.5;
        const isPlaced = location === "placed";
        return {
          id: p.id,
          row: p.row,
          col: p.col,
          edges: p.edges,
          location,
          bx,
          by,
          correctX: (p.col + 0.5) / cols,
          correctY: (p.row + 0.5) / rows,
          currentX: bx,
          currentY: by,
          rotation: typeof p.rotation === "number"
            ? p.rotation
            : (config.rotatePieces ? ([0, 90, 180, 270][Math.floor(Math.random() * 4)]) : 0),
          isDragging: false,
          isPlaced,
          isLocked: isPlaced
        };
      });

      state = {
        imageId: config.imageId,
        source: config.source || "builtin",
        name: config.name || "Puzzle",
        category: config.category || "",
        file: config.file || "",
        thumb: config.thumb || "",
        cols,
        rows,
        aspect,
        seed,
        mode: config.mode || "relax",
        dailyDate: config.dailyDate || null,
        countdownEnabled: Boolean(config.countdownEnabled),
        countdownLimitSec: config.countdownLimitSec || diff.countdownSec,
        rotateMode: Boolean(config.rotatePieces),
        snapTolerance: Number(config.snapTolerance) || 0.38,
        showOverlay: config.showOverlay !== false,
        moves: Number(config.moves) || 0,
        elapsedSec: Number(config.elapsedSec) || 0,
        hintsLeft: typeof config.hintsLeft === "number" ? config.hintsLeft : diff.hints,
        trayOrder: Array.isArray(config.trayOrder) && config.trayOrder.length === pieces.length
          ? config.trayOrder.slice()
          : M.shuffleArray(pieces.map((p) => p.id), seed + 99),
        zOrder: Array.isArray(config.zOrder) ? config.zOrder.slice() : [],
        undoStack: [],
        pieces,
        paused: false,
        completed: false
      };

      ensureZOrderIncludesAllBoardPieces();
      hintedPieceId = null;
      selectedPieceId = null;
      snapParticles = [];

      buildPieceSprites();
      resize();
      renderTray();
      detachEvents();
      attachEvents();
      startTimer();
      emitProgress();
      saveCurrentProgress();
    }

    function getPieceSnapshot(id) {
      if (!state || !state.pieces[id]) return null;
      const p = state.pieces[id];
      const screenCenter = getPieceScreenCenter(p);
      const targetCenter = getPieceTargetCenter(p);
      return {
        id: p.id,
        row: p.row,
        col: p.col,
        location: p.location,
        correctX: p.correctX,
        correctY: p.correctY,
        currentX: p.currentX,
        currentY: p.currentY,
        isDragging: p.isDragging,
        isPlaced: p.isPlaced,
        isLocked: p.isLocked,
        rotation: p.rotation,
        screenX: screenCenter.x,
        screenY: screenCenter.y,
        targetX: targetCenter.x,
        targetY: targetCenter.y
      };
    }

    function getBoardRect() {
      const r = canvas.getBoundingClientRect();
      return { left: r.left, top: r.top, width: r.width, height: r.height, boardX, boardY, boardW, boardH, cellW, cellH };
    }

    return {
      start,
      destroy,
      resize,
      rotatePiece,
      undo,
      useHint,
      shuffleTray,
      setOverlay,
      setPaused,
      getHudState,
      serializeProgress,
      placeOnBoard,
      getPieceSnapshot,
      getBoardRect,
      getPieceTargetCenter: (id) => (state && state.pieces[id] ? getPieceTargetCenter(state.pieces[id]) : null)
    };
  }

  root.JigsawEngine = { createEngine };
})(window);
