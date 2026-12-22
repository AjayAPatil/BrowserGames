/* ============================================================================
   Typing Master — Main Application Controller (js/app.js)
   Coordinates navigation, themes, language/audio settings, global keyboard
   routing, active practice time tracking, Dashboard stats, My Progress view,
   badge toast notifications, and reset confirmation modal.
   ============================================================================ */
(function (window) {
  "use strict";

  const VIEW_META = {
    dashboard: { title: "Typing Master", subtitle: "Learn. Practice. Type Like a Pro." },
    learn: { title: "Learn Keyboard Layout", subtitle: "Explore every laptop key in English & मराठी" },
    alphabet: { title: "Alphabet Practice", subtitle: "Master A–Z with phonics & instant feedback" },
    numbers: { title: "Number Practice", subtitle: "Digits 0–9, sequences, Shift symbols & numpad" },
    special: { title: "Special Keys Learning", subtitle: "Interactive labs for all 13 essential control keys" },
    typing: { title: "Typing Practice", subtitle: "Build speed (WPM) & accuracy across 3 levels" },
    challenge: { title: "Find the Key Challenge", subtitle: "Timed key-spotting game with high scores" },
    shortcuts: { title: "Keyboard Shortcuts", subtitle: "Essential Windows shortcuts with safe demos" },
    progress: { title: "My Progress", subtitle: "Track stars, badges, records & daily goals" }
  };

  let activeView = "dashboard";
  let practiceTickId = null;

  const el = (id) => document.getElementById(id);

  function showToast(msg, variant) {
    const container = el("toast-container");
    if (!container) return;
    const toast = document.createElement("div");
    toast.className = "toast" + (variant ? " " + variant : "");
    toast.textContent = msg;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transition = "opacity 0.25s ease";
      setTimeout(() => toast.remove(), 260);
    }, 3200);
  }

  function applySettingsToUI() {
    const st = TMProgress.getState().settings;
    document.documentElement.setAttribute("data-theme", st.theme);
    document.body.classList.toggle("hide-marathi", !st.showMarathi);
    TMKeyboard.setShowColors(st.showFingerColors);
    TMAudio.setSoundEnabled(st.soundEnabled);
    TMAudio.setVoiceEnabled(st.voiceEnabled);

    el("theme-icon").textContent = st.theme === "dark" ? "☀️" : "🌙";
    el("toggle-theme-btn").setAttribute("aria-pressed", st.theme === "dark" ? "true" : "false");
    el("toggle-theme-btn").setAttribute("aria-label", st.theme === "dark" ? "Switch to light theme" : "Switch to dark theme");

    el("toggle-lang-btn").setAttribute("aria-pressed", st.showMarathi ? "true" : "false");
    el("lang-btn-label").textContent = st.showMarathi ? "EN + मराठी" : "English Only";

    el("sound-icon").textContent = st.soundEnabled ? "🔊" : "🔇";
    el("toggle-sound-btn").setAttribute("aria-pressed", st.soundEnabled ? "true" : "false");

    el("voice-icon").textContent = st.voiceEnabled ? "🗣️" : "🤐";
    el("toggle-voice-btn").setAttribute("aria-pressed", st.voiceEnabled ? "true" : "false");

    const colorToggle = el("learn-show-fingers");
    if (colorToggle) colorToggle.checked = st.showFingerColors;
  }

  function closeMobileSidebar() {
    el("sidebar").classList.remove("open");
    el("sidebar-backdrop").hidden = true;
    el("menu-toggle-btn").setAttribute("aria-expanded", "false");
  }

  function openMobileSidebar() {
    el("sidebar").classList.add("open");
    el("sidebar-backdrop").hidden = false;
    el("menu-toggle-btn").setAttribute("aria-expanded", "true");
  }

  function navigateTo(viewName) {
    if (!VIEW_META[viewName]) viewName = "dashboard";
    if (activeView === "typing" && viewName !== "typing") TMTyping.onViewDeactivated();
    if (activeView === "challenge" && viewName !== "challenge") TMChallenges.onViewDeactivated();

    activeView = viewName;
    document.querySelectorAll(".view").forEach((sec) => {
      const match = sec.id === "view-" + viewName;
      sec.hidden = !match;
      sec.classList.toggle("active", match);
    });

    document.querySelectorAll("[data-nav]").forEach((btn) => {
      const isCurrent = btn.getAttribute("data-nav") === viewName;
      if (btn.classList.contains("nav-item") || btn.classList.contains("bnav-item")) {
        btn.classList.toggle("active", isCurrent);
        if (isCurrent) btn.setAttribute("aria-current", "page");
        else btn.removeAttribute("aria-current");
      }
    });

    el("page-title").textContent = VIEW_META[viewName].title;
    el("page-subtitle").textContent = VIEW_META[viewName].subtitle;

    closeMobileSidebar();
    TMLessons.onViewActivated(viewName);
    if (viewName === "typing") TMTyping.onViewActivated();
    if (viewName === "challenge") TMChallenges.onViewActivated();
    if (viewName === "shortcuts") TMShortcuts.onViewActivated();
    refreshDashboardAndProgress();

    try {
      if (window.location.hash !== "#" + viewName) {
        history.replaceState(null, "", "#" + viewName);
      }
    } catch (_) {}

    window.scrollTo({ top: 0, behavior: "auto" });
  }

  function refreshDashboardAndProgress() {
    const s = TMProgress.getState();
    const sum = TMProgress.getSummary();
    const lvl = TMProgress.getLevelInfo();
    const goalSecs = s.dailyGoalMinutes * 60;
    const dailyMins = Math.floor(s.dailySeconds / 60);
    const dailyPct = Math.min(100, Math.round((s.dailySeconds / Math.max(1, goalSecs)) * 100));

    // Sidebar daily goal
    el("sidebar-goal-text").textContent = `${dailyMins} / ${s.dailyGoalMinutes} min`;
    el("sidebar-goal-bar").style.width = dailyPct + "%";

    // Dashboard stats
    el("stat-time").textContent = TMProgress.formatDuration(s.totalPracticeSeconds);
    el("stat-wpm").textContent = `${s.currentWpm || s.bestWpm} WPM`;
    el("stat-accuracy").textContent = `${s.currentAccuracy || s.bestAccuracy}%`;
    el("stat-lessons").textContent = `${sum.coreLessons} / 8`;
    el("stat-stars").textContent = String(s.stars);
    el("stat-daily").textContent = `${dailyMins} / ${s.dailyGoalMinutes} min`;
    el("stat-level").textContent = `Lv. ${lvl.current.level} — ${lvl.current.title}`;
    el("dash-level-bar").style.width = lvl.percent + "%";

    // Module pills
    const totalKeys = TMKeyboard.ALL_KEYS.length;
    el("mod-status-learn").textContent = `${Math.round((s.exploredKeys.length / Math.max(1, totalKeys)) * 100)}% explored`;
    el("mod-status-alphabet").textContent = `${sum.alphaMastered} / 26 letters`;
    el("mod-status-numbers").textContent = `${sum.numMastered} / 10 digits`;
    el("mod-status-special").textContent = `${s.specialKeysLearned.length} / 13 keys`;
    el("mod-status-typing").textContent = `Best: ${s.bestWpm} WPM`;
    el("mod-status-challenge").textContent = `High: ${sum.bestChallenge} pts`;
    el("mod-status-shortcuts").textContent = `${s.shortcutsPracticed.length} / 10 tried`;
    el("mod-status-progress").textContent = `${s.unlockedBadges.length} / ${TMProgress.BADGE_DEFS.length} badges`;

    // Progress view details
    el("pg-level-title").textContent = `Level ${lvl.current.level} — ${lvl.current.title}`;
    el("pg-level-bar").style.width = lvl.percent + "%";
    el("pg-level-next").textContent = lvl.next
      ? `${lvl.next.stars - s.stars} more stars to reach Level ${lvl.next.level} (${lvl.next.title})!`
      : "Maximum level reached — you are a true Typing Master!";

    el("pg-daily-value").textContent = `${dailyMins} / ${s.dailyGoalMinutes} min`;
    el("pg-daily-bar").style.width = dailyPct + "%";
    el("pg-goal-select").value = String(s.dailyGoalMinutes);
    el("pg-total-time").textContent = `Total time practiced: ${TMProgress.formatDuration(s.totalPracticeSeconds)}`;

    el("pg-best-wpm").textContent = `${s.bestWpm} WPM`;
    el("pg-best-acc").textContent = `${s.bestAccuracy}%`;
    el("pg-best-ch").textContent = `${sum.bestChallenge} pts`;
    el("pg-stars").textContent = String(s.stars);

    el("pg-alpha-count").textContent = `${sum.alphaMastered} / 26`;
    el("pg-alpha-bar").style.width = Math.round((sum.alphaMastered / 26) * 100) + "%";
    const alphaChips = el("pg-alpha-chips");
    alphaChips.innerHTML = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map((ch) => {
      const ok = s.alphabet[ch] && s.alphabet[ch].mastered;
      return `<span class="mini-chip${ok ? " done" : ""}">${ch}</span>`;
    }).join("");

    el("pg-num-count").textContent = `${sum.numMastered} / 10`;
    el("pg-num-bar").style.width = Math.round((sum.numMastered / 10) * 100) + "%";
    const numChips = el("pg-num-chips");
    numChips.innerHTML = "1234567890".split("").map((d) => {
      const ok = s.numbers[d] && s.numbers[d].mastered;
      return `<span class="mini-chip${ok ? " done" : ""}">${d}</span>`;
    }).join("");

    // Badges
    const badgesGrid = el("pg-badges-grid");
    badgesGrid.innerHTML = TMProgress.BADGE_DEFS.map((b) => {
      const unlocked = s.unlockedBadges.includes(b.id);
      return `<div class="badge-card${unlocked ? " unlocked" : ""}">
        <span class="badge-emoji" aria-hidden="true">${b.emoji}</span>
        <strong>${b.title}</strong>
        <span>${unlocked ? "Unlocked!" : b.desc}</span>
      </div>`;
    }).join("");

    // History Table
    const tbody = el("pg-history-tbody");
    if (!s.history.length) {
      tbody.innerHTML = `<tr><td colspan="6" class="empty-cell">No typing tests completed yet. Try Typing Practice to record your first score!</td></tr>`;
    } else {
      tbody.innerHTML = s.history.slice(0, 12).map((row) => `
        <tr>
          <td>${escapeHtml(row.date)}</td>
          <td>${escapeHtml(row.level)}</td>
          <td>${escapeHtml(row.lesson)}</td>
          <td><strong>${row.wpm} WPM</strong></td>
          <td>${row.accuracy}%</td>
          <td>${row.errors}</td>
        </tr>`).join("");
    }
  }

  function escapeHtml(str) {
    return String(str || "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"
    }[c]));
  }

  function startPracticeTimer() {
    clearInterval(practiceTickId);
    practiceTickId = setInterval(() => {
      if (!document.hidden && activeView !== "dashboard" && activeView !== "progress") {
        TMProgress.addPracticeSeconds(1);
      }
    }, 1000);
  }

  function isTypingInEditableElement(target) {
    if (!target) return false;
    const tag = target.tagName;
    if (tag === "TEXTAREA" || tag === "SELECT") return true;
    if (tag === "INPUT" && target.id !== "typing-hidden-input") return true;
    return Boolean(target.isContentEditable);
  }

  function bindGlobalEvents() {
    // Navigation buttons
    document.addEventListener("click", (e) => {
      const navBtn = e.target && e.target.closest ? e.target.closest("[data-nav]") : null;
      if (!navBtn) return;
      e.preventDefault();
      navigateTo(navBtn.getAttribute("data-nav"));
    });

    // Mobile Drawer
    el("menu-toggle-btn").addEventListener("click", openMobileSidebar);
    el("sidebar-close-btn").addEventListener("click", closeMobileSidebar);
    el("sidebar-backdrop").addEventListener("click", closeMobileSidebar);

    // Topbar Toggles
    el("toggle-theme-btn").addEventListener("click", () => {
      const cur = TMProgress.getState().settings.theme;
      TMProgress.updateSettings({ theme: cur === "dark" ? "light" : "dark" });
      applySettingsToUI();
    });
    el("toggle-lang-btn").addEventListener("click", () => {
      const cur = TMProgress.getState().settings.showMarathi;
      TMProgress.updateSettings({ showMarathi: !cur });
      applySettingsToUI();
      showToast(!cur ? "English + मराठी explanations ON" : "English-only mode ON");
    });
    el("toggle-sound-btn").addEventListener("click", () => {
      const cur = TMProgress.getState().settings.soundEnabled;
      TMProgress.updateSettings({ soundEnabled: !cur });
      applySettingsToUI();
      if (!cur) TMAudio.correct();
    });
    el("toggle-voice-btn").addEventListener("click", () => {
      const cur = TMProgress.getState().settings.voiceEnabled;
      TMProgress.updateSettings({ voiceEnabled: !cur });
      applySettingsToUI();
    });

    // Daily goal select
    el("pg-goal-select").addEventListener("change", (e) => {
      TMProgress.setDailyGoalMinutes(e.target.value);
      refreshDashboardAndProgress();
      showToast(`Daily goal updated to ${e.target.value} minutes!`, "success");
    });

    // Reset modal
    el("reset-progress-btn").addEventListener("click", () => {
      el("confirm-modal").hidden = false;
    });
    el("confirm-cancel-btn").addEventListener("click", () => {
      el("confirm-modal").hidden = true;
    });
    el("confirm-ok-btn").addEventListener("click", () => {
      TMProgress.resetAll();
      el("confirm-modal").hidden = true;
      refreshDashboardAndProgress();
      TMLessons.onViewActivated(activeView);
      showToast("All progress has been reset.");
    });

    // Physical Keyboard Routing
    window.addEventListener("keydown", (e) => {
      // Allow closing modal with Escape
      if (!el("confirm-modal").hidden && e.code === "Escape") {
        el("confirm-modal").hidden = true;
        return;
      }

      TMKeyboard.handlePhysicalKeyDown(e);

      // Don't hijack typing inside sandbox inputs/textareas
      if (isTypingInEditableElement(e.target)) {
        if (activeView === "shortcuts") TMShortcuts.handleKeyDown(e);
        return;
      }

      if (activeView === "learn" || activeView === "alphabet" || activeView === "numbers" || activeView === "special") {
        TMLessons.handleKeyDown(activeView, e);
      } else if (activeView === "typing") {
        TMTyping.handleKeyDown(e);
      } else if (activeView === "challenge") {
        TMChallenges.handleKeyDown(e);
      } else if (activeView === "shortcuts") {
        TMShortcuts.handleKeyDown(e);
      }
    });

    window.addEventListener("keyup", (e) => {
      TMKeyboard.handlePhysicalKeyUp(e);
      TMLessons.handleKeyUp(activeView);
    });

    window.addEventListener("blur", () => {
      TMKeyboard.clearPressed();
    });

    // Progress listener for toasts & live updates
    TMProgress.onChange((_state, evt, detail) => {
      if (evt === "badge" && detail) {
        TMAudio.achievement();
        showToast(`🏆 Badge Unlocked: ${detail.emoji} ${detail.title} (+3 ⭐)`, "achievement");
      } else if (evt === "lesson") {
        showToast("🎉 Lesson Complete! +5 Bonus Stars!", "success");
      }
      if (evt !== "time" || activeView === "dashboard" || activeView === "progress") {
        refreshDashboardAndProgress();
      }
      // Keep sidebar goal fresh on time tick too
      if (evt === "time") {
        const s = TMProgress.getState();
        const mins = Math.floor(s.dailySeconds / 60);
        const pct = Math.min(100, Math.round((s.dailySeconds / Math.max(1, s.dailyGoalMinutes * 60)) * 100));
        el("sidebar-goal-text").textContent = `${mins} / ${s.dailyGoalMinutes} min`;
        el("sidebar-goal-bar").style.width = pct + "%";
      }
    });
  }

  function init() {
    applySettingsToUI();
    TMLessons.init();
    TMTyping.init();
    TMChallenges.init();
    TMShortcuts.init();
    bindGlobalEvents();
    startPracticeTimer();

    const hashView = (window.location.hash || "").replace(/^#/, "");
    navigateTo(VIEW_META[hashView] ? hashView : "dashboard");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window);
