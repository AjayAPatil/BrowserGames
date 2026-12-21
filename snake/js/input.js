/* ============================================================================
   Graph Paper Snake — Unified Input Controller
   Handles keyboard (Arrows/WASD/Space/P/Enter/Escape/M/Shift), mobile swipe,
   on-screen D-pad (deduplicated), optional mouse steer, and hold boost.
   ============================================================================ */
(function (root) {
  'use strict';

  var SG = (root.SnakeGame = root.SnakeGame || {});

  var KEY_MAP = {
    ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
    w: 'up', s: 'down', a: 'left', d: 'right',
    W: 'up', S: 'down', A: 'left', D: 'right'
  };

  var SWIPE_THRESHOLD = 22;
  var MOUSE_STEER_THRESHOLD = 24;
  var HOLD_DELAY_MOUSE = 220;
  var HOLD_DELAY_TOUCH = 240;

  function create(opts) {
    var playfield = opts.playfield;
    var padEl = opts.padEl;
    var callbacks = opts.callbacks;
    var getFlags = opts.getFlags; // returns { running, paused, gameover, menu, modalOpen, mouseSteer, autoPauseOnLeave, controlMode }

    var activePointerId = null;
    var ptrType = '';
    var ptrStartX = 0, ptrStartY = 0;
    var ptrLastX = 0, ptrLastY = 0;
    var ptrMoved = false;
    var holdTimer = null;
    var padHoldTimer = null;
    var padBoostDir = null;
    var keyBoostDir = null;
    var shiftBoost = false;
    var ptrBoost = false;
    var mouseLastX = null, mouseLastY = null;
    var cleanups = [];

    function on(el, type, fn, options) {
      if (!el) return;
      el.addEventListener(type, fn, options);
      cleanups.push(function () { el.removeEventListener(type, fn, options); });
    }

    function clearHold() {
      if (holdTimer) {
        clearTimeout(holdTimer);
        holdTimer = null;
      }
    }

    function clearPadHold() {
      if (padHoldTimer) {
        clearTimeout(padHoldTimer);
        padHoldTimer = null;
      }
    }

    function syncBoostState() {
      if (keyBoostDir || shiftBoost || ptrBoost || padBoostDir) {
        callbacks.onBoostStart();
      } else {
        callbacks.onBoostEnd();
      }
    }

    function resetPointers() {
      clearHold();
      clearPadHold();
      activePointerId = null;
      ptrMoved = false;
      ptrBoost = false;
      padBoostDir = null;
      keyBoostDir = null;
      shiftBoost = false;
      mouseLastX = null;
      mouseLastY = null;
      syncBoostState();
    }

    function isControlTarget(target) {
      return !!(target && target.closest && target.closest('button, a, input, select, #pad, .overlay-card, .modal'));
    }

    function isInteractiveFocused() {
      var ae = document.activeElement;
      if (!ae || ae === document.body || ae === document.documentElement) return false;
      var tag = ae.tagName;
      return tag === 'BUTTON' || tag === 'A' || tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA';
    }

    // D-pad buttons — pointerdown only for touch/mouse, click only for keyboard activation (detail === 0)
    // Pressing/holding the same direction the snake is moving (or long-pressing any D-pad button) triggers boost.
    if (padEl) {
      var btns = padEl.querySelectorAll('button[data-d]');
      for (var i = 0; i < btns.length; i++) {
        (function (btn) {
          var dirName = btn.getAttribute('data-d');
          on(btn, 'pointerdown', function (e) {
            if (!e.isPrimary) return;
            e.preventDefault();
            e.stopPropagation();
            callbacks.onUnlockAudio();
            btn.classList.add('pressed');
            var f = getFlags();
            if (!f.running || f.modalOpen) return;
            var curDir = callbacks.getCurrentDirName ? callbacks.getCurrentDirName() : '';
            if (curDir === dirName) {
              padBoostDir = dirName;
              syncBoostState();
            } else {
              padBoostDir = null;
              syncBoostState();
              callbacks.onDirection(dirName);
              clearPadHold();
              padHoldTimer = setTimeout(function () {
                padHoldTimer = null;
                var nf = getFlags();
                if (nf.running && !nf.modalOpen && btn.classList.contains('pressed')) {
                  padBoostDir = dirName;
                  syncBoostState();
                }
              }, HOLD_DELAY_TOUCH);
            }
          });
          function releaseBtn() {
            btn.classList.remove('pressed');
            clearPadHold();
            if (padBoostDir === dirName) {
              padBoostDir = null;
              syncBoostState();
            }
          }
          on(btn, 'pointerup', releaseBtn);
          on(btn, 'pointercancel', releaseBtn);
          on(btn, 'pointerleave', releaseBtn);
          on(btn, 'click', function (e) {
            e.stopPropagation();
            // Keyboard Enter/Space activation has detail === 0
            if (e.detail === 0) callbacks.onDirection(dirName);
          });
        })(btns[i]);
      }
    }

    // Context menu guard on playfield
    on(playfield, 'contextmenu', function (e) { e.preventDefault(); });

    // Prevent touch scrolling while playing on the playfield
    on(playfield, 'touchmove', function (e) {
      var f = getFlags();
      if (f.running && !f.modalOpen && !isControlTarget(e.target)) {
        e.preventDefault();
      }
    }, { passive: false });

    on(playfield, 'pointerdown', function (e) {
      var f = getFlags();
      if (f.modalOpen || isControlTarget(e.target) || !e.isPrimary) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      callbacks.onUnlockAudio();
      activePointerId = e.pointerId;
      ptrType = e.pointerType;
      ptrStartX = ptrLastX = e.clientX;
      ptrStartY = ptrLastY = e.clientY;
      ptrMoved = false;

      if (f.running) {
        clearHold();
        var delay = ptrType === 'mouse' ? HOLD_DELAY_MOUSE : HOLD_DELAY_TOUCH;
        holdTimer = setTimeout(function () {
          holdTimer = null;
          var nowFlags = getFlags();
          if (activePointerId === e.pointerId && !ptrMoved && nowFlags.running && !nowFlags.modalOpen) {
            ptrBoost = true;
            syncBoostState();
          }
        }, delay);
      }
    });

    on(playfield, 'pointermove', function (e) {
      var f = getFlags();
      if (f.modalOpen) return;

      // Touch / pen swipe steering (allowed unless user chose buttons-only mode)
      if (activePointerId === e.pointerId && ptrType !== 'mouse') {
        if (f.controlMode === 'buttons') return;
        var dx = e.clientX - ptrLastX;
        var dy = e.clientY - ptrLastY;
        if (Math.max(Math.abs(dx), Math.abs(dy)) >= SWIPE_THRESHOLD) {
          ptrMoved = true;
          clearHold();
          if (f.running) {
            if (Math.abs(dx) > Math.abs(dy)) callbacks.onDirection(dx > 0 ? 'right' : 'left');
            else callbacks.onDirection(dy > 0 ? 'down' : 'up');
          }
          ptrLastX = e.clientX;
          ptrLastY = e.clientY;
        }
        return;
      }

      // Slight mouse drag detection to avoid firing click-to-pause after dragging
      if (activePointerId === e.pointerId && ptrType === 'mouse') {
        if (Math.max(Math.abs(e.clientX - ptrStartX), Math.abs(e.clientY - ptrStartY)) >= 12) {
          ptrMoved = true;
        }
      }

      // Desktop mouse steer inside playfield
      if (e.pointerType === 'mouse') {
        if (!f.mouseSteer || !f.running || isControlTarget(e.target)) {
          mouseLastX = e.clientX;
          mouseLastY = e.clientY;
          return;
        }
        if (mouseLastX === null || mouseLastY === null) {
          mouseLastX = e.clientX;
          mouseLastY = e.clientY;
          return;
        }
        var mdx = e.clientX - mouseLastX;
        var mdy = e.clientY - mouseLastY;
        if (Math.max(Math.abs(mdx), Math.abs(mdy)) >= MOUSE_STEER_THRESHOLD) {
          if (Math.abs(mdx) > Math.abs(mdy)) callbacks.onDirection(mdx > 0 ? 'right' : 'left');
          else callbacks.onDirection(mdy > 0 ? 'down' : 'up');
          mouseLastX = e.clientX;
          mouseLastY = e.clientY;
        }
      }
    });

    function finishPointer(e, cancelled) {
      if (activePointerId === null || e.pointerId !== activePointerId) return;
      clearHold();
      var wasMoved = ptrMoved;
      var wasPtrBoost = ptrBoost;
      activePointerId = null;
      ptrMoved = false;

      if (wasPtrBoost) {
        ptrBoost = false;
        syncBoostState();
        return;
      }
      if (cancelled || wasMoved) return;

      var f = getFlags();
      if (f.modalOpen || !playfield.contains(e.target) || isControlTarget(e.target)) return;
      // Single click/tap during active play pauses cleanly (no accidental game-over dismiss)
      if (f.running) callbacks.onPause(false);
    }

    on(root, 'pointerup', function (e) { finishPointer(e, false); });
    on(root, 'pointercancel', function (e) { finishPointer(e, true); });

    // Auto-pause when desktop mouse leaves playfield
    on(playfield, 'pointerleave', function (e) {
      mouseLastX = null;
      mouseLastY = null;
      var f = getFlags();
      if (e.pointerType === 'mouse' && f.autoPauseOnLeave && f.running && !f.modalOpen) {
        callbacks.onPause(true);
      }
    });
    on(playfield, 'pointerenter', function (e) {
      mouseLastX = e.clientX;
      mouseLastY = e.clientY;
      var f = getFlags();
      if (e.pointerType === 'mouse' && f.autoPauseOnLeave && f.paused && !f.modalOpen) {
        callbacks.onAutoResume();
      }
    });

    // Keyboard controls
    on(document, 'keydown', function (e) {
      var f = getFlags();

      // Escape: handled by modals via focus trap first; otherwise pause / menu
      if (e.key === 'Escape') {
        if (f.modalOpen) return;
        e.preventDefault();
        if (f.running) callbacks.onPause(false);
        else if (f.paused) callbacks.onOpenMenu();
        return;
      }

      if (f.modalOpen) return;

      // Directional keys — pressing/holding the snake's current direction triggers speed boost!
      if (KEY_MAP[e.key]) {
        var dirName = KEY_MAP[e.key];
        // Prevent accidental arrow key scrolling whenever game is visible
        if (f.running || f.paused) e.preventDefault();
        // Only steer/boost while actively running (prevents accidental movement after Game Over!)
        if (f.running) {
          callbacks.onUnlockAudio();
          var curDir = callbacks.getCurrentDirName ? callbacks.getCurrentDirName() : '';
          if (curDir === dirName) {
            keyBoostDir = dirName;
            syncBoostState();
          } else {
            if (keyBoostDir) {
              keyBoostDir = null;
              syncBoostState();
            }
            if (!e.repeat) {
              callbacks.onDirection(dirName);
            }
          }
        }
        return;
      }

      // Shift hold boost on desktop
      if (e.key === 'Shift' && f.running && !e.repeat) {
        shiftBoost = true;
        syncBoostState();
        return;
      }

      // Spacebar: pause/resume (skip when focused on interactive button/link to avoid double-trigger)
      if (e.key === ' ') {
        if (isInteractiveFocused()) return;
        if (f.running || f.paused) {
          e.preventDefault();
          callbacks.onTogglePause();
        } else if (f.gameover) {
          e.preventDefault();
          callbacks.onRestart();
        }
        return;
      }

      // Enter: restart on game over when no interactive button focused
      if (e.key === 'Enter') {
        if (isInteractiveFocused()) return;
        if (f.gameover) {
          e.preventDefault();
          callbacks.onRestart();
        }
        return;
      }

      // P: pause / resume
      if (e.key === 'p' || e.key === 'P') {
        if (f.running || f.paused) {
          e.preventDefault();
          callbacks.onTogglePause();
        }
        return;
      }

      // M: mute toggle
      if (e.key === 'm' || e.key === 'M') {
        callbacks.onToggleSound();
      }
    });

    on(document, 'keyup', function (e) {
      if (e.key === 'Shift') {
        shiftBoost = false;
        syncBoostState();
        return;
      }
      var releasedDir = KEY_MAP[e.key];
      if (releasedDir && keyBoostDir === releasedDir) {
        keyBoostDir = null;
        syncBoostState();
      }
    });

    return {
      resetPointers: resetPointers,
      destroy: function () {
        clearHold();
        clearPadHold();
        while (cleanups.length) cleanups.pop()();
      }
    };
  }

  SG.input = { create: create };
})(window);
