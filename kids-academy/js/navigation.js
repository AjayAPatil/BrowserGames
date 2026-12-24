/* ============================================================================
   Graph Paper Kids Academy — Screen Router & Navigation
   Pure client-side hash router. Zero back links to the parent Games Archive!
   ============================================================================ */
(function () {
  "use strict";
  window.GPKA = window.GPKA || {};

  const SCREENS = {
    welcome: { id: "screen-welcome", titleKey: "appTitle", showHeader: false, nav: "" },
    home: { id: "screen-home", titleKey: "appTitle", showHeader: true, nav: "home" },
    "apple-garden": { id: "screen-apple-garden", titleKey: "appleGardenTitle", showHeader: true, nav: "games" },
    alphabet: { id: "screen-alphabet", titleKey: "alphabetTitle", showHeader: true, nav: "learn" },
    "marathi-abc": { id: "screen-marathi-abc", titleKey: "marathiAbcTitle", showHeader: true, nav: "learn" },
    numbers: { id: "screen-numbers", titleKey: "numbersTitle", showHeader: true, nav: "learn" },
    counting: { id: "screen-counting", titleKey: "countingTitle", showHeader: true, nav: "learn" },
    "fruit-basket": { id: "screen-fruit-basket", titleKey: "fruitBasketTitle", showHeader: true, nav: "games" },
    balloons: { id: "screen-balloons", titleKey: "balloonsTitle", showHeader: true, nav: "games" },
    "number-match": { id: "screen-number-match", titleKey: "numberMatchTitle", showHeader: true, nav: "games" },
    "animal-friends": { id: "screen-animal-friends", titleKey: "animalFriendsTitle", showHeader: true, nav: "games" },
    "shape-world": { id: "screen-shape-world", titleKey: "shapeWorldTitle", showHeader: true, nav: "games" },
    "memory-match": { id: "screen-memory-match", titleKey: "memoryMatchTitle", showHeader: true, nav: "games" },
    stages: { id: "screen-stages", titleKey: "stagesTitle", showHeader: true, nav: "home" },
    progress: { id: "screen-progress", titleKey: "myProgress", showHeader: true, nav: "progress" },
    settings: { id: "screen-settings", titleKey: "parentSettingsTitle", showHeader: true, nav: "settings" }
  };

  let current = "welcome";
  const renderers = {};

  function register(name, fn) {
    renderers[name] = fn;
  }

  function updateHeader() {
    const meta = SCREENS[current] || SCREENS.home;
    const header = document.getElementById("app-header");
    const bottomNav = document.getElementById("bottom-quick-nav");
    const root = document.getElementById("screen-root");
    const titleEl = document.getElementById("header-title");
    if (header) header.classList.toggle("hidden", !meta.showHeader);
    if (bottomNav) {
      bottomNav.classList.toggle("hidden", !meta.showHeader);
      bottomNav.querySelectorAll("[data-qnav]").forEach((b) => {
        b.classList.toggle("active", b.getAttribute("data-qnav") === meta.nav);
      });
    }
    if (root) root.classList.toggle("no-header", !meta.showHeader);
    if (titleEl) titleEl.textContent = window.GPKA.lang.t(meta.titleKey);
  }

  function cleanupPrev(prev) {
    if (prev === "apple-garden" && window.GPKA.appleGarden && window.GPKA.appleGarden.cancelPending) {
      window.GPKA.appleGarden.cancelPending();
    }
    if (prev === "stages" && window.GPKA.stages && window.GPKA.stages.cancelPending) {
      window.GPKA.stages.cancelPending();
    }
    if (prev === "alphabet" && window.GPKA.alphabet && window.GPKA.alphabet.destroyTracer) {
      window.GPKA.alphabet.destroyTracer();
    }
    if (prev === "marathi-abc" && window.GPKA.marathiAbc && window.GPKA.marathiAbc.destroyTracer) {
      window.GPKA.marathiAbc.destroyTracer();
    }
    if (prev === "numbers" && window.GPKA.numbers && window.GPKA.numbers.destroyTracer) {
      window.GPKA.numbers.destroyTracer();
    }
    if (prev === "shape-world" && window.GPKA.shapeWorld && window.GPKA.shapeWorld.destroyTracer) {
      window.GPKA.shapeWorld.destroyTracer();
    }
    if (prev === "memory-match" && window.GPKA.memoryMatch && window.GPKA.memoryMatch.cleanup) {
      window.GPKA.memoryMatch.cleanup();
    }
  }

  function go(name, params) {
    const prev = current;
    const target = SCREENS[name] ? name : "home";
    if (prev !== target) cleanupPrev(prev);
    current = target;
    document.querySelectorAll(".screen").forEach((el) => el.classList.remove("active"));
    const el = document.getElementById(SCREENS[target].id);
    if (el) el.classList.add("active");
    updateHeader();
    if (typeof renderers[target] === "function") {
      renderers[target](params);
    }
    try { window.scrollTo({ top: 0, behavior: "auto" }); } catch (e) { window.scrollTo(0, 0); }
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
