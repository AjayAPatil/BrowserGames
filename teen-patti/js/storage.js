/* ============================================================================
   Teen Patti (तीन पत्ती) — Safe Local Storage Persistence
   Uses window.GPG.storage when available, with validation & memory fallback.
   ============================================================================ */
(function (root) {
  "use strict";

  const Config = root.TeenPattiConfig;
  const KEYS = Config.STORAGE_KEYS;
  const MAX_HISTORY = 40;
  const mem = new Map();

  function getStorage() {
    if (root.GPG && root.GPG.storage) return root.GPG.storage;
    return null;
  }

  function readJSON(key, fallback) {
    const s = getStorage();
    if (s) {
      return s.getJSON(key, fallback, {
        validate: (v) => v !== null && typeof v === "object"
      });
    }
    try {
      const raw = root.localStorage ? root.localStorage.getItem(key) : null;
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") return parsed;
      }
    } catch (err) {
      // Fallback to memory map
    }
    return mem.has(key) ? mem.get(key) : fallback;
  }

  function writeJSON(key, val) {
    mem.set(key, val);
    const s = getStorage();
    if (s) return s.setJSON(key, val);
    try {
      if (root.localStorage) {
        root.localStorage.setItem(key, JSON.stringify(val));
      }
    } catch (err) {
      // Ignore quota / blocked storage errors
    }
    return { ok: true };
  }

  function defaultStats() {
    return {
      gamesPlayed: 0,
      roundsPlayed: 0,
      wins: 0,
      losses: 0,
      totalChipsWon: 0,
      totalChipsLost: 0,
      currentStreak: 0,
      bestStreak: 0,
      successfulBluffs: 0,
      bestHandCode: 0,
      bestHandLabel: "—",
      bestHandStrength: 0
    };
  }

  function sanitizeRules(raw) {
    const def = Config.DEFAULT_RULES;
    const r = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    const validA23 = Object.keys(Config.A23_RULES);
    return {
      a23Rule: validA23.includes(r.a23Rule) ? r.a23Rule : def.a23Rule,
      blindEnabled: typeof r.blindEnabled === "boolean" ? r.blindEnabled : def.blindEnabled,
      maxConsecutiveBlinds: Config.MAX_BLIND_OPTIONS.includes(Number(r.maxConsecutiveBlinds))
        ? Number(r.maxConsecutiveBlinds)
        : def.maxConsecutiveBlinds,
      sideshowEnabled: typeof r.sideshowEnabled === "boolean" ? r.sideshowEnabled : def.sideshowEnabled,
      sideshowCanDecline: typeof r.sideshowCanDecline === "boolean" ? r.sideshowCanDecline : def.sideshowCanDecline,
      showEnabled: typeof r.showEnabled === "boolean" ? r.showEnabled : def.showEnabled,
      allowSeenShowAgainstBlind:
        typeof r.allowSeenShowAgainstBlind === "boolean"
          ? r.allowSeenShowAgainstBlind
          : def.allowSeenShowAgainstBlind,
      allInEnabled: typeof r.allInEnabled === "boolean" ? r.allInEnabled : def.allInEnabled,
      maxBetMultiplier: Config.MAX_BET_MULTIPLIERS.includes(Number(r.maxBetMultiplier))
        ? Number(r.maxBetMultiplier)
        : def.maxBetMultiplier,
      potLimitMultiplier:
        Number(r.potLimitMultiplier) === 0
          ? 0
          : Math.max(64, Math.min(4096, Number(r.potLimitMultiplier) || def.potLimitMultiplier)),
      tieBreaker: "requester-loses",
      turnTimeoutAction: r.turnTimeoutAction === "auto-call" ? "auto-call" : "pack"
    };
  }

  function sanitizeSettings(raw) {
    const def = Config.DEFAULT_SETTINGS;
    const obj = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    const validModes = ["ai", "local", "practice"];
    const validDiffs = ["easy", "medium", "hard"];
    const validSpeeds = Object.keys(Config.SPEED_PRESETS);

    const aiCount = Math.max(2, Math.min(5, Math.floor(Number(obj.aiCount) || def.aiCount)));
    const localPlayerCount = Math.max(2, Math.min(6, Math.floor(Number(obj.localPlayerCount) || def.localPlayerCount)));
    const startingChips = Config.STARTING_CHIP_OPTIONS.includes(Number(obj.startingChips))
      ? Number(obj.startingChips)
      : def.startingChips;
    const bootAmount = Config.BOOT_OPTIONS.includes(Number(obj.bootAmount))
      ? Math.min(Math.floor(startingChips / 5), Number(obj.bootAmount))
      : Math.min(Math.floor(startingChips / 5), def.bootAmount);
    const turnTimeoutSec = Config.TIMEOUT_OPTIONS.includes(Number(obj.turnTimeoutSec))
      ? Number(obj.turnTimeoutSec)
      : def.turnTimeoutSec;

    const rawNames = Array.isArray(obj.localNames) ? obj.localNames : [];
    const localNames = [0, 1, 2, 3, 4, 5].map((i) => {
      const n = typeof rawNames[i] === "string" ? rawNames[i].trim() : "";
      return n ? n.slice(0, 18) : def.localNames[i];
    });

    // Respect global GPG audio preference if explicitly stored, otherwise disabled by default
    let soundEnabled = def.soundEnabled;
    if (typeof obj.soundEnabled === "boolean") {
      soundEnabled = obj.soundEnabled;
    }

    const playerName =
      typeof obj.playerName === "string" && obj.playerName.trim()
        ? obj.playerName.trim().slice(0, 18)
        : def.playerName;

    return {
      mode: validModes.includes(obj.mode) ? obj.mode : def.mode,
      aiCount: aiCount,
      localPlayerCount: localPlayerCount,
      difficulty: validDiffs.includes(obj.difficulty) ? obj.difficulty : def.difficulty,
      startingChips: startingChips,
      bootAmount: Math.max(1, bootAmount),
      playerName: playerName,
      localNames: localNames,
      rules: sanitizeRules(obj.rules),
      turnTimeoutSec: turnTimeoutSec,
      animationsEnabled: typeof obj.animationsEnabled === "boolean" ? obj.animationsEnabled : def.animationsEnabled,
      animSpeed: validSpeeds.includes(obj.animSpeed) ? obj.animSpeed : def.animSpeed,
      soundEnabled: soundEnabled,
      autoSortCards: typeof obj.autoSortCards === "boolean" ? obj.autoSortCards : def.autoSortCards,
      showTutorialHints: typeof obj.showTutorialHints === "boolean" ? obj.showTutorialHints : def.showTutorialHints,
      confirmPack: typeof obj.confirmPack === "boolean" ? obj.confirmPack : def.confirmPack,
      confirmShow: typeof obj.confirmShow === "boolean" ? obj.confirmShow : def.confirmShow
    };
  }

  function sanitizeStats(raw) {
    const base = defaultStats();
    const obj = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    const numKeys = [
      "gamesPlayed",
      "roundsPlayed",
      "wins",
      "losses",
      "totalChipsWon",
      "totalChipsLost",
      "currentStreak",
      "bestStreak",
      "successfulBluffs",
      "bestHandCode",
      "bestHandStrength"
    ];
    for (let i = 0; i < numKeys.length; i++) {
      const k = numKeys[i];
      const n = Number(obj[k]);
      base[k] = Number.isFinite(n) && n >= 0 ? n : 0;
    }
    base.bestHandLabel =
      typeof obj.bestHandLabel === "string" && obj.bestHandLabel ? obj.bestHandLabel.slice(0, 60) : "—";
    return base;
  }

  function loadSettings() {
    return sanitizeSettings(readJSON(KEYS.settings, Config.DEFAULT_SETTINGS));
  }

  function saveSettings(settings) {
    const clean = sanitizeSettings(settings);
    writeJSON(KEYS.settings, clean);
    return clean;
  }

  function loadStats() {
    return sanitizeStats(readJSON(KEYS.stats, defaultStats()));
  }

  function saveStats(stats) {
    const clean = sanitizeStats(stats);
    writeJSON(KEYS.stats, clean);
    return clean;
  }

  function loadHistory() {
    const raw = readJSON(KEYS.history, []);
    if (!Array.isArray(raw)) return [];
    return raw.filter((item) => item && typeof item === "object").slice(0, MAX_HISTORY);
  }

  /**
   * Records a finished round for the primary player (seat 0).
   * Practice mode does not record competitive win/loss statistics.
   */
  function recordRound(state, humanSeat) {
    if (!state || !state.outcome || state.mode === "practice") {
      return { stats: loadStats(), history: loadHistory(), recorded: false };
    }

    const seat = typeof humanSeat === "number" ? humanSeat : 0;
    const player = state.players[seat];
    if (!player) return { stats: loadStats(), history: loadHistory(), recorded: false };

    const stats = loadStats();
    stats.roundsPlayed += 1;
    stats.gamesPlayed += 1;

    const net = player.winAmount - player.roundContribution;
    if (player.isWinner && player.winAmount > 0) {
      stats.wins += 1;
      stats.currentStreak += 1;
      if (stats.currentStreak > stats.bestStreak) stats.bestStreak = stats.currentStreak;
      if (net > 0) stats.totalChipsWon += net;
      if (player.bluffedThisRound) stats.successfulBluffs += 1;
    } else {
      stats.losses += 1;
      stats.currentStreak = 0;
      if (player.roundContribution > 0) stats.totalChipsLost += player.roundContribution;
    }

    // Track best hand achieved (when human actually looked at or revealed cards)
    if (player.handEval && (player.hasSeen || player.revealedAtShow)) {
      if (player.handEval.strength > stats.bestHandStrength) {
        stats.bestHandStrength = player.handEval.strength;
        stats.bestHandCode = player.handEval.categoryCode;
        stats.bestHandLabel = player.handEval.label;
      }
    }

    saveStats(stats);

    const history = loadHistory();
    history.unshift({
      ts: Date.now(),
      round: state.roundNumber,
      mode: state.mode,
      difficulty: state.mode === "local" ? "local" : state.difficulty,
      pot: state.outcome.pot,
      net: net,
      won: Boolean(player.isWinner),
      reason: state.outcome.reason,
      hand: player.hasSeen || player.revealedAtShow ? (player.handEval ? player.handEval.label : "—") : "Blind"
    });
    const trimmed = history.slice(0, MAX_HISTORY);
    writeJSON(KEYS.history, trimmed);

    return { stats: stats, history: trimmed, recorded: true };
  }

  function clearStats() {
    const fresh = defaultStats();
    saveStats(fresh);
    writeJSON(KEYS.history, []);
    return { stats: fresh, history: [] };
  }

  root.TeenPattiStorage = Object.freeze({
    defaultStats,
    loadSettings,
    saveSettings,
    loadStats,
    saveStats,
    loadHistory,
    recordRound,
    clearStats
  });
})(window);
