/* ============================================================================
   Graph Paper Kids Academy — Language Manager (English / मराठी)
   ============================================================================ */
(function () {
  "use strict";
  window.GPKA = window.GPKA || {};

  const listeners = [];

  function getLang() {
    return window.GPKA.progress.getState().language === "mr" ? "mr" : "en";
  }

  function t(key, vars) {
    const lang = getLang();
    const dict = window.GPKA.I18N[lang] || window.GPKA.I18N.en;
    let str = dict[key] !== undefined ? dict[key] : (window.GPKA.I18N.en[key] || key);
    if (vars && typeof vars === "object") {
      Object.keys(vars).forEach((k) => {
        str = str.replace(new RegExp("\\{" + k + "\\}", "g"), String(vars[k]));
      });
    }
    return str;
  }

  function applyDOM() {
    const lang = getLang();
    document.documentElement.lang = lang;

    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      el.textContent = t(key);
    });

    document.querySelectorAll(".lang-chip").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-lang") === lang);
    });

    const headerLang = document.getElementById("header-lang-label");
    if (headerLang) headerLang.textContent = lang === "en" ? "मराठी" : "EN";
  }

  function setLang(lang) {
    const normalized = lang === "mr" ? "mr" : "en";
    window.GPKA.progress.setSetting("language", normalized);
    applyDOM();
    listeners.forEach((fn) => {
      try { fn(normalized); } catch (e) {}
    });
  }

  function toggleLang() {
    setLang(getLang() === "en" ? "mr" : "en");
  }

  function onChange(fn) {
    if (typeof fn === "function") listeners.push(fn);
  }

  window.GPKA.lang = {
    getLang,
    t,
    applyDOM,
    setLang,
    toggleLang,
    onChange
  };
})();
