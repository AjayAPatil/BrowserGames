/* ============================================================================
   Graph Paper Kids Academy — Main Bootstrap & Core Screens
   Welcome | Home | My Progress & Stickers | Parent Settings | SW Registration
   ============================================================================ */
(function () {
  "use strict";
  window.GPKA = window.GPKA || {};

  let toastTimer = null;
  let parentAnswer = 7;
  let parentQuestion = { a: 3, b: 4 };
  let fallbackModalKeyHandler = null;
  let fallbackLastFocus = null;

  function trapModal(modal, onEscape, initialFocus) {
    releaseModalTrap();
    if (window.GPG && window.GPG.a11y && typeof window.GPG.a11y.trapFocus === "function") {
      window.GPG.a11y.trapFocus(modal, { onEscape, initialFocus });
      return;
    }
    fallbackLastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (initialFocus && typeof initialFocus.focus === "function") {
      try { initialFocus.focus({ preventScroll: true }); } catch (e) { initialFocus.focus(); }
    }
    fallbackModalKeyHandler = (e) => {
      if (e.key === "Escape" && typeof onEscape === "function") {
        e.preventDefault();
        onEscape();
      }
    };
    document.addEventListener("keydown", fallbackModalKeyHandler, true);
  }

  function releaseModalTrap() {
    if (window.GPG && window.GPG.a11y && typeof window.GPG.a11y.releaseFocus === "function") {
      window.GPG.a11y.releaseFocus();
    }
    if (fallbackModalKeyHandler) {
      document.removeEventListener("keydown", fallbackModalKeyHandler, true);
      fallbackModalKeyHandler = null;
    }
    if (fallbackLastFocus) {
      const el = fallbackLastFocus;
      fallbackLastFocus = null;
      if (el.isConnected && typeof el.focus === "function") {
        try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); }
      }
    }
  }

  function closeCelebrateModal() {
    const modal = document.getElementById("celebrate-modal");
    if (!modal || modal.classList.contains("hidden")) return;
    modal.classList.add("hidden");
    releaseModalTrap();
  }

  function closeParentModal() {
    const modal = document.getElementById("parent-modal");
    if (!modal || modal.classList.contains("hidden")) return;
    modal.classList.add("hidden");
    releaseModalTrap();
  }

  function syncOpenParentModalLang() {
    const modal = document.getElementById("parent-modal");
    if (!modal || modal.classList.contains("hidden")) return;
    const t = window.GPKA.lang.t;
    const desc = document.getElementById("parent-modal-desc");
    if (desc) desc.textContent = t("parentCheckDesc");
    const err = document.getElementById("parent-modal-error");
    if (err && !err.classList.contains("hidden")) {
      err.textContent = t("parentCheckWrong");
    }
  }

  function showToast(msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add("hidden"), 2800);
  }

  function notifyStickers(ids) {
    if (!ids || !ids.length) return;
    const st = window.GPKA.STICKERS_DATA.find((s) => s.id === ids[0]);
    if (!st) return;
    const name = window.GPKA.lang.getLang() === "mr" ? st.nameMr : st.nameEn;
    showToast(window.GPKA.lang.t("newStickerToast", { name }));
  }

  function showCelebrate(opts) {
    const modal = document.getElementById("celebrate-modal");
    if (!modal) return;
    document.getElementById("celebrate-art").innerHTML = window.GPKA.getSVG(opts.art || "trophy");
    document.getElementById("celebrate-title").textContent = opts.title || "Awesome!";
    document.getElementById("celebrate-msg").textContent = opts.msg || "";
    const actionsEl = document.getElementById("celebrate-actions");
    actionsEl.innerHTML = "";
    (opts.actions || []).forEach((act) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `pencil-btn ${act.cls || "pencil-btn-primary"}`;
      btn.textContent = act.label;
      btn.addEventListener("click", () => {
        window.GPKA.audio.playEffect("tap");
        closeCelebrateModal();
        if (typeof act.onClick === "function") act.onClick();
      });
      actionsEl.appendChild(btn);
    });
    modal.classList.remove("hidden");
    trapModal(modal, closeCelebrateModal, actionsEl.querySelector("button"));
  }

  function syncSoundIcons() {
    const on = Boolean(window.GPKA.progress.getState().sound);
    const icon = on ? "🔊" : "🔇";
    ["header-sound-icon", "welcome-sound-icon"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.textContent = icon;
    });
    ["btn-header-sound", "btn-welcome-sound"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.setAttribute("aria-pressed", String(on));
    });
    window.GPKA.audio.syncMusic();
  }

  function updateHomeMetrics() {
    const state = window.GPKA.progress.getState();
    const mLetters = window.GPKA.progress.getMasteredLettersCount();
    const mNumbers = window.GPKA.progress.getMasteredNumbersCount();
    const acc = window.GPKA.progress.getCountingAccuracy();

    const starEl = document.getElementById("header-star-count");
    if (starEl) starEl.textContent = String(state.stars);

    const streakEl = document.getElementById("home-streak-count");
    if (streakEl) streakEl.textContent = String(state.streak || 0);

    const abcText = document.getElementById("home-abc-progress");
    const abcBar = document.getElementById("home-abc-bar");
    if (abcText) abcText.textContent = `${mLetters}/26`;
    if (abcBar) abcBar.style.width = `${Math.round((mLetters / 26) * 100)}%`;

    const numText = document.getElementById("home-123-progress");
    const numBar = document.getElementById("home-123-bar");
    if (numText) numText.textContent = `${mNumbers}/20`;
    if (numBar) numBar.style.width = `${Math.round((mNumbers / 20) * 100)}%`;

    const cText = document.getElementById("home-count-progress");
    const cBar = document.getElementById("home-count-bar");
    if (cText) cText.textContent = `${acc}%`;
    if (cBar) cBar.style.width = `${acc}%`;

    const agBadge = document.getElementById("apple-garden-badge");
    if (agBadge) {
      agBadge.textContent = state.appleGardenDone ? "⭐" : "▶";
      agBadge.style.background = state.appleGardenDone ? "var(--mint)" : "var(--coral)";
    }
  }

  function renderProgressScreen() {
    const root = document.getElementById("screen-progress");
    if (!root) return;
    const t = window.GPKA.lang.t;
    const lang = window.GPKA.lang.getLang();
    const state = window.GPKA.progress.getState();
    const mLetters = window.GPKA.progress.getMasteredLettersCount();
    const mNumbers = window.GPKA.progress.getMasteredNumbersCount();
    const acc = window.GPKA.progress.getCountingAccuracy();

    root.innerHTML = `
      <div class="sub-nav-row">
        <button type="button" class="small-back-btn" id="prog-home-back">◀ ${t("home")}</button>
        <strong style="font-size:1.15rem">${t("myProgress")}</strong>
      </div>

      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-emoji">⭐</div>
          <div class="stat-value">${state.stars}</div>
          <div class="stat-label">${t("stars")}</div>
        </div>
        <div class="stat-card">
          <div class="stat-emoji">🔤</div>
          <div class="stat-value">${mLetters}/26</div>
          <div class="stat-label">${t("lettersDone")}</div>
        </div>
        <div class="stat-card">
          <div class="stat-emoji">🔢</div>
          <div class="stat-value">${mNumbers}/20</div>
          <div class="stat-label">${t("numbersDone")}</div>
        </div>
        <div class="stat-card">
          <div class="stat-emoji">🎯</div>
          <div class="stat-value">${acc}%</div>
          <div class="stat-label">${t("accuracy")}</div>
        </div>
      </div>

      <div class="notebook-card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex:0 0 auto">
          <h3 style="margin:0;font-size:1.1rem;font-weight:900">🏅 ${t("stickersTitle")}</h3>
          <span class="mini-tag tag-orange">🔥 ${state.streak || 0} ${t("streak")}</span>
        </div>
        <div class="stickers-grid">
          ${window.GPKA.STICKERS_DATA.map((st) => {
            const unlocked = Boolean(state.stickers[st.id]);
            return `
              <div class="sticker-card ${unlocked ? "unlocked" : "locked"}">
                <div class="sticker-icon">${window.GPKA.getSVG(st.icon)}</div>
                <span>${lang === "mr" ? st.nameMr : st.nameEn}</span>
              </div>
            `;
          }).join("")}
        </div>
      </div>
    `;

    root.querySelector("#prog-home-back").addEventListener("click", () => {
      window.GPKA.audio.playEffect("tap");
      window.GPKA.nav.go("home");
    });
  }

  function openParentResetModal() {
    const t = window.GPKA.lang.t;
    const a = 3 + Math.floor(Math.random() * 6);
    const b = 2 + Math.floor(Math.random() * 5);
    parentQuestion = { a, b };
    parentAnswer = a + b;
    const input = document.getElementById("parent-math-input");
    document.getElementById("parent-modal-desc").textContent = t("parentCheckDesc");
    document.getElementById("parent-math-q").textContent = `${parentQuestion.a} + ${parentQuestion.b} = ?`;
    input.value = "";
    document.getElementById("parent-modal-error").classList.add("hidden");
    const modal = document.getElementById("parent-modal");
    modal.classList.remove("hidden");
    trapModal(modal, closeParentModal, input);
  }

  function renderSettingsScreen() {
    const root = document.getElementById("screen-settings");
    if (!root) return;
    const t = window.GPKA.lang.t;
    const state = window.GPKA.progress.getState();

    root.innerHTML = `
      <div class="sub-nav-row">
        <button type="button" class="small-back-btn" id="set-home-back">◀ ${t("home")}</button>
        <strong style="font-size:1.15rem">${t("parentSettingsTitle")}</strong>
      </div>

      <div class="notebook-card">
        <p class="page-subtitle" style="margin:0">🛡️ ${t("parentSettingsSub")}</p>

        <div class="settings-row">
          <div class="settings-label-group">
            <strong>${t("languageSetting")}</strong>
            <span>${t("languageSettingSub")}</span>
          </div>
          <div class="lang-toggle-group">
            <button type="button" class="lang-chip ${state.language === "en" ? "active" : ""}" data-set-lang="en">English</button>
            <button type="button" class="lang-chip ${state.language === "mr" ? "active" : ""}" data-set-lang="mr">मराठी</button>
          </div>
        </div>

        <div class="settings-row">
          <div class="settings-label-group">
            <strong>${t("soundSetting")}</strong>
            <span>${t("soundSettingSub")}</span>
          </div>
          <button type="button" class="toggle-switch ${state.sound ? "on" : ""}" id="set-sound-toggle" aria-pressed="${Boolean(state.sound)}">
            ${state.sound ? t("soundOn") : t("soundOff")}
          </button>
        </div>

        <div class="settings-row">
          <div class="settings-label-group">
            <strong>${t("musicSetting")}</strong>
            <span>${t("musicSettingSub")}</span>
          </div>
          <button type="button" class="toggle-switch ${state.music ? "on" : ""}" id="set-music-toggle" aria-pressed="${Boolean(state.music)}">
            ${state.music ? t("soundOn") : t("soundOff")}
          </button>
        </div>

        <div class="settings-row">
          <div class="settings-label-group">
            <strong>${t("viewProgress")}</strong>
            <span>⭐ ${state.stars} • ABC ${window.GPKA.progress.getMasteredLettersCount()}/26 • 123 ${window.GPKA.progress.getMasteredNumbersCount()}/20</span>
          </div>
          <button type="button" class="pencil-btn pencil-btn-yellow" id="set-view-prog" style="min-height:46px;padding:8px 16px;font-size:0.95rem">
            🏆
          </button>
        </div>

        <div class="settings-row">
          <div class="settings-label-group">
            <strong>${t("resetProgress")}</strong>
            <span>${t("resetProgressSub")}</span>
          </div>
          <button type="button" class="pencil-btn pencil-btn-danger" id="set-reset-btn" style="min-height:46px;padding:8px 16px;font-size:0.95rem">
            ${t("confirmReset")}
          </button>
        </div>

        <p style="margin:6px 0 0;font-size:0.84rem;color:var(--ink-muted);text-align:center;font-weight:700">
          ${t("audioNote")}
        </p>
      </div>
    `;

    root.querySelector("#set-home-back").addEventListener("click", () => {
      window.GPKA.audio.playEffect("tap");
      window.GPKA.nav.go("home");
    });

    root.querySelectorAll("[data-set-lang]").forEach((btn) => {
      btn.addEventListener("click", () => {
        window.GPKA.audio.playEffect("tap");
        window.GPKA.lang.setLang(btn.getAttribute("data-set-lang"));
      });
    });

    root.querySelector("#set-sound-toggle").addEventListener("click", () => {
      const next = !window.GPKA.progress.getState().sound;
      window.GPKA.progress.setSetting("sound", next);
      syncSoundIcons();
      if (next) window.GPKA.audio.playEffect("tap");
      renderSettingsScreen();
    });

    root.querySelector("#set-music-toggle").addEventListener("click", () => {
      const next = !window.GPKA.progress.getState().music;
      window.GPKA.progress.setSetting("music", next);
      window.GPKA.audio.unlockAudio();
      syncSoundIcons();
      window.GPKA.audio.playEffect("tap");
      renderSettingsScreen();
    });

    root.querySelector("#set-view-prog").addEventListener("click", () => {
      window.GPKA.audio.playEffect("pop");
      window.GPKA.nav.go("progress");
    });

    root.querySelector("#set-reset-btn").addEventListener("click", () => {
      window.GPKA.audio.playEffect("tap");
      openParentResetModal();
    });
  }

  function injectHomeArt() {
    const map = {
      "welcome-mascot": "mascot",
      "home-apple-art": "apple",
      "home-abc-art": "home_abc",
      "home-123-art": "home_123",
      "home-count-art": "home_count"
    };
    Object.keys(map).forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = window.GPKA.getSVG(map[id]);
    });
  }

  function registerServiceWorker() {
    if (!("serviceWorker" in navigator)) return;
    if (window.location.protocol !== "https:" && window.location.hostname !== "localhost" && window.location.hostname !== "127.0.0.1") {
      return;
    }
    navigator.serviceWorker.register("./service-worker.js", { scope: "./" }).catch((err) => {
      console.warn("[GPKA] Service worker registration failed:", err);
    });
  }

  function init() {
    injectHomeArt();
    window.GPKA.nav.register("welcome", () => {});
    window.GPKA.nav.register("home", updateHomeMetrics);
    window.GPKA.nav.register("progress", renderProgressScreen);
    window.GPKA.nav.register("settings", renderSettingsScreen);

    // Subscribe to progress updates
    window.GPKA.progress.subscribe(updateHomeMetrics);
    window.GPKA.lang.onChange(() => {
      window.GPKA.nav.updateHeader();
      const cur = window.GPKA.nav.getCurrent();
      if (cur === "alphabet" && window.GPKA.alphabet && typeof window.GPKA.alphabet.updateLang === "function") {
        window.GPKA.alphabet.updateLang();
      } else if (cur === "numbers" && window.GPKA.numbers && typeof window.GPKA.numbers.updateLang === "function") {
        window.GPKA.numbers.updateLang();
      } else if (cur === "apple-garden" && window.GPKA.appleGarden && typeof window.GPKA.appleGarden.updateLang === "function") {
        window.GPKA.appleGarden.updateLang();
      } else {
        window.GPKA.nav.refreshCurrent();
      }
      syncOpenParentModalLang();
    });

    // Welcome screen controls
    document.getElementById("btn-start-learning").addEventListener("click", () => {
      window.GPKA.audio.unlockAudio();
      window.GPKA.audio.playEffect("pop");
      window.GPKA.audio.syncMusic();
      window.GPKA.nav.go("home");
    });

    document.querySelectorAll("#screen-welcome .lang-chip").forEach((btn) => {
      btn.addEventListener("click", () => {
        window.GPKA.audio.playEffect("tap");
        window.GPKA.lang.setLang(btn.getAttribute("data-lang"));
      });
    });

    const toggleSound = () => {
      const next = !window.GPKA.progress.getState().sound;
      window.GPKA.progress.setSetting("sound", next);
      syncSoundIcons();
      if (next) window.GPKA.audio.playEffect("tap");
    };
    document.getElementById("btn-welcome-sound").addEventListener("click", toggleSound);
    document.getElementById("btn-header-sound").addEventListener("click", toggleSound);

    // Persistent top bar controls (Home stays inside Kids Academy — no link to main Games Archive!)
    document.getElementById("btn-header-home").addEventListener("click", () => {
      window.GPKA.audio.playEffect("tap");
      window.GPKA.nav.go("home");
    });
    document.getElementById("btn-header-stars").addEventListener("click", () => {
      window.GPKA.audio.playEffect("pop");
      window.GPKA.nav.go("progress");
    });
    document.getElementById("btn-header-lang").addEventListener("click", () => {
      window.GPKA.audio.playEffect("tap");
      window.GPKA.lang.toggleLang();
    });

    // Home navigation cards
    document.getElementById("card-apple-garden").addEventListener("click", () => {
      window.GPKA.audio.playEffect("pop");
      window.GPKA.nav.go("apple-garden", { reset: true });
    });
    document.querySelectorAll("[data-go]").forEach((btn) => {
      btn.addEventListener("click", () => {
        window.GPKA.audio.playEffect("pop");
        window.GPKA.nav.go(btn.getAttribute("data-go"));
      });
    });

    // Parent confirmation modal
    document.getElementById("btn-parent-cancel").addEventListener("click", () => {
      closeParentModal();
    });
    const submitParentReset = () => {
      const val = parseInt(document.getElementById("parent-math-input").value, 10);
      if (val === parentAnswer) {
        window.GPKA.progress.resetAll();
        syncSoundIcons();
        closeParentModal();
        showToast(window.GPKA.lang.t("resetDone"));
        renderSettingsScreen();
        updateHomeMetrics();
      } else {
        const err = document.getElementById("parent-modal-error");
        err.textContent = window.GPKA.lang.t("parentCheckWrong");
        err.classList.remove("hidden");
      }
    };
    document.getElementById("btn-parent-confirm").addEventListener("click", submitParentReset);
    document.getElementById("parent-math-input").addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        submitParentReset();
      }
    });

    // Apply saved language & sound state
    window.GPKA.lang.applyDOM();
    syncSoundIcons();
    updateHomeMetrics();

    // Respect direct hash routes (safe on GitHub Pages refresh!)
    const hash = (window.location.hash || "").replace("#", "");
    if (hash && window.GPKA.nav.hasScreen(hash)) {
      window.GPKA.nav.go(hash);
    } else {
      window.GPKA.nav.go("welcome");
    }

    registerServiceWorker();
  }

  window.GPKA.app = {
    showToast,
    notifyStickers,
    showCelebrate
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
