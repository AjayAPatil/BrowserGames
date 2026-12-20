/* ============================================================================
   Graph Paper Kids Academy — Screen Router & Navigation
   Pure client-side hash router. Zero back links to the parent Games Archive!
   ============================================================================ */
(function () {
  "use strict";
  window.GPKA = window.GPKA || {};

  const SCREENS = {
    welcome: { id: "screen-welcome", titleKey: "appTitle", showHeader: false },
    home: { id: "screen-home", titleKey: "appTitle", showHeader: true },
    "apple-garden": { id: "screen-apple-garden", titleKey: "appleGardenTitle", showHeader: true },
    alphabet: { id: "screen-alphabet", titleKey: "alphabetTitle", showHeader: true },
    numbers: { id: "screen-numbers", titleKey: "numbersTitle", showHeader: true },
    counting: { id: "screen-counting", titleKey: "countingTitle", showHeader: true },
    stages: { id: "screen-stages", titleKey: "stagesTitle", showHeader: true },
    progress: { id: "screen-progress", titleKey: "myProgress", showHeader: true },
    settings: { id: "screen-settings", titleKey: "parentSettingsTitle", showHeader: true }
  };

  let current = "welcome";
  const renderers = {};

  function register(name, fn) {
    renderers[name] = fn;
  }

  function updateHeader() {
    const meta = SCREENS[current] || SCREENS.home;
    const header = document.getElementById("app-header");
    const titleEl = document.getElementById("header-title");
    if (header) header.classList.toggle("hidden", !meta.showHeader);
    if (titleEl) titleEl.textContent = window.GPKA.lang.t(meta.titleKey);
  }

  function go(name, params) {
    const prev = current;
    const target = SCREENS[name] ? name : "home";
    if (prev !== target) {
      if (prev === "apple-garden" && window.GPKA.appleGarden && typeof window.GPKA.appleGarden.cancelPending === "function") {
        window.GPKA.appleGarden.cancelPending();
      }
      if (prev === "stages" && window.GPKA.stages && typeof window.GPKA.stages.cancelPending === "function") {
        window.GPKA.stages.cancelPending();
      }
    }
    current = target;
    document.querySelectorAll(".screen").forEach((el) => el.classList.remove("active"));
    const el = document.getElementById(SCREENS[target].id);
    if (el) el.classList.add("active");
    updateHeader();
    if (typeof renderers[target] === "function") {
      renderers[target](params);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
    try {
      if (window.location.hash !== "#" + target) {
        history.replaceState(null, "", "#" + target);
      }
    } catch (e) {}
  }

  function refreshCurrent() {
    updateHeader();
    if (typeof renderers[current] === "function") {
      renderers[current]();
    }
  }

  function getCurrent() {
    return current;
  }

  window.GPKA.nav = {
    register,
    go,
    refreshCurrent,
    updateHeader,
    getCurrent,
    hasScreen: (name) => Boolean(SCREENS[name])
  };
})();
