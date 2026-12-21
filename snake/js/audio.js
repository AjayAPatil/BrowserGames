/* ============================================================================
   Graph Paper Snake — Audio Engine (Web Audio API Synth)
   Throttled, gesture-gated, graceful fallback when audio is unavailable.
   ============================================================================ */
(function (root) {
  'use strict';

  var SG = (root.SnakeGame = root.SnakeGame || {});

  var ctx = null;
  var enabled = true;
  var timers = [];
  var lastAt = {};

  function setEnabled(val) {
    enabled = Boolean(val);
    if (!enabled) {
      clearTimers();
      suspend();
    }
  }

  function isEnabled() {
    return enabled;
  }

  function clearTimers() {
    while (timers.length) clearTimeout(timers.pop());
  }

  function unlock() {
    if (!enabled) return;
    try {
      if (!ctx) {
        var AC = root.AudioContext || root.webkitAudioContext;
        if (!AC) return;
        ctx = new AC();
      }
      if (ctx.state === 'suspended') {
        var p = ctx.resume();
        if (p && typeof p.catch === 'function') p.catch(function () {});
      }
    } catch (e) {}
  }

  function suspend() {
    if (!ctx || ctx.state !== 'running') return;
    try {
      var p = ctx.suspend();
      if (p && typeof p.catch === 'function') p.catch(function () {});
    } catch (e) {}
  }

  function canPlay(id, gapMs) {
    var now = (root.performance && root.performance.now) ? root.performance.now() : Date.now();
    var prev = lastAt[id] || 0;
    if (now - prev < (gapMs || 45)) return false;
    lastAt[id] = now;
    return true;
  }

  function playTone(freq, duration, type, volume, slideTo) {
    if (!enabled || !ctx || ctx.state !== 'running') return;
    try {
      var now = ctx.currentTime;
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(Math.max(40, freq), now);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + duration);
      var vol = Math.min(0.18, Math.max(0.002, volume || 0.05));
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch (e) {}
  }

  function schedule(fn, delayMs) {
    timers.push(setTimeout(function () {
      if (enabled) fn();
    }, delayMs));
  }

  function play(kind, pitchBoost) {
    if (!enabled) return;
    var gap = kind === 'button' ? 50 : 35;
    if (!canPlay(kind, gap)) return;
    var mult = pitchBoost ? Math.min(1.45, 1 + pitchBoost * 0.06) : 1;

    if (kind === 'food') {
      playTone(490 * mult, 0.085, 'triangle', 0.06, 720 * mult);
    } else if (kind === 'bonus') {
      playTone(560 * mult, 0.09, 'triangle', 0.065, 820 * mult);
      schedule(function () { playTone(840 * mult, 0.11, 'triangle', 0.055, 1020 * mult); }, 60);
    } else if (kind === 'golden') {
      playTone(587, 0.09, 'triangle', 0.07, 880);
      schedule(function () { playTone(880, 0.12, 'triangle', 0.065, 1175); }, 65);
      schedule(function () { playTone(1175, 0.18, 'sine', 0.055, 1397); }, 135);
    } else if (kind === 'powerup') {
      playTone(440, 0.08, 'sine', 0.06, 660);
      schedule(function () { playTone(660, 0.09, 'triangle', 0.06, 990); }, 65);
      schedule(function () { playTone(990, 0.14, 'sine', 0.055, 1320); }, 130);
    } else if (kind === 'shield') {
      playTone(320, 0.12, 'square', 0.04, 180);
      schedule(function () { playTone(520, 0.14, 'triangle', 0.055, 740); }, 70);
    } else if (kind === 'collision') {
      playTone(190, 0.16, 'sawtooth', 0.055, 75);
    } else if (kind === 'gameover') {
      playTone(250, 0.14, 'sawtooth', 0.045, 165);
      schedule(function () { playTone(165, 0.28, 'sawtooth', 0.045, 72); }, 130);
    } else if (kind === 'win') {
      playTone(523, 0.1, 'triangle', 0.065, 659);
      schedule(function () { playTone(659, 0.1, 'triangle', 0.065, 784); }, 95);
      schedule(function () { playTone(784, 0.24, 'triangle', 0.07, 1047); }, 190);
    } else if (kind === 'achievement') {
      playTone(659, 0.09, 'triangle', 0.06, 784);
      schedule(function () { playTone(784, 0.09, 'triangle', 0.06, 988); }, 85);
      schedule(function () { playTone(1047, 0.22, 'sine', 0.065, 1319); }, 170);
    } else if (kind === 'button') {
      playTone(420, 0.045, 'triangle', 0.035, 520);
    } else if (kind === 'pause') {
      playTone(360, 0.06, 'sine', 0.04, 240);
    } else if (kind === 'boost') {
      playTone(310, 0.06, 'sine', 0.032, 480);
    }
  }

  SG.audio = {
    setEnabled: setEnabled,
    isEnabled: isEnabled,
    unlock: unlock,
    suspend: suspend,
    clearTimers: clearTimers,
    play: play
  };
})(window);
