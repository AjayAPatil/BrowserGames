/* ============================================================================
   Fruit Slice — Controls Module
   Unified Pointer Events (mouse drag + continuous touch swipe) with segment
   history for accurate fast-swipe collision detection and keyboard shortcuts.
   ============================================================================ */
(function (root) {
  "use strict";

  const NS = (root.FruitSlice = root.FruitSlice || {});

  function createControls(canvas, handlers) {
    const h = handlers || {};
    const TRAIL_MAX_AGE_MS = 190;
    const TRAIL_MAX_POINTS = 28;

    let activePointerId = null;
    let isSwiping = false;
    let trailPoints = [];
    let lastPos = null;
    let swipeId = 0;

    function getCanvasPoint(e) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        t: performance.now()
      };
    }

    function pruneTrail(nowMs) {
      const cutoff = nowMs - TRAIL_MAX_AGE_MS;
      while (trailPoints.length && trailPoints[0].t < cutoff) {
        trailPoints.shift();
      }
    }

    function onPointerDown(e) {
      if (e.button !== undefined && e.pointerType === "mouse" && e.button !== 0) return;
      if (typeof h.onUserGesture === "function") h.onUserGesture();
      if (typeof h.canSlice === "function" && !h.canSlice()) return;

      activePointerId = e.pointerId;
      isSwiping = true;
      swipeId += 1;
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch (err) {
        // Ignore if capture is unavailable
      }

      const pt = getCanvasPoint(e);
      trailPoints = [pt];
      lastPos = pt;

      if (typeof h.onSwipeStart === "function") {
        h.onSwipeStart(swipeId, pt);
      }
    }

    function onPointerMove(e) {
      if (!isSwiping || e.pointerId !== activePointerId) return;
      if (typeof h.canSlice === "function" && !h.canSlice()) {
        endSwipe();
        return;
      }

      const pt = getCanvasPoint(e);
      pruneTrail(pt.t);

      // Avoid zero-length noise segments
      const dx = pt.x - lastPos.x;
      const dy = pt.y - lastPos.y;
      if (dx * dx + dy * dy < 4) return;

      trailPoints.push(pt);
      if (trailPoints.length > TRAIL_MAX_POINTS) trailPoints.shift();

      if (typeof h.onSwipeSegment === "function") {
        h.onSwipeSegment(lastPos, pt, swipeId);
      }
      lastPos = pt;
    }

    function endSwipe(e) {
      if (!isSwiping) return;
      if (e && e.pointerId !== undefined && e.pointerId !== activePointerId) return;
      isSwiping = false;
      const endedId = swipeId;
      if (activePointerId !== null) {
        try {
          if (canvas.hasPointerCapture && canvas.hasPointerCapture(activePointerId)) {
            canvas.releasePointerCapture(activePointerId);
          }
        } catch (err) {
          // Ignore
        }
      }
      activePointerId = null;
      lastPos = null;

      if (typeof h.onSwipeEnd === "function") {
        h.onSwipeEnd(endedId);
      }
    }

    function onKeyDown(e) {
      if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
      const key = e.key;
      if (key === "Escape" || key === "p" || key === "P") {
        // Skip if a modal focus trap already handled Escape on this same event
        if (e.defaultPrevented) return;
        if (typeof h.onTogglePause === "function") {
          e.preventDefault();
          h.onTogglePause();
        }
      } else if (key === "m" || key === "M") {
        if (typeof h.onToggleSound === "function") {
          e.preventDefault();
          h.onToggleSound();
        }
      } else if (key === "f" || key === "F") {
        if (typeof h.onToggleFullscreen === "function") {
          e.preventDefault();
          h.onToggleFullscreen();
        }
      } else if (key === "r" || key === "R") {
        if (typeof h.onQuickRestart === "function") {
          e.preventDefault();
          h.onQuickRestart();
        }
      } else if (key === "Enter" || key === " ") {
        if (typeof h.onConfirmKey === "function" && h.onConfirmKey(e)) {
          e.preventDefault();
        }
      }
    }

    function onContextMenu(e) {
      e.preventDefault();
    }

    canvas.addEventListener("pointerdown", onPointerDown, { passive: true });
    canvas.addEventListener("pointermove", onPointerMove, { passive: true });
    canvas.addEventListener("pointerup", endSwipe, { passive: true });
    canvas.addEventListener("pointercancel", endSwipe, { passive: true });
    canvas.addEventListener("lostpointercapture", endSwipe, { passive: true });
    canvas.addEventListener("contextmenu", onContextMenu);
    root.addEventListener("keydown", onKeyDown);

    function getTrail(nowMs) {
      pruneTrail(nowMs);
      return trailPoints;
    }

    function resetTrail() {
      trailPoints = [];
      isSwiping = false;
      activePointerId = null;
      lastPos = null;
    }

    function destroy() {
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", endSwipe);
      canvas.removeEventListener("pointercancel", endSwipe);
      canvas.removeEventListener("lostpointercapture", endSwipe);
      canvas.removeEventListener("contextmenu", onContextMenu);
      root.removeEventListener("keydown", onKeyDown);
      resetTrail();
    }

    return {
      getTrail,
      resetTrail,
      destroy
    };
  }

  NS.createControls = createControls;
})(window);
