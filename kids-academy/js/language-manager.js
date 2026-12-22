/* ============================================================================
   Graph Paper Kids Academy — Language Manager (English / मराठी / Bilingual)
   Supports: "en" | "mr" | "bi" (English + Marathi displayed together)
   ============================================================================ */
(function () {
  "use strict";
  window.GPKA = window.GPKA || {};

  const listeners = [];
  const MODES = ["en", "mr", "bi"];

  function getLang() {
    const val = window.GPKA.progress.getState().language;
    return MODES.includes(val) ? val : "en";
  }

  function isMr() { return getLang() === "mr"; }
  function isEn() { return getLang() === "en"; }
  function isBi() { return getLang() === "bi"; }

  function interpolate(str, vars) {
    if (!vars || typeof vars !== "object") return str;
    let out = str;
    Object.keys(vars).forEach((k) => {
      out = out.replace(new RegExp("\\{" + k + "\\}", "g"), String(vars[k]));
    });
    return out;
  }

  function t(key, vars) {
    const lang = getLang();
    const enDict = window.GPKA.I18N.en || {};
    const mrDict = window.GPKA.I18N.mr || enDict;
    if (lang === "mr") {
      const s = mrDict[key] !== undefined ? mrDict[key] : (enDict[key] || key);
      return interpolate(s, vars);
    }
    const s = enDict[key] !== undefined ? enDict[key] : key;
    return interpolate(s, vars);
  }

  // Picks display text according to mode: EN only, MR only, or "EN / MR"
  function pick(enText, mrText) {
    const lang = getLang();
    if (lang === "mr") return mrText || enText || "";
    if (lang === "bi") {
      if (enText && mrText && enText !== mrText) return `${enText} / ${mrText}`;
      return enText || mrText || "";
    }
    return enText || mrText || "";
  }

  // Formats a number using Devanagari digits in Marathi mode, both in Bilingual mode
  function num(n) {
    const lang = getLang();
    const dev = window.GPKA.marathiUtils ? window.GPKA.marathiUtils.toDevanagariDigits(n) : String(n);
    if (lang === "mr") return dev;
    if (lang === "bi") return `${n} (${dev})`;
    return String(n);
  }

  function shortBadge(lang) {
    if (lang === "en") return "EN";
    if (lang === "mr") return "मराठी";
    return "EN+म";
  }

  function applyDOM() {
    const lang = getLang();
    document.documentElement.lang = lang === "mr" ? "mr" : "en";
    document.documentElement.setAttribute("data-lang-mode", lang);

    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      el.textContent = t(key);
    });

    document.querySelectorAll(".lang-chip").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-lang") === lang);
    });

    const headerLang = document.getElementById("header-lang-label");
    if (headerLang) {
      const next = MODES[(MODES.indexOf(lang) + 1) % MODES.length];
      headerLang.textContent = shortBadge(next);
    }
  }

  function setLang(lang) {
    const normalized = MODES.includes(lang) ? lang : "en";
    window.GPKA.progress.setSetting("language", normalized);
    applyDOM();
    listeners.forEach((fn) => {
      try { fn(normalized); } catch (e) {}
    });
  }

  function toggleLang() {
    const cur = getLang();
    const next = MODES[(MODES.indexOf(cur) + 1) % MODES.length];
    setLang(next);
  }

  function onChange(fn) {
    if (typeof fn === "function") listeners.push(fn);
  }

  window.GPKA.lang = {
    getLang,
    isMr,
    isEn,
    isBi,
    t,
    pick,
    num,
    applyDOM,
    setLang,
    toggleLang,
    onChange
  };
})();
