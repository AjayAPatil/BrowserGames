/* ============================================================================
   Graph Paper Games — Shared Audio Manager
   Centralized sound preference, safe gesture-gated Web Audio unlock,
   autoplay-block handling, overlap throttling, and visibility suspension.
   ============================================================================ */
(function (root) {
  "use strict";

  const GPG = (root.GPG = root.GPG || {});
  const MUTE_KEY = "gpg-shared-sound-muted-v1";

  let ctx = null;
  let muted = false;
  const lastPlayedAt = new Map();

  function readSavedMute() {
    try {
      const raw = GPG.storage ? GPG.storage.getItem(MUTE_KEY) : window.localStorage.getItem(MUTE_KEY);
      if (raw === "true" || raw === "1") return true;
      if (raw === "false" || raw === "0") return false;
    } catch (err) {
      console.warn("[GPG Audio] Unable to read mute preference:", err);
    }
    return false;
  }

  muted = readSavedMute();

  function getContext() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
    } catch (err) {
      console.warn("[GPG Audio] Failed to create AudioContext:", err);
      return null;
    }
    return ctx;
  }

  function unlock() {
    if (muted) return Promise.resolve(false);
    const ac = getContext();
    if (!ac) return Promise.resolve(false);
    if (ac.state === "running") return Promise.resolve(true);
    try {
      return ac
        .resume()
        .then(() => ac.state === "running")
        .catch(() => false);
    } catch (err) {
      return Promise.resolve(false);
    }
  }

  function suspend() {
    if (!ctx || ctx.state !== "running") return;
    try {
      ctx.suspend().catch(() => {});
    } catch (err) {
      // Ignore browser suspend restrictions
    }
  }

  function setMuted(nextMuted) {
    muted = Boolean(nextMuted);
    if (muted) suspend();
    try {
      if (GPG.storage) GPG.storage.setItem(MUTE_KEY, muted ? "1" : "0");
      else window.localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
    } catch (err) {
      console.warn("[GPG Audio] Unable to save mute preference:", err);
    }
    return muted;
  }

  function isMuted() {
    return muted;
  }

  function canPlay(id, minIntervalMs) {
    if (muted) return false;
    const now = performance.now();
    const minGap = typeof minIntervalMs === "number" ? minIntervalMs : 40;
    const prev = lastPlayedAt.get(id) || 0;
    if (now - prev < minGap) return false;
    lastPlayedAt.set(id, now);
    return true;
  }

  function playTone(opts) {
    const o = opts || {};
    if (muted) return false;
    if (o.throttleId && !canPlay(o.throttleId, o.minIntervalMs)) return false;
    const ac = getContext();
    if (!ac || ac.state !== "running") return false;
    try {
      const now = ac.currentTime + (o.delay || 0);
      const duration = Math.max(0.02, o.duration || 0.1);
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = o.type || "sine";
      osc.frequency.setValueAtTime(o.freq || 440, now);
      if (o.slideTo) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.slideTo), now + duration);
      }
      const vol = Math.min(0.4, Math.max(0.001, o.volume || 0.06));
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + duration + 0.015);
      return true;
    } catch (err) {
      return false;
    }
  }

  function attachGestureUnlock() {
    const onFirstGesture = () => {
      if (!muted) unlock();
    };
    window.addEventListener("pointerdown", onFirstGesture, { once: true, passive: true });
    window.addEventListener("keydown", onFirstGesture, { once: true, passive: true });
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) suspend();
  });

  attachGestureUnlock();

  GPG.audio = {
    getContext,
    unlock,
    suspend,
    setMuted,
    isMuted,
    canPlay,
    playTone
  };
})(window);
