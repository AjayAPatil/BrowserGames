/* ============================================================================
   Graph Paper Dots & Boxes — Complete Game Engine, AI & Canvas Renderer
   Vanilla ES6+ · Zero external dependencies · Works offline & on file://
   ============================================================================ */

(function () {
  "use strict";

  /* --------------------------------------------------------------------------
     1. CONSTANTS & CONFIGURATION
     -------------------------------------------------------------------------- */
  const STORAGE_KEY = "graph_paper_dots_and_boxes_v1";

  const BOARD_CONFIGS = {
    3: { dots: 3, label: "Beginner", desc: "Beginner — 3 × 3 dots (4 possible boxes)" },
    4: { dots: 4, label: "Easy", desc: "Easy — 4 × 4 dots (9 possible boxes)" },
    5: { dots: 5, label: "Medium", desc: "Medium — 5 × 5 dots (16 possible boxes)" },
    6: { dots: 6, label: "Hard", desc: "Hard — 6 × 6 dots (25 possible boxes)" },
    8: { dots: 8, label: "Expert", desc: "Expert — 8 × 8 dots (49 possible boxes)" }
  };

  const DIFFICULTY_LABELS = {
    easy: "Easy",
    medium: "Medium",
    hard: "Hard"
  };

  const PLAYER_COLORS = {
    1: {
      stroke: "#2f80ed",
      dark: "#1d5cb5",
      fill: "rgba(47, 128, 237, 0.16)",
      hatch: "rgba(47, 128, 237, 0.14)",
      glow: "rgba(47, 128, 237, 0.35)"
    },
    2: {
      stroke: "#e4572e",
      dark: "#b83d1a",
      fill: "rgba(228, 87, 46, 0.16)",
      hatch: "rgba(228, 87, 46, 0.14)",
      glow: "rgba(228, 87, 46, 0.35)"
    }
  };

  const INK_COLOR = "#1d2b53";
  const GUIDE_COLOR = "#d4e1ec";
  const GRID_MINOR_COLOR = "#eaf1f8";
  const AI_THINK_DELAY = {
    easy: 340,
    medium: 420,
    hard: 480
  };
  const AI_COMPUTE_BUDGET_MS = 180;

  const REDUCED_MOTION =
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function createDefaultStorage() {
    return {
      settings: {
        mode: "ai",
        boardSize: 4,
        difficulty: "medium",
        p1Name: "Player 1",
        p2Name: "Player 2",
        starter: "1",
        tabletopFlip: true,
        sound: true
      },
      stats: {
        ai: {
          played: 0,
          won: 0,
          lost: 0,
          draws: 0,
          currentStreak: 0,
          bestStreak: 0,
          byDifficulty: {
            easy: { w: 0, l: 0, d: 0 },
            medium: { w: 0, l: 0, d: 0 },
            hard: { w: 0, l: 0, d: 0 }
          }
        },
        pvp: {
          played: 0,
          won: 0,
          lost: 0,
          draws: 0,
          currentStreak: 0,
          bestStreak: 0
        }
      },
      altStarterNext: 1
    };
  }

  /* --------------------------------------------------------------------------
     2. STORAGE MANAGER (Safe localStorage with in-memory fallback)
     -------------------------------------------------------------------------- */
  function isPlainObject(val) {
    return val !== null && typeof val === "object" && !Array.isArray(val);
  }

  function sanitizeCount(val) {
    const num = Number(val);
    return Number.isFinite(num) && num >= 0 ? Math.floor(num) : 0;
  }

  function sanitizeDiffStats(raw, defaults) {
    const src = isPlainObject(raw) ? raw : {};
    return {
      w: sanitizeCount(src.w !== undefined ? src.w : defaults.w),
      l: sanitizeCount(src.l !== undefined ? src.l : defaults.l),
      d: sanitizeCount(src.d !== undefined ? src.d : defaults.d)
    };
  }

  const StorageManager = {
    available: false,
    data: createDefaultStorage(),

    init() {
      try {
        const testKey = "__gpg_dab_test__";
        window.localStorage.setItem(testKey, "1");
        window.localStorage.removeItem(testKey);
        this.available = true;
      } catch (err) {
        console.warn("LocalStorage unavailable; using in-memory fallback:", err);
        this.available = false;
      }
      this.load();
    },

    load() {
      const defaults = createDefaultStorage();
      if (!this.available) {
        this.data = defaults;
        return;
      }
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) {
          this.data = defaults;
          return;
        }
        const parsed = JSON.parse(raw);
        if (!isPlainObject(parsed)) {
          console.warn("Invalid stored data structure; using defaults.");
          this.data = defaults;
          return;
        }
        const parsedSettings = isPlainObject(parsed.settings) ? parsed.settings : {};
        const parsedStats = isPlainObject(parsed.stats) ? parsed.stats : {};
        const parsedAi = isPlainObject(parsedStats.ai) ? parsedStats.ai : {};
        const parsedByDiff = isPlainObject(parsedAi.byDifficulty) ? parsedAi.byDifficulty : {};
        const parsedPvp = isPlainObject(parsedStats.pvp) ? parsedStats.pvp : {};

        const mergedSettings = { ...defaults.settings, ...parsedSettings };
        mergedSettings.boardSize = Number(mergedSettings.boardSize);
        if (typeof mergedSettings.p1Name !== "string") mergedSettings.p1Name = defaults.settings.p1Name;
        if (typeof mergedSettings.p2Name !== "string") mergedSettings.p2Name = defaults.settings.p2Name;
        mergedSettings.tabletopFlip =
          typeof mergedSettings.tabletopFlip === "boolean"
            ? mergedSettings.tabletopFlip
            : defaults.settings.tabletopFlip;
        mergedSettings.sound =
          typeof mergedSettings.sound === "boolean" ? mergedSettings.sound : defaults.settings.sound;

        this.data = {
          settings: mergedSettings,
          stats: {
            ai: {
              played: sanitizeCount(parsedAi.played),
              won: sanitizeCount(parsedAi.won),
              lost: sanitizeCount(parsedAi.lost),
              draws: sanitizeCount(parsedAi.draws),
              currentStreak: sanitizeCount(parsedAi.currentStreak),
              bestStreak: sanitizeCount(parsedAi.bestStreak),
              byDifficulty: {
                easy: sanitizeDiffStats(parsedByDiff.easy, defaults.stats.ai.byDifficulty.easy),
                medium: sanitizeDiffStats(parsedByDiff.medium, defaults.stats.ai.byDifficulty.medium),
                hard: sanitizeDiffStats(parsedByDiff.hard, defaults.stats.ai.byDifficulty.hard)
              }
            },
            pvp: {
              played: sanitizeCount(parsedPvp.played),
              won: sanitizeCount(parsedPvp.won),
              lost: sanitizeCount(parsedPvp.lost),
              draws: sanitizeCount(parsedPvp.draws),
              currentStreak: sanitizeCount(parsedPvp.currentStreak),
              bestStreak: sanitizeCount(parsedPvp.bestStreak)
            }
          },
          altStarterNext: parsed.altStarterNext === 2 ? 2 : 1
        };

        // Validate loaded values
        if (!BOARD_CONFIGS[this.data.settings.boardSize]) {
          this.data.settings.boardSize = 4;
        }
        if (!["ai", "pvp", "local2p"].includes(this.data.settings.mode)) {
          this.data.settings.mode = "ai";
        }
        if (!DIFFICULTY_LABELS[this.data.settings.difficulty]) {
          this.data.settings.difficulty = "medium";
        }
        if (!["1", "2", "alt"].includes(String(this.data.settings.starter))) {
          this.data.settings.starter = "1";
        }
      } catch (err) {
        console.warn("Failed to load saved Dots & Boxes data; using defaults:", err);
        this.data = defaults;
      }
    },

    save() {
      if (!this.available) return;
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
      } catch (err) {
        console.warn("Failed to save Dots & Boxes data:", err);
      }
    },

    recordResult(mode, difficulty, winner) {
      const isNewStreakRecord = { value: false };
      if (mode === "ai") {
        const s = this.data.stats.ai;
        const d = s.byDifficulty[difficulty] || s.byDifficulty.medium;
        s.played += 1;
        if (winner === 1) {
          s.won += 1;
          d.w += 1;
          s.currentStreak += 1;
          if (s.currentStreak > s.bestStreak) {
            s.bestStreak = s.currentStreak;
            isNewStreakRecord.value = true;
          }
        } else if (winner === 2) {
          s.lost += 1;
          d.l += 1;
          s.currentStreak = 0;
        } else {
          s.draws += 1;
          d.d += 1;
        }
      } else {
        const s = this.data.stats.pvp;
        s.played += 1;
        if (winner === 1) {
          s.won += 1;
          s.currentStreak += 1;
          if (s.currentStreak > s.bestStreak) {
            s.bestStreak = s.currentStreak;
            isNewStreakRecord.value = true;
          }
        } else if (winner === 2) {
          s.lost += 1;
          s.currentStreak = 0;
        } else {
          s.draws += 1;
        }
      }
      this.save();
      return isNewStreakRecord.value;
    },

    resetStats() {
      const defaults = createDefaultStorage();
      this.data.stats = defaults.stats;
      this.save();
    }
  };

  /* --------------------------------------------------------------------------
     3. SOUND ENGINE (Web Audio API — zero audio asset files)
     -------------------------------------------------------------------------- */
  const SoundEngine = {
    ctx: null,
    enabled: true,
    scratchBuffer: null,
    scratchSampleRate: 0,

    init(enabled) {
      this.enabled = Boolean(enabled);
    },

    unlock() {
      if (!this.enabled) return;
      try {
        if (!this.ctx) {
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          if (!AudioCtx) return;
          this.ctx = new AudioCtx();
        }
        if (this.ctx.state === "suspended") {
          this.ctx.resume().catch(() => {});
        }
      } catch (_err) {
        // Ignore browsers blocking Web Audio
      }
    },

    setEnabled(val) {
      this.enabled = Boolean(val);
      if (this.enabled) this.unlock();
    },

    _tone(freq, duration, type = "sine", gainPeak = 0.08, delay = 0, freqEnd = null) {
      if (!this.enabled || !this.ctx || this.ctx.state !== "running") return;
      try {
        const now = this.ctx.currentTime + delay;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        if (freqEnd !== null) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
        }
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + duration + 0.02);
      } catch (_err) {
        // Ignore audio scheduling errors
      }
    },

    _pencilScratch(duration = 0.085, gainPeak = 0.045) {
      if (!this.enabled || !this.ctx || this.ctx.state !== "running") return;
      try {
        const bufferDuration = 0.09;
        if (!this.scratchBuffer || this.scratchSampleRate !== this.ctx.sampleRate) {
          const sampleCount = Math.floor(this.ctx.sampleRate * bufferDuration);
          const buffer = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
          const channel = buffer.getChannelData(0);
          for (let i = 0; i < sampleCount; i++) {
            const env = Math.sin((i / sampleCount) * Math.PI);
            channel[i] = (Math.random() * 2 - 1) * env;
          }
          this.scratchBuffer = buffer;
          this.scratchSampleRate = this.ctx.sampleRate;
        }
        const source = this.ctx.createBufferSource();
        source.buffer = this.scratchBuffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = "bandpass";
        filter.frequency.setValueAtTime(2200, this.ctx.currentTime);
        filter.Q.setValueAtTime(1.4, this.ctx.currentTime);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(gainPeak, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);

        source.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        source.start();
        if (duration < bufferDuration) {
          source.stop(this.ctx.currentTime + duration + 0.01);
        }
      } catch (_err) {
        // Ignore
      }
    },

    playClick() {
      this.unlock();
      this._tone(540, 0.055, "triangle", 0.06, 0, 620);
    },

    playLine(isAI = false) {
      this.unlock();
      this._pencilScratch(0.09, isAI ? 0.036 : 0.05);
      this._tone(isAI ? 290 : 340, 0.08, "triangle", 0.045, 0, isAI ? 240 : 410);
    },

    playBox(count = 1, combo = 0) {
      this.unlock();
      const base = 440 + Math.min(combo, 6) * 42;
      this._tone(base, 0.13, "triangle", 0.09, 0.02, base * 1.12);
      this._tone(base * 1.25, 0.18, "sine", 0.085, 0.09, base * 1.32);
      if (count >= 2) {
        this._tone(base * 1.5, 0.22, "sine", 0.09, 0.16);
      }
    },

    playTurn() {
      this._tone(310, 0.055, "sine", 0.035, 0.07, 360);
    },

    playWin() {
      this.unlock();
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, i) => {
        this._tone(f, 0.28, "triangle", 0.09, 0.08 + i * 0.1);
      });
    },

    playLose() {
      this.unlock();
      const notes = [392.0, 349.23, 311.13, 261.63];
      notes.forEach((f, i) => {
        this._tone(f, 0.25, "sine", 0.07, 0.08 + i * 0.11);
      });
    },

    playDraw() {
      this.unlock();
      this._tone(440, 0.24, "triangle", 0.07, 0.06);
      this._tone(523.25, 0.28, "triangle", 0.07, 0.18);
    }
  };

  /* --------------------------------------------------------------------------
     4. BOARD GEOMETRY CACHE (Precomputed adjacency tables per board size)
     -------------------------------------------------------------------------- */
  const topologyCache = new Map();

  function getTopology(n) {
    if (topologyCache.has(n)) return topologyCache.get(n);

    const b = n - 1;
    const hCount = n * b;
    const vCount = b * n;
    const totalEdges = hCount + vCount;
    const totalBoxes = b * b;

    const edges = new Array(totalEdges);
    const edgeAdjBoxes = new Array(totalEdges);
    const boxEdges = new Array(totalBoxes);
    for (let i = 0; i < totalBoxes; i++) boxEdges[i] = [];

    // Horizontal edges: ID 0 .. hCount - 1
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < b; c++) {
        const id = r * b + c;
        edges[id] = { id, isH: true, r, c, r1: r, c1: c, r2: r, c2: c + 1 };
        const adj = [];
        if (r > 0) {
          const topBox = (r - 1) * b + c;
          adj.push(topBox);
          boxEdges[topBox].push(id);
        }
        if (r < b) {
          const botBox = r * b + c;
          adj.push(botBox);
          boxEdges[botBox].push(id);
        }
        edgeAdjBoxes[id] = adj;
      }
    }

    // Vertical edges: ID hCount .. totalEdges - 1
    for (let r = 0; r < b; r++) {
      for (let c = 0; c < n; c++) {
        const id = hCount + r * n + c;
        edges[id] = { id, isH: false, r, c, r1: r, c1: c, r2: r + 1, c2: c };
        const adj = [];
        if (c > 0) {
          const leftBox = r * b + (c - 1);
          adj.push(leftBox);
          boxEdges[leftBox].push(id);
        }
        if (c < b) {
          const rightBox = r * b + c;
          adj.push(rightBox);
          boxEdges[rightBox].push(id);
        }
        edgeAdjBoxes[id] = adj;
      }
    }

    // Deterministic Zobrist random 32-bit pairs for AI transposition table
    let seed = 0x9e3779b9 ^ (n * 0x85ebca6b);
    const nextRand = () => {
      seed = Math.imul(seed ^ (seed >>> 16), 0x85ebca6b);
      seed = Math.imul(seed ^ (seed >>> 13), 0xc2b2ae35);
      return (seed ^ (seed >>> 16)) >>> 0;
    };
    const zobristHi = new Uint32Array(totalEdges);
    const zobristLo = new Uint32Array(totalEdges);
    for (let i = 0; i < totalEdges; i++) {
      zobristHi[i] = nextRand();
      zobristLo[i] = nextRand();
    }
    const zobristTurnHi = nextRand();
    const zobristTurnLo = nextRand();

    const topo = {
      n,
      b,
      hCount,
      vCount,
      totalEdges,
      totalBoxes,
      edges,
      edgeAdjBoxes,
      boxEdges,
      zobristHi,
      zobristLo,
      zobristTurnHi,
      zobristTurnLo
    };
    topologyCache.set(n, topo);
    return topo;
  }

  /* --------------------------------------------------------------------------
     5. BOARD STATE (Pure game logic, decoupled from DOM & rendering)
     -------------------------------------------------------------------------- */
  class BoardState {
    constructor(n = 4, startingPlayer = 1) {
      this.topo = getTopology(n);
      this.n = n;
      this.b = this.topo.b;
      this.edgeOwners = new Uint8Array(this.topo.totalEdges);
      this.boxOwners = new Uint8Array(this.topo.totalBoxes);
      this.boxSides = new Uint8Array(this.topo.totalBoxes);
      this.currentPlayer = startingPlayer === 2 ? 2 : 1;
      this.scores = [0, 0, 0]; // index 1 = P1, index 2 = P2
      this.movesPlayed = 0;
      this.boxesClaimed = 0;
      this.lastMove = -1;
      this.hashHi = this.currentPlayer === 2 ? this.topo.zobristTurnHi : 0;
      this.hashLo = this.currentPlayer === 2 ? this.topo.zobristTurnLo : 0;
    }

    clone() {
      const copy = new BoardState(this.n, this.currentPlayer);
      copy.edgeOwners.set(this.edgeOwners);
      copy.boxOwners.set(this.boxOwners);
      copy.boxSides.set(this.boxSides);
      copy.scores[1] = this.scores[1];
      copy.scores[2] = this.scores[2];
      copy.movesPlayed = this.movesPlayed;
      copy.boxesClaimed = this.boxesClaimed;
      copy.lastMove = this.lastMove;
      copy.hashHi = this.hashHi;
      copy.hashLo = this.hashLo;
      return copy;
    }

    isLegal(edgeId) {
      return (
        Number.isInteger(edgeId) &&
        edgeId >= 0 &&
        edgeId < this.topo.totalEdges &&
        this.edgeOwners[edgeId] === 0
      );
    }

    applyMove(edgeId) {
      if (!this.isLegal(edgeId)) {
        return { valid: false, completedBoxes: [], extraTurn: false, gameOver: false, player: this.currentPlayer };
      }
      const player = this.currentPlayer;
      this.edgeOwners[edgeId] = player;
      this.hashHi = (this.hashHi ^ this.topo.zobristHi[edgeId]) >>> 0;
      this.hashLo = (this.hashLo ^ this.topo.zobristLo[edgeId]) >>> 0;
      this.movesPlayed += 1;
      this.lastMove = edgeId;

      const adj = this.topo.edgeAdjBoxes[edgeId];
      const completedBoxes = [];
      for (let i = 0; i < adj.length; i++) {
        const boxIdx = adj[i];
        const nextCount = this.boxSides[boxIdx] + 1;
        this.boxSides[boxIdx] = nextCount;
        if (nextCount === 4) {
          this.boxOwners[boxIdx] = player;
          this.scores[player] += 1;
          this.boxesClaimed += 1;
          completedBoxes.push(boxIdx);
        }
      }

      const extraTurn = completedBoxes.length > 0;
      const gameOver = this.boxesClaimed === this.topo.totalBoxes;
      if (!extraTurn && !gameOver) {
        this.currentPlayer = player === 1 ? 2 : 1;
        this.hashHi = (this.hashHi ^ this.topo.zobristTurnHi) >>> 0;
        this.hashLo = (this.hashLo ^ this.topo.zobristTurnLo) >>> 0;
      }

      return { valid: true, completedBoxes, extraTurn, gameOver, player };
    }

    /** Fast reversible move used inside AI search (no allocations when buf provided) */
    applyFast(edgeId) {
      const player = this.currentPlayer;
      this.edgeOwners[edgeId] = player;
      this.hashHi = (this.hashHi ^ this.topo.zobristHi[edgeId]) >>> 0;
      this.hashLo = (this.hashLo ^ this.topo.zobristLo[edgeId]) >>> 0;
      this.movesPlayed += 1;

      const adj = this.topo.edgeAdjBoxes[edgeId];
      let c1 = -1;
      let c2 = -1;
      let completedCount = 0;
      for (let i = 0; i < adj.length; i++) {
        const boxIdx = adj[i];
        const nextCount = this.boxSides[boxIdx] + 1;
        this.boxSides[boxIdx] = nextCount;
        if (nextCount === 4) {
          this.boxOwners[boxIdx] = player;
          this.scores[player] += 1;
          this.boxesClaimed += 1;
          if (completedCount === 0) c1 = boxIdx;
          else c2 = boxIdx;
          completedCount += 1;
        }
      }

      const switched = completedCount === 0;
      if (switched) {
        this.currentPlayer = player === 1 ? 2 : 1;
        this.hashHi = (this.hashHi ^ this.topo.zobristTurnHi) >>> 0;
        this.hashLo = (this.hashLo ^ this.topo.zobristTurnLo) >>> 0;
      }

      // Pack undo info cleanly into a small integer bitmask
      // bit 0: switched, bits 1-2: completedCount, c1/c2 returned separately via small object or fields
      return { player, switched, completedCount, c1, c2 };
    }

    undoFast(edgeId, undo) {
      if (undo.switched) {
        this.currentPlayer = undo.player;
        this.hashHi = (this.hashHi ^ this.topo.zobristTurnHi) >>> 0;
        this.hashLo = (this.hashLo ^ this.topo.zobristTurnLo) >>> 0;
      }
      this.edgeOwners[edgeId] = 0;
      this.hashHi = (this.hashHi ^ this.topo.zobristHi[edgeId]) >>> 0;
      this.hashLo = (this.hashLo ^ this.topo.zobristLo[edgeId]) >>> 0;
      this.movesPlayed -= 1;

      const adj = this.topo.edgeAdjBoxes[edgeId];
      for (let i = 0; i < adj.length; i++) {
        this.boxSides[adj[i]] -= 1;
      }
      if (undo.c1 !== -1) {
        this.boxOwners[undo.c1] = 0;
        this.scores[undo.player] -= 1;
        this.boxesClaimed -= 1;
      }
      if (undo.c2 !== -1) {
        this.boxOwners[undo.c2] = 0;
        this.scores[undo.player] -= 1;
        this.boxesClaimed -= 1;
      }
    }

    getRemainingEdges() {
      return this.topo.totalEdges - this.movesPlayed;
    }

    getLegalMoves() {
      const list = [];
      for (let e = 0; e < this.topo.totalEdges; e++) {
        if (this.edgeOwners[e] === 0) list.push(e);
      }
      return list;
    }

    isGameOver() {
      return this.boxesClaimed === this.topo.totalBoxes;
    }

    getWinner() {
      if (!this.isGameOver()) return -1;
      if (this.scores[1] > this.scores[2]) return 1;
      if (this.scores[2] > this.scores[1]) return 2;
      return 0; // draw
    }

    countCompletedByMove(edgeId) {
      const adj = this.topo.edgeAdjBoxes[edgeId];
      let count = 0;
      for (let i = 0; i < adj.length; i++) {
        if (this.boxSides[adj[i]] === 3) count += 1;
      }
      return count;
    }

    createsThirdSide(edgeId) {
      const adj = this.topo.edgeAdjBoxes[edgeId];
      for (let i = 0; i < adj.length; i++) {
        if (this.boxSides[adj[i]] === 2) return true;
      }
      return false;
    }

    isSafeMove(edgeId) {
      return this.countCompletedByMove(edgeId) === 0 && !this.createsThirdSide(edgeId);
    }

    edgeDistanceFromCenter(edgeId) {
      const ed = this.topo.edges[edgeId];
      const midR = (ed.r1 + ed.r2) * 0.5;
      const midC = (ed.c1 + ed.c2) * 0.5;
      const center = (this.n - 1) * 0.5;
      return Math.abs(midR - center) + Math.abs(midC - center);
    }
  }

  /* --------------------------------------------------------------------------
     6. STRATEGIC AI ENGINE (Easy, Medium, Hard with Chain/Loop & Alpha-Beta)
     -------------------------------------------------------------------------- */
  const DotsAI = {
    chooseMove(state, difficulty) {
      const legal = state.getLegalMoves();
      if (legal.length === 0) return -1;
      if (legal.length === 1) return legal[0];

      if (difficulty === "easy") {
        return this._easyMove(state, legal);
      }
      if (difficulty === "medium") {
        return this._mediumMove(state, legal);
      }
      return this._hardMove(state, legal);
    },

    /** Measure exact boxes opponent can immediately capture in one greedy chain after `edgeId` */
    _measureImmediateGiveaway(state, edgeId) {
      const sim = state.clone();
      const first = sim.applyMove(edgeId);
      if (!first.valid || first.gameOver || first.extraTurn) return 0;

      let given = 0;
      let keepGoing = true;
      while (keepGoing && !sim.isGameOver()) {
        let bestBoxEdge = -1;
        let bestGain = 0;
        for (let e = 0; e < sim.topo.totalEdges; e++) {
          if (sim.edgeOwners[e] !== 0) continue;
          const gain = sim.countCompletedByMove(e);
          if (gain > bestGain) {
            bestGain = gain;
            bestBoxEdge = e;
            if (gain === 2) break;
          }
        }
        if (bestBoxEdge !== -1) {
          const res = sim.applyMove(bestBoxEdge);
          given += res.completedBoxes.length;
        } else {
          keepGoing = false;
        }
      }
      return given;
    },

    /** Full greedy rollout from `state` to end of game (for double-cross verification) */
    _greedyRolloutScoreDiff(state, perspectivePlayer) {
      const sim = state.clone();
      while (!sim.isGameOver()) {
        let move = -1;
        let bestGain = 0;
        // 1. Take any completable box
        for (let e = 0; e < sim.topo.totalEdges; e++) {
          if (sim.edgeOwners[e] !== 0) continue;
          const g = sim.countCompletedByMove(e);
          if (g > bestGain) {
            bestGain = g;
            move = e;
            if (g === 2) break;
          }
        }
        // 2. Otherwise pick safe move
        if (move === -1) {
          for (let e = 0; e < sim.topo.totalEdges; e++) {
            if (sim.edgeOwners[e] === 0 && sim.isSafeMove(e)) {
              move = e;
              break;
            }
          }
        }
        // 3. Otherwise open smallest chain
        if (move === -1) {
          let minGive = Infinity;
          for (let e = 0; e < sim.topo.totalEdges; e++) {
            if (sim.edgeOwners[e] !== 0) continue;
            const give = this._measureImmediateGiveaway(sim, e);
            if (give < minGive) {
              minGive = give;
              move = e;
              if (minGive === 1) break;
            }
          }
        }
        if (move === -1) break;
        sim.applyMove(move);
      }
      const opp = perspectivePlayer === 1 ? 2 : 1;
      return sim.scores[perspectivePlayer] - sim.scores[opp];
    },

    /** Find chains/loops of 2- or 3-sided boxes for strategic Hard AI */
    _analyzeChains(state) {
      const topo = state.topo;
      const visited = new Uint8Array(topo.totalBoxes);
      const chains = [];

      for (let b = 0; b < topo.totalBoxes; b++) {
        if (visited[b] || state.boxOwners[b] !== 0) continue;
        if (state.boxSides[b] < 2) continue;

        const queue = [b];
        visited[b] = 1;
        let head = 0;
        let hasOpenEnd = false;
        let openEnds = 0;
        const boxes = [];

        while (head < queue.length) {
          const cur = queue[head++];
          boxes.push(cur);
          if (state.boxSides[cur] === 3) {
            hasOpenEnd = true;
            openEnds += 1;
          }
          const bEdges = topo.boxEdges[cur];
          for (let i = 0; i < bEdges.length; i++) {
            const e = bEdges[i];
            if (state.edgeOwners[e] !== 0) continue;
            const adj = topo.edgeAdjBoxes[e];
            for (let j = 0; j < adj.length; j++) {
              const nb = adj[j];
              if (nb !== cur && !visited[nb] && state.boxOwners[nb] === 0 && state.boxSides[nb] >= 2) {
                visited[nb] = 1;
                queue.push(nb);
              }
            }
          }
        }

        chains.push({
          boxes,
          length: boxes.length,
          hasOpenEnd,
          openEnds
        });
      }
      return chains;
    },

    /** Easy AI: Takes most completing boxes, occasionally misses, mostly casual random moves */
    _easyMove(state, legal) {
      const completing = [];
      const safe = [];
      for (let i = 0; i < legal.length; i++) {
        const e = legal[i];
        if (state.countCompletedByMove(e) > 0) completing.push(e);
        else if (state.isSafeMove(e)) safe.push(e);
      }

      // 82% chance to grab an available box; 18% chance to make a beginner mistake
      if (completing.length > 0 && Math.random() < 0.82) {
        return completing[Math.floor(Math.random() * completing.length)];
      }

      // 55% chance to play a safe move if available; otherwise random legal move
      if (safe.length > 0 && Math.random() < 0.55) {
        return safe[Math.floor(Math.random() * safe.length)];
      }

      return legal[Math.floor(Math.random() * legal.length)];
    },

    /** Medium AI: Always grabs boxes, avoids 3rd sides, minimizes giveaways when forced */
    _mediumMove(state, legal) {
      const completing = [];
      const safe = [];
      const risky = [];

      for (let i = 0; i < legal.length; i++) {
        const e = legal[i];
        const gain = state.countCompletedByMove(e);
        if (gain > 0) completing.push({ e, gain });
        else if (!state.createsThirdSide(e)) safe.push(e);
        else risky.push(e);
      }

      // 1. Always complete available boxes (prefer double completions)
      if (completing.length > 0) {
        completing.sort((a, b) => b.gain - a.gain || a.e - b.e);
        return completing[0].e;
      }

      // 2. Pick a safe move (deterministic preference for fewer 2-sided boxes created)
      if (safe.length > 0) {
        let bestEdge = safe[0];
        let bestScore = -Infinity;
        for (let i = 0; i < safe.length; i++) {
          const e = safe[i];
          const adj = state.topo.edgeAdjBoxes[e];
          let twoSidedCreated = 0;
          for (let j = 0; j < adj.length; j++) {
            if (state.boxSides[adj[j]] === 1) twoSidedCreated += 1;
          }
          const score = -twoSidedCreated * 10 - state.edgeDistanceFromCenter(e) * 0.1;
          if (score > bestScore) {
            bestScore = score;
            bestEdge = e;
          }
        }
        return bestEdge;
      }

      // 3. Forced to open a chain: pick the smallest immediate chain giveaway
      let bestRisky = risky[0];
      let minGive = Infinity;
      for (let i = 0; i < risky.length; i++) {
        const e = risky[i];
        const give = this._measureImmediateGiveaway(state, e);
        if (give < minGive) {
          minGive = give;
          bestRisky = e;
          if (minGive === 1) break;
        }
      }
      return bestRisky;
    },

    /** Hard AI: Chain/loop awareness, double-cross endgame, bounded alpha-beta minimax with TT */
    _hardMove(state, legal) {
      const aiPlayer = state.currentPlayer;
      const remaining = state.getRemainingEdges();

      const completing = [];
      const safe = [];
      const risky = [];
      for (let i = 0; i < legal.length; i++) {
        const e = legal[i];
        const gain = state.countCompletedByMove(e);
        if (gain > 0) completing.push(e);
        else if (!state.createsThirdSide(e)) safe.push(e);
        else risky.push(e);
      }

      // When safe moves remain, only let search override the heuristic if it finds a clear winning line
      if (remaining <= 14 && safe.length === 0) {
        const searchBest = this._runBoundedSearch(state, aiPlayer, AI_COMPUTE_BUDGET_MS);
        if (searchBest !== -1) return searchBest;
      }

      // Case A: Safe moves exist
      if (safe.length > 0) {
        // Grab free boxes right away when safe moves still exist
        if (completing.length > 0) {
          completing.sort(
            (a, b) => state.countCompletedByMove(b) - state.countCompletedByMove(a) || a - b
          );
          return completing[0];
        }

        // In late safe-move phase (<= 14 edges), run alpha-beta; accept its move if strictly better
        // or if it stays safe, so Hard AI never throws away free boxes to a weaker opponent unnecessarily.
        if (remaining <= 14) {
          const res = this._runBoundedSearch(state, aiPlayer, AI_COMPUTE_BUDGET_MS, true);
          if (res && res.move !== -1 && (state.isSafeMove(res.move) || res.val > 0)) {
            return res.move;
          }
        }

        // Choose best strategic safe move:
        // - Prefer creating fewer 2-sided boxes (delays long chains)
        // - Maximize remaining safe moves after this move
        // - Slight deterministic center preference for strong control
        let bestMove = safe[0];
        let bestEval = -Infinity;

        for (let i = 0; i < safe.length; i++) {
          const e = safe[i];
          const adj = state.topo.edgeAdjBoxes[e];
          let makesTwoSided = 0;
          let touchesEmpty = 0;
          for (let j = 0; j < adj.length; j++) {
            const sides = state.boxSides[adj[j]];
            if (sides === 1) makesTwoSided += 1;
            else if (sides === 0) touchesEmpty += 1;
          }

          // Count safe moves remaining after playing e
          const undo = state.applyFast(e);
          let nextSafe = 0;
          for (let k = 0; k < state.topo.totalEdges; k++) {
            if (state.edgeOwners[k] === 0 && !state.createsThirdSide(k)) nextSafe += 1;
          }
          state.undoFast(e, undo);

          // Avoid leaving an odd/even trap carelessly; favor keeping flexibility & avoiding 2-sided corridors
          const score =
            nextSafe * 3.2 -
            makesTwoSided * 11.5 +
            touchesEmpty * 2.5 -
            state.edgeDistanceFromCenter(e) * 0.35;

          if (score > bestEval || (Math.abs(score - bestEval) < 1e-6 && e < bestMove)) {
            bestEval = score;
            bestMove = e;
          }
        }
        return bestMove;
      }

      // Case B: NO safe moves left! Endgame chain & double-cross territory!
      if (completing.length > 0) {
        // Check if we can try a bounded alpha-beta search first (often solves up to 22 edges!)
        if (remaining <= 24) {
          const searchBest = this._runBoundedSearch(state, aiPlayer, AI_COMPUTE_BUDGET_MS);
          if (searchBest !== -1) return searchBest;
        }

        // Heuristic Double-Cross Check:
        // Compare greedy box completion vs sacrificing the tail of the current chain
        const chains = this._analyzeChains(state);
        const openChains = chains.filter((c) => c.hasOpenEnd);
        const closedChains = chains.filter((c) => !c.hasOpenEnd && c.length >= 2);

        // If we are about to finish the last 2 boxes of an open chain AND a larger closed chain exists,
        // test whether the double-cross move yields a strictly better final score difference!
        if (openChains.length === 1 && openChains[0].length === 2 && closedChains.length > 0) {
          const maxClosed = Math.max(...closedChains.map((c) => c.length));
          if (maxClosed >= 3) {
            // Find the completing move vs the double-cross (shared inner/far edge) move
            const takeMove = completing[0];
            const simTake = state.clone();
            simTake.applyMove(takeMove);
            const takeDiff = this._greedyRolloutScoreDiff(simTake, aiPlayer);

            let bestSacEdge = -1;
            let bestSacDiff = takeDiff;
            for (let i = 0; i < risky.length; i++) {
              const sac = risky[i];
              // Only consider sacrificing inside the open 2-box chain
              const adj = state.topo.edgeAdjBoxes[sac];
              const inOpenChain = adj.some((bx) => openChains[0].boxes.includes(bx));
              if (!inOpenChain) continue;

              const simSac = state.clone();
              simSac.applyMove(sac);
              const sacDiff = this._greedyRolloutScoreDiff(simSac, aiPlayer);
              if (sacDiff > bestSacDiff) {
                bestSacDiff = sacDiff;
                bestSacEdge = sac;
              }
            }
            if (bestSacEdge !== -1) return bestSacEdge;
          }
        }

        // Otherwise take completing boxes (prefer completing 2 boxes at once)
        completing.sort(
          (a, b) => state.countCompletedByMove(b) - state.countCompletedByMove(a) || a - b
        );
        return completing[0];
      }

      // Case C: No safe moves and no completing moves — must open the smallest chain!
      if (remaining <= 22) {
        const searchBest = this._runBoundedSearch(state, aiPlayer, AI_COMPUTE_BUDGET_MS);
        if (searchBest !== -1) return searchBest;
      }

      let bestSac = risky[0];
      let minGive = Infinity;
      for (let i = 0; i < risky.length; i++) {
        const e = risky[i];
        const give = this._measureImmediateGiveaway(state, e);
        if (give < minGive || (give === minGive && e < bestSac)) {
          minGive = give;
          bestSac = e;
          if (minGive === 1) break;
        }
      }
      return bestSac;
    },

    /** Bounded iterative-deepening alpha-beta search with Zobrist transposition table */
    _runBoundedSearch(rootState, maxPlayer, timeBudgetMs, returnDetails = false) {
      const deadline = performance.now() + timeBudgetMs;
      const tt = new Map();
      const MAX_TT = 45000;
      let aborted = false;
      let nodes = 0;
      const MAX_NODES = 160000;

      const sim = rootState.clone();
      const totalEdges = sim.topo.totalEdges;
      const remaining = sim.getRemainingEdges();

      const orderMoves = (s) => {
        const comp = [];
        const safe = [];
        const risky = [];
        for (let e = 0; e < totalEdges; e++) {
          if (s.edgeOwners[e] !== 0) continue;
          const g = s.countCompletedByMove(e);
          if (g > 0) comp.push({ e, g });
          else if (!s.createsThirdSide(e)) safe.push(e);
          else risky.push(e);
        }
        comp.sort((a, b) => b.g - a.g || a.e - b.e);
        const out = [];
        for (let i = 0; i < comp.length; i++) out.push(comp[i].e);
        for (let i = 0; i < safe.length; i++) out.push(safe[i]);
        for (let i = 0; i < risky.length; i++) out.push(risky[i]);
        return out;
      };

      const evaluate = (s) => {
        const opp = maxPlayer === 1 ? 2 : 1;
        let score = (s.scores[maxPlayer] - s.scores[opp]) * 100;
        // Boxes with 3 sides are immediately claimable by side to move
        let ready = 0;
        let twoSided = 0;
        for (let b = 0; b < s.topo.totalBoxes; b++) {
          const sides = s.boxSides[b];
          if (sides === 3) ready += 1;
          else if (sides === 2) twoSided += 1;
        }
        const turnSign = s.currentPlayer === maxPlayer ? 1 : -1;
        score += turnSign * ready * 92;
        score -= turnSign * twoSided * 6;
        return score;
      };

      const alphabeta = (depth, alpha, beta) => {
        nodes += 1;
        if ((nodes & 255) === 0) {
          if (performance.now() >= deadline || nodes >= MAX_NODES) {
            aborted = true;
            return 0;
          }
        }
        if (sim.isGameOver()) {
          const opp = maxPlayer === 1 ? 2 : 1;
          return (sim.scores[maxPlayer] - sim.scores[opp]) * 100;
        }
        if (depth === 0) return evaluate(sim);

        const key = `${sim.hashHi}:${sim.hashLo}`;
        const entry = tt.get(key);
        if (entry && entry.depth >= depth) {
          if (entry.flag === 0) return entry.val;
          if (entry.flag === 1 && entry.val > alpha) alpha = entry.val;
          else if (entry.flag === 2 && entry.val < beta) beta = entry.val;
          if (alpha >= beta) return entry.val;
        }

        const isMax = sim.currentPlayer === maxPlayer;
        const moves = orderMoves(sim);
        let bestVal = isMax ? -Infinity : Infinity;
        const origAlpha = alpha;
        const origBeta = beta;

        for (let i = 0; i < moves.length; i++) {
          const e = moves[i];
          const undo = sim.applyFast(e);
          const val = alphabeta(depth - 1, alpha, beta);
          sim.undoFast(e, undo);
          if (aborted) return 0;

          if (isMax) {
            if (val > bestVal) bestVal = val;
            if (bestVal > alpha) alpha = bestVal;
          } else {
            if (val < bestVal) bestVal = val;
            if (bestVal < beta) beta = bestVal;
          }
          if (alpha >= beta) break;
        }

        if (tt.size < MAX_TT) {
          let flag = 0;
          if (bestVal <= origAlpha) flag = 2; // upper bound
          else if (bestVal >= origBeta) flag = 1; // lower bound
          tt.set(key, { depth, val: bestVal, flag });
        }
        return bestVal;
      };

      const rootMoves = orderMoves(sim);
      let bestMove = rootMoves[0];
      let bestVal = -Infinity;

      const maxDepth = Math.min(remaining, remaining <= 14 ? remaining : 10);
      for (let depth = 2; depth <= maxDepth; depth++) {
        aborted = false;
        let iterBestMove = bestMove;
        let iterBestVal = -Infinity;
        let alpha = -Infinity;
        const beta = Infinity;

        for (let i = 0; i < rootMoves.length; i++) {
          const e = rootMoves[i];
          const undo = sim.applyFast(e);
          const val = alphabeta(depth - 1, alpha, beta);
          sim.undoFast(e, undo);
          if (aborted) break;

          if (val > iterBestVal || (val === iterBestVal && e < iterBestMove)) {
            iterBestVal = val;
            iterBestMove = e;
          }
          if (val > alpha) alpha = val;
        }

        if (!aborted) {
          bestMove = iterBestMove;
          bestVal = iterBestVal;
        } else {
          break;
        }
      }

      return returnDetails ? { move: bestMove, val: bestVal } : bestMove;
    }
  };

  /* --------------------------------------------------------------------------
     7. CANVAS BOARD RENDERER (High-DPI, hand-drawn pencil lines, touch & drag)
     -------------------------------------------------------------------------- */
  class BoardRenderer {
    constructor(canvas, frameEl) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.frameEl = frameEl;
      this.state = null;

      this.dpr = 1;
      this.cssSize = 360;
      this.pad = 36;
      this.step = 80;
      this.dotRadius = 7;
      this.lineWidth = 5.5;

      this.hoveredEdge = -1;
      this.focusedEdge = 0; // for keyboard navigation
      this.keyboardActive = false;
      this.dragStartDot = null;
      this.dragCurrentPos = null;
      this.dragTargetEdge = -1;

      this.edgeAnims = new Map(); // edgeId -> { start, duration }
      this.boxAnims = new Map(); // boxIdx -> { start, duration }
      this.floaters = []; // { x, y, text, color, start, duration }
      this.rafId = null;
      this.paused = false;

      this.resize();
    }

    setState(state) {
      this.state = state;
      this.hoveredEdge = -1;
      this.dragStartDot = null;
      this.dragCurrentPos = null;
      this.dragTargetEdge = -1;
      this.edgeAnims.clear();
      this.boxAnims.clear();
      this.floaters = [];
      this.focusedEdge = 0;
      this.computeLayout();
      this.requestDraw();
    }

    resize() {
      const rect = this.frameEl.getBoundingClientRect();
      const avail = Math.max(120, Math.min(rect.width - 20, rect.height - 20, 600));
      this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      this.cssSize = Math.floor(avail);
      this.canvas.style.width = this.cssSize + "px";
      this.canvas.style.height = this.cssSize + "px";
      this.canvas.width = Math.round(this.cssSize * this.dpr);
      this.canvas.height = Math.round(this.cssSize * this.dpr);
      this.computeLayout();
      this.requestDraw();
    }

    computeLayout() {
      if (!this.state) return;
      const n = this.state.n;
      this.pad = Math.max(24, Math.min(44, this.cssSize * (n >= 8 ? 0.068 : 0.095)));
      this.step = (this.cssSize - this.pad * 2) / (n - 1);
      this.dotRadius = Math.max(4.5, Math.min(8.5, this.step * (n >= 8 ? 0.13 : 0.115)));
      this.lineWidth = Math.max(4, Math.min(7.5, this.step * 0.095));
    }

    dotPos(r, c) {
      return {
        x: this.pad + c * this.step,
        y: this.pad + r * this.step
      };
    }

    clientToCanvas(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: clientX - rect.left,
        y: clientY - rect.top
      };
    }

    /** Find the nearest legal edge to canvas coordinates (large forgiving mobile hitbox) */
    hitTestEdge(x, y) {
      if (!this.state) return -1;
      const topo = this.state.topo;
      const threshold = Math.max(18, this.step * 0.44);
      let bestId = -1;
      let bestDist = threshold;

      for (let e = 0; e < topo.totalEdges; e++) {
        if (this.state.edgeOwners[e] !== 0) continue;
        const ed = topo.edges[e];
        const p1 = this.dotPos(ed.r1, ed.c1);
        const p2 = this.dotPos(ed.r2, ed.c2);

        let dist;
        if (ed.isH) {
          const clampedX = Math.max(p1.x + this.dotRadius * 0.4, Math.min(p2.x - this.dotRadius * 0.4, x));
          dist = Math.hypot(x - clampedX, y - p1.y);
        } else {
          const clampedY = Math.max(p1.y + this.dotRadius * 0.4, Math.min(p2.y - this.dotRadius * 0.4, y));
          dist = Math.hypot(x - p1.x, y - clampedY);
        }

        if (dist < bestDist) {
          bestDist = dist;
          bestId = e;
        }
      }
      return bestId;
    }

    hitTestDot(x, y) {
      if (!this.state) return null;
      const rHit = Math.max(18, this.step * 0.34);
      let best = null;
      let bestDist = rHit;
      for (let r = 0; r < this.state.n; r++) {
        for (let c = 0; c < this.state.n; c++) {
          const p = this.dotPos(r, c);
          const d = Math.hypot(x - p.x, y - p.y);
          if (d < bestDist) {
            bestDist = d;
            best = { r, c };
          }
        }
      }
      return best;
    }

    findEdgeBetweenDots(d1, d2) {
      if (!this.state || !d1 || !d2) return -1;
      const dr = Math.abs(d1.r - d2.r);
      const dc = Math.abs(d1.c - d2.c);
      if (dr + dc !== 1) return -1;
      const topo = this.state.topo;
      if (dr === 0) {
        const r = d1.r;
        const c = Math.min(d1.c, d2.c);
        return r * topo.b + c;
      }
      const r = Math.min(d1.r, d2.r);
      const c = d1.c;
      return topo.hCount + r * topo.n + c;
    }

    animateMove(edgeId, completedBoxes, player) {
      const now = performance.now();
      const dur = REDUCED_MOTION ? 1 : 210;
      this.edgeAnims.set(edgeId, { start: now, duration: dur });

      if (completedBoxes && completedBoxes.length > 0) {
        let sumX = 0;
        let sumY = 0;
        for (let i = 0; i < completedBoxes.length; i++) {
          const bx = completedBoxes[i];
          this.boxAnims.set(bx, { start: now + 60, duration: REDUCED_MOTION ? 1 : 320 });
          const br = Math.floor(bx / this.state.b);
          const bc = bx % this.state.b;
          sumX += this.pad + (bc + 0.5) * this.step;
          sumY += this.pad + (br + 0.5) * this.step;
        }
        const cx = sumX / completedBoxes.length;
        const cy = sumY / completedBoxes.length;
        this.floaters.push({
          x: cx,
          y: cy,
          text: `+${completedBoxes.length}`,
          color: PLAYER_COLORS[player].dark,
          start: now + 40,
          duration: REDUCED_MOTION ? 1 : 780
        });
      }

      // Advance keyboard focus to nearest remaining legal edge if needed
      if (this.state.edgeOwners[this.focusedEdge] !== 0) {
        const legal = this.state.getLegalMoves();
        if (legal.length > 0) this.focusedEdge = legal[0];
      }

      this.requestDraw();
    }

    requestDraw() {
      if (this.rafId !== null || this.paused) return;
      this.rafId = window.requestAnimationFrame((t) => this._frame(t));
    }

    pauseLoop() {
      this.paused = true;
      if (this.rafId !== null) {
        window.cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    resumeLoop() {
      this.paused = false;
      this.requestDraw();
    }

    _frame(now) {
      this.rafId = null;
      const keepAnimating = this.draw(now);
      if (keepAnimating && !this.paused && !document.hidden) {
        this.rafId = window.requestAnimationFrame((t) => this._frame(t));
      }
    }

    draw(now = performance.now()) {
      const ctx = this.ctx;
      const state = this.state;
      if (!state) return false;

      ctx.save();
      ctx.scale(this.dpr, this.dpr);
      ctx.clearRect(0, 0, this.cssSize, this.cssSize);

      // Subtle inner graph-paper sheet feel
      ctx.fillStyle = "#fcfdff";
      ctx.fillRect(0, 0, this.cssSize, this.cssSize);

      const n = state.n;
      const b = state.b;
      const topo = state.topo;
      let needsMoreFrames = false;

      // 1. Subtle notebook cross-grid lines
      ctx.strokeStyle = GRID_MINOR_COLOR;
      ctx.lineWidth = 1;
      const subStep = this.step / 2;
      ctx.beginPath();
      for (let gx = this.pad % subStep; gx < this.cssSize; gx += subStep) {
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, this.cssSize);
      }
      for (let gy = this.pad % subStep; gy < this.cssSize; gy += subStep) {
        ctx.moveTo(0, gy);
        ctx.lineTo(this.cssSize, gy);
      }
      ctx.stroke();

      // 2. Completed Boxes (fill + subtle diagonal pencil hatching + label)
      for (let bx = 0; bx < topo.totalBoxes; bx++) {
        const owner = state.boxOwners[bx];
        if (owner === 0) continue;
        const br = Math.floor(bx / b);
        const bc = bx % b;
        const x = this.pad + bc * this.step;
        const y = this.pad + br * this.step;
        const padIn = Math.max(2, this.lineWidth * 0.45);
        const size = this.step - padIn * 2;

        let alpha = 1;
        let popScale = 1;
        const anim = this.boxAnims.get(bx);
        if (anim) {
          const p = Math.min(1, Math.max(0, (now - anim.start) / anim.duration));
          if (p < 1) needsMoreFrames = true;
          else this.boxAnims.delete(bx);
          alpha = easeOutCubic(p);
          popScale = 0.72 + 0.28 * easeOutBack(p);
        }

        const palette = PLAYER_COLORS[owner];
        ctx.save();
        ctx.translate(x + this.step * 0.5, y + this.step * 0.5);
        ctx.scale(popScale, popScale);
        ctx.translate(-(x + this.step * 0.5), -(y + this.step * 0.5));
        ctx.globalAlpha = alpha;

        // Soft box fill
        ctx.fillStyle = palette.fill;
        roundRect(ctx, x + padIn, y + padIn, size, size, Math.max(3, this.step * 0.08));
        ctx.fill();

        // Diagonal notebook hatching inside box
        ctx.save();
        roundRect(ctx, x + padIn, y + padIn, size, size, Math.max(3, this.step * 0.08));
        ctx.clip();
        ctx.strokeStyle = palette.hatch;
        ctx.lineWidth = Math.max(1.5, this.step * 0.025);
        ctx.beginPath();
        const hatchGap = Math.max(8, this.step * 0.18);
        for (let d = -size; d < size * 2; d += hatchGap) {
          ctx.moveTo(x + padIn + d, y + padIn + size);
          ctx.lineTo(x + padIn + d + size, y + padIn);
        }
        ctx.stroke();
        ctx.restore();

        // Player badge letter inside box
        const fontSize = Math.max(12, Math.min(28, this.step * 0.34));
        ctx.fillStyle = palette.dark;
        ctx.font = `800 ${fontSize}px "Trebuchet MS", system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const mark = this._getBoxMark(owner);
        ctx.fillText(mark, x + this.step * 0.5, y + this.step * 0.52);

        ctx.restore();
      }

      // 3. Undrawn guide lines (very soft dashed notebook hints)
      ctx.strokeStyle = GUIDE_COLOR;
      ctx.lineWidth = Math.max(1.5, this.lineWidth * 0.34);
      ctx.setLineDash([4, 6]);
      ctx.lineCap = "round";
      ctx.beginPath();
      for (let e = 0; e < topo.totalEdges; e++) {
        if (state.edgeOwners[e] !== 0) continue;
        const ed = topo.edges[e];
        const p1 = this.dotPos(ed.r1, ed.c1);
        const p2 = this.dotPos(ed.r2, ed.c2);
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // 4. Hover / Keyboard Focus / Drag preview edge
      const activePreview =
        this.dragTargetEdge !== -1
          ? this.dragTargetEdge
          : this.hoveredEdge !== -1
          ? this.hoveredEdge
          : this.keyboardActive && state.isLegal(this.focusedEdge)
          ? this.focusedEdge
          : -1;

      if (activePreview !== -1 && state.isLegal(activePreview)) {
        const ed = topo.edges[activePreview];
        const p1 = this.dotPos(ed.r1, ed.c1);
        const p2 = this.dotPos(ed.r2, ed.c2);
        const pal = PLAYER_COLORS[state.currentPlayer];

        ctx.save();
        ctx.strokeStyle = pal.glow;
        ctx.lineWidth = this.lineWidth * 2.15;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();

        ctx.strokeStyle = pal.stroke;
        ctx.lineWidth = this.lineWidth * 0.9;
        ctx.globalAlpha = 0.72;
        ctx.setLineDash([8, 5]);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
        ctx.restore();
      }

      // Live pencil drag rubberband line
      if (this.dragStartDot && this.dragCurrentPos) {
        const sp = this.dotPos(this.dragStartDot.r, this.dragStartDot.c);
        const pal = PLAYER_COLORS[state.currentPlayer];
        ctx.save();
        ctx.strokeStyle = pal.stroke;
        ctx.globalAlpha = 0.45;
        ctx.lineWidth = this.lineWidth * 0.85;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(sp.x, sp.y);
        ctx.lineTo(this.dragCurrentPos.x, this.dragCurrentPos.y);
        ctx.stroke();
        ctx.restore();
      }

      // 5. Drawn player lines (smooth hand-drawn pencil strokes with animation)
      for (let e = 0; e < topo.totalEdges; e++) {
        const owner = state.edgeOwners[e];
        if (owner === 0) continue;
        const ed = topo.edges[e];
        const p1 = this.dotPos(ed.r1, ed.c1);
        const p2 = this.dotPos(ed.r2, ed.c2);
        const pal = PLAYER_COLORS[owner];

        let progress = 1;
        const anim = this.edgeAnims.get(e);
        if (anim) {
          progress = Math.min(1, Math.max(0, (now - anim.start) / anim.duration));
          if (progress < 1) needsMoreFrames = true;
          else this.edgeAnims.delete(e);
          progress = easeOutCubic(progress);
        }

        const isLast = e === state.lastMove;
        const curX = p1.x + (p2.x - p1.x) * progress;
        const curY = p1.y + (p2.y - p1.y) * progress;

        // Subtle highlight halo under the very last move drawn
        if (isLast) {
          ctx.save();
          ctx.strokeStyle = pal.glow;
          ctx.lineWidth = this.lineWidth * 2.05;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(curX, curY);
          ctx.stroke();
          ctx.restore();
        }

        // Main pencil stroke (subtle natural hand-drawn bow)
        ctx.save();
        ctx.strokeStyle = pal.stroke;
        ctx.lineWidth = this.lineWidth;
        ctx.lineCap = "round";
        const jitter = ((e * 17) % 3) - 1;
        const bowX = ed.isH ? 0 : jitter * 0.65;
        const bowY = ed.isH ? jitter * 0.65 : 0;
        const mx = (p1.x + curX) * 0.5 + bowX * progress;
        const my = (p1.y + curY) * 0.5 + bowY * progress;

        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.quadraticCurveTo(mx, my, curX, curY);
        ctx.stroke();

        // Crisp darker graphite core sheen
        ctx.strokeStyle = pal.dark;
        ctx.globalAlpha = 0.25;
        ctx.lineWidth = Math.max(1.2, this.lineWidth * 0.28);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(curX, curY);
        ctx.stroke();
        ctx.restore();
      }

      // 6. Pencil Dots (drawn on top so corners look crisp & tactile)
      const previewEd = activePreview !== -1 ? topo.edges[activePreview] : null;
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const p = this.dotPos(r, c);
          const isDragStart = this.dragStartDot && this.dragStartDot.r === r && this.dragStartDot.c === c;
          const isPreviewEndpoint =
            previewEd &&
            ((previewEd.r1 === r && previewEd.c1 === c) || (previewEd.r2 === r && previewEd.c2 === c));

          if (isDragStart || isPreviewEndpoint) {
            ctx.beginPath();
            ctx.arc(p.x, p.y, this.dotRadius * 1.65, 0, Math.PI * 2);
            ctx.fillStyle = PLAYER_COLORS[state.currentPlayer].glow;
            ctx.fill();
          }

          ctx.beginPath();
          ctx.arc(p.x, p.y, isDragStart ? this.dotRadius * 1.18 : this.dotRadius, 0, Math.PI * 2);
          ctx.fillStyle = INK_COLOR;
          ctx.fill();

          // Tiny highlight speck for tactile pencil-dot depth
          ctx.beginPath();
          ctx.arc(p.x - this.dotRadius * 0.28, p.y - this.dotRadius * 0.28, this.dotRadius * 0.24, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(255,255,255,0.28)";
          ctx.fill();
        }
      }

      // 7. Floating "+1" / "+2" score pop animations
      if (this.floaters.length > 0) {
        const alive = [];
        for (let i = 0; i < this.floaters.length; i++) {
          const f = this.floaters[i];
          const p = (now - f.start) / f.duration;
          if (p >= 1) continue;
          if (p < 0) {
            alive.push(f);
            needsMoreFrames = true;
            continue;
          }
          needsMoreFrames = true;
          const rise = easeOutCubic(p) * 34;
          const alpha = 1 - Math.pow(p, 2.2);
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.font = `800 ${Math.max(16, Math.round(this.step * 0.36))}px "Trebuchet MS", system-ui, sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.lineWidth = 4;
          ctx.strokeStyle = "#ffffff";
          ctx.strokeText(f.text, f.x, f.y - rise);
          ctx.fillStyle = f.color;
          ctx.fillText(f.text, f.x, f.y - rise);
          ctx.restore();
          alive.push(f);
        }
        this.floaters = alive;
      }

      ctx.restore();
      return needsMoreFrames;
    }

    _getBoxMark(owner) {
      if (this.markProvider) return this.markProvider(owner);
      return owner === 1 ? "1" : "2";
    }
  }

  /* --------------------------------------------------------------------------
     8. CONFETTI CELEBRATION ENGINE (Lightweight notebook-style confetti)
     -------------------------------------------------------------------------- */
  const ConfettiEngine = {
    canvas: null,
    ctx: null,
    particles: [],
    rafId: null,
    lastTime: 0,

    init(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.resize();
    },

    resize() {
      if (!this.canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(window.innerWidth * dpr);
      this.canvas.height = Math.round(window.innerHeight * dpr);
      this.canvas.style.width = window.innerWidth + "px";
      this.canvas.style.height = window.innerHeight + "px";
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    },

    burst(colorList) {
      if (REDUCED_MOTION || !this.canvas) return;
      this.resize();
      const colors = colorList || ["#2f80ed", "#e4572e", "#f4b400", "#229963", "#7c4dff"];
      const w = window.innerWidth;
      const count = Math.min(90, Math.max(55, Math.floor(w / 10)));
      this.particles = [];
      for (let i = 0; i < count; i++) {
        this.particles.push({
          x: w * (0.2 + Math.random() * 0.6),
          y: -15 - Math.random() * 80,
          vx: (Math.random() - 0.5) * 6.2,
          vy: 2.2 + Math.random() * 4.5,
          w: 6 + Math.random() * 6,
          h: 4 + Math.random() * 4,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 0.22,
          color: colors[i % colors.length],
          life: 1
        });
      }
      if (this.rafId === null) {
        this.lastTime = performance.now();
        this.rafId = window.requestAnimationFrame((t) => this._step(t));
      }
    },

    clear() {
      this.particles = [];
      this.lastTime = 0;
      if (this.rafId !== null) {
        window.cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      if (this.ctx) {
        this.ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      }
    },

    _step(now) {
      this.rafId = null;
      const cur = typeof now === "number" ? now : performance.now();
      const dt = this.lastTime > 0 ? Math.min(0.05, Math.max(0, (cur - this.lastTime) / 1000)) : 1 / 60;
      this.lastTime = cur;
      const stepScale = dt * 60;

      const ctx = this.ctx;
      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      const next = [];
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        p.x += p.vx * stepScale;
        p.y += p.vy * stepScale;
        p.vy += 0.09 * stepScale;
        p.vx *= Math.pow(0.992, stepScale);
        p.rot += p.vrot * stepScale;
        if (p.y > h - 60) p.life -= 0.04 * stepScale;
        if (p.y < h + 30 && p.life > 0) {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.globalAlpha = Math.max(0, p.life);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.w * 0.5, -p.h * 0.5, p.w, p.h);
          ctx.restore();
          next.push(p);
        }
      }
      this.particles = next;
      if (next.length > 0 && !document.hidden) {
        this.rafId = window.requestAnimationFrame((t) => this._step(t));
      }
    }
  };

  /* --------------------------------------------------------------------------
     9. ANIMATED MAIN MENU HERO (Live mini 3x3 notebook illustration)
     -------------------------------------------------------------------------- */
  const MenuHero = {
    canvas: null,
    ctx: null,
    timerId: null,
    running: false,
    stepIndex: 0,
    scriptedMoves: [
      { type: "h", r: 0, c: 0, p: 1 },
      { type: "v", r: 0, c: 0, p: 2 },
      { type: "h", r: 1, c: 0, p: 1 },
      { type: "v", r: 0, c: 1, p: 2, box: [0, 0] },
      { type: "h", r: 0, c: 1, p: 2 },
      { type: "h", r: 1, c: 1, p: 1 },
      { type: "v", r: 0, c: 2, p: 2, box: [0, 1] },
      { type: "v", r: 1, c: 1, p: 2 },
      { type: "h", r: 2, c: 0, p: 1 },
      { type: "v", r: 1, c: 0, p: 2, box: [1, 0] },
      { type: "h", r: 2, c: 1, p: 1 },
      { type: "v", r: 1, c: 2, p: 2, box: [1, 1] }
    ],

    init(canvas, wrapEl) {
      this.canvas = canvas;
      if (!canvas || !canvas.getContext) {
        if (wrapEl) wrapEl.classList.add("use-fallback");
        return;
      }
      if (REDUCED_MOTION) {
        if (wrapEl) wrapEl.classList.add("use-fallback");
        return;
      }
      this.ctx = canvas.getContext("2d");
      this.drawFrame(4);
    },

    start() {
      if (REDUCED_MOTION || !this.ctx || this.running) return;
      this.running = true;
      this._tick();
    },

    stop() {
      this.running = false;
      if (this.timerId !== null) {
        window.clearTimeout(this.timerId);
        this.timerId = null;
      }
    },

    _tick() {
      if (!this.running || document.hidden) return;
      this.drawFrame(this.stepIndex);
      const isEnd = this.stepIndex >= this.scriptedMoves.length;
      this.stepIndex = isEnd ? 0 : this.stepIndex + 1;
      this.timerId = window.setTimeout(() => this._tick(), isEnd ? 1500 : 520);
    },

    drawFrame(count) {
      const ctx = this.ctx;
      const w = 280;
      const h = 122;
      ctx.clearRect(0, 0, w, h);

      // Mini graph-paper background
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "#e4eef7";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 20; x < w; x += 20) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
      }
      for (let y = 20; y < h; y += 20) {
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
      }
      ctx.stroke();

      // Margin line
      ctx.strokeStyle = "#f2b7b2";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(28, 0);
      ctx.lineTo(28, h);
      ctx.stroke();

      // 3x3 dots centered
      const ox = 84;
      const oy = 21;
      const stepX = 56;
      const stepY = 40;

      // Guide dashes
      ctx.strokeStyle = "#d0dde8";
      ctx.lineWidth = 1.8;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 2; c++) {
          ctx.moveTo(ox + c * stepX, oy + r * stepY);
          ctx.lineTo(ox + (c + 1) * stepX, oy + r * stepY);
        }
      }
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 3; c++) {
          ctx.moveTo(ox + c * stepX, oy + r * stepY);
          ctx.lineTo(ox + c * stepX, oy + (r + 1) * stepY);
        }
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw scripted moves up to count
      for (let i = 0; i < count && i < this.scriptedMoves.length; i++) {
        const m = this.scriptedMoves[i];
        const pal = PLAYER_COLORS[m.p];
        if (m.box) {
          const [br, bc] = m.box;
          ctx.fillStyle = pal.fill;
          ctx.fillRect(ox + bc * stepX + 2, oy + br * stepY + 2, stepX - 4, stepY - 4);
          ctx.fillStyle = pal.dark;
          ctx.font = `800 14px "Trebuchet MS", system-ui, sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(m.p === 1 ? "P1" : "P2", ox + (bc + 0.5) * stepX, oy + (br + 0.5) * stepY + 1);
        }

        ctx.strokeStyle = pal.stroke;
        ctx.lineWidth = 4;
        ctx.lineCap = "round";
        ctx.beginPath();
        if (m.type === "h") {
          ctx.moveTo(ox + m.c * stepX, oy + m.r * stepY);
          ctx.lineTo(ox + (m.c + 1) * stepX, oy + m.r * stepY);
        } else {
          ctx.moveTo(ox + m.c * stepX, oy + m.r * stepY);
          ctx.lineTo(ox + m.c * stepX, oy + (m.r + 1) * stepY);
        }
        ctx.stroke();
      }

      // Dots on top
      ctx.fillStyle = INK_COLOR;
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          ctx.beginPath();
          ctx.arc(ox + c * stepX, oy + r * stepY, 4.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Cute pencil icon on right side
      ctx.save();
      ctx.translate(238, 62);
      ctx.rotate(-0.52);
      ctx.fillStyle = "#f4b400";
      ctx.strokeStyle = INK_COLOR;
      ctx.lineWidth = 2;
      ctx.fillRect(-5, -20, 10, 30);
      ctx.strokeRect(-5, -20, 10, 30);
      ctx.fillStyle = "#f28b82";
      ctx.fillRect(-5, -26, 10, 6);
      ctx.strokeRect(-5, -26, 10, 6);
      ctx.fillStyle = "#ffe6c7";
      ctx.beginPath();
      ctx.moveTo(-5, 10);
      ctx.lineTo(5, 10);
      ctx.lineTo(0, 21);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  };

  /* --------------------------------------------------------------------------
     10. HELPERS
     -------------------------------------------------------------------------- */
  function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  function easeOutBack(t) {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function formatTime(ms) {
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    return String(min).padStart(2, "0") + ":" + String(sec).padStart(2, "0");
  }

  function sanitizeName(value, fallback) {
    const clean = String(value || "").trim().replace(/\s+/g, " ");
    return clean ? clean.slice(0, 16) : fallback;
  }

  function getInitialMark(name, fallback) {
    const clean = String(name || "").trim();
    if (!clean) return fallback;
    return Array.from(clean)[0].toUpperCase();
  }

  /* --------------------------------------------------------------------------
     11. GAME CONTROLLER (App state, events, timers, HUD, modals)
     -------------------------------------------------------------------------- */
  const GameController = {
    dom: {},
    screen: "menu", // menu | playing | paused | gameover
    state: null,
    renderer: null,
    settings: null,
    aiTimer: null,
    aiBusy: false,
    gameOverTimer: null,
    announceTimer: null,
    _activeModal: null,
    _lastFocused: null,
    streakCount: 0,
    elapsedMs: 0,
    timerInterval: null,
    lastTick: 0,
    activePointerId: null,
    dragMoved: false,

    init() {
      StorageManager.init();
      this.settings = StorageManager.data.settings;
      SoundEngine.init(this.settings.sound);

      this._cacheDOM();
      this.renderer = new BoardRenderer(this.dom.gameCanvas, this.dom.boardFrame);
      this.renderer.markProvider = (owner) => {
        const names = this._getPlayerNames();
        const n1 = names[1];
        const n2 = names[2];
        const m1 = getInitialMark(n1, "1");
        const m2 = this.settings.mode === "ai" ? "AI" : getInitialMark(n2, "2");
        if (m1 === m2) return owner === 1 ? "1" : "2";
        return owner === 1 ? m1 : m2;
      };

      ConfettiEngine.init(this.dom.confettiCanvas);
      MenuHero.init(this.dom.menuHeroCanvas, this.dom.heroWrap);
      MenuHero.start();

      this._syncMenuFromSettings();
      this._bindEvents();
      this._updateSoundUI();
      this._updateMenuBestPill();
      this._refreshStatsUI();
    },

    _cacheDOM() {
      const id = (s) => document.getElementById(s);
      this.dom = {
        srAnnouncer: id("sr-announcer"),
        confettiCanvas: id("confetti-canvas"),

        // Screens
        menuScreen: id("menu-screen"),
        gameScreen: id("game-screen"),

        // Menu
        menuBestValue: id("menu-best-value"),
        menuHeroCanvas: id("menu-hero-canvas"),
        heroWrap: document.querySelector(".hero-wrap"),
        modeOptions: id("mode-options"),
        sizeOptions: id("size-options"),
        sizeDescription: id("size-description"),
        aiDifficultySection: id("ai-difficulty-section"),
        difficultyOptions: id("difficulty-options"),
        namesGrid: document.querySelector(".names-grid"),
        p2NameField: id("p2-name-field"),
        inputP1Name: id("input-p1-name"),
        inputP2Name: id("input-p2-name"),
        local2pOptions: id("local2p-options"),
        chkTabletopFlip: id("chk-tabletop-flip"),
        starterGroup: id("starter-group"),
        btnPlay: id("btn-play"),
        btnHowToPlay: id("btn-how-to-play"),
        btnBestScores: id("btn-best-scores"),
        btnMenuSound: id("btn-menu-sound"),

        // Gameplay HUD
        btnHome: id("btn-home"),
        btnSound: id("btn-sound"),
        btnPause: id("btn-pause"),
        btnRestart: id("btn-restart"),
        btnNewGame: id("btn-new-game"),
        hudModeLabel: id("hud-mode-label"),
        hudBoardLabel: id("hud-board-label"),
        hudBoxesDone: id("hud-boxes-done"),
        hudBoxesTotal: id("hud-boxes-total"),
        hudBoxesLeft: id("hud-boxes-left"),
        hudTimer: id("hud-timer"),
        boardHint: id("board-hint"),

        playersBar: id("players-bar"),
        cardP1: id("card-p1"),
        cardP2: id("card-p2"),
        nameP1: id("name-p1"),
        nameP2: id("name-p2"),
        statusP1: id("status-p1"),
        statusP2: id("status-p2"),
        scoreP1: id("score-p1"),
        scoreP2: id("score-p2"),
        turnDot: id("turn-dot"),
        turnText: id("turn-text"),
        thinkingDots: id("thinking-dots"),

        boardFrame: id("board-frame"),
        gameCanvas: id("game-canvas"),

        // Pause overlay
        pauseOverlay: id("pause-overlay"),
        pauseScore: id("pause-score"),
        pauseLeft: id("pause-left"),
        pauseTime: id("pause-time"),
        btnResume: id("btn-resume"),
        btnPauseRestart: id("btn-pause-restart"),
        btnPauseSound: id("btn-pause-sound"),
        btnPauseMenu: id("btn-pause-menu"),

        // Game Over overlay
        gameoverOverlay: id("gameover-overlay"),
        resultBadge: id("result-badge"),
        gameoverTitle: id("gameover-title"),
        gameoverSubtitle: id("gameover-subtitle"),
        recordBanner: id("record-banner"),
        finalBoxP1: id("final-box-p1"),
        finalBoxP2: id("final-box-p2"),
        finalNameP1: id("final-name-p1"),
        finalNameP2: id("final-name-p2"),
        finalScoreP1: id("final-score-p1"),
        finalScoreP2: id("final-score-p2"),
        finalMoves: id("final-moves"),
        finalBoxes: id("final-boxes"),
        finalDuration: id("final-duration"),
        btnRematch: id("btn-rematch"),
        btnOverNew: id("btn-over-new"),
        btnOverMenu: id("btn-over-menu"),

        // How to Play modal
        howtoOverlay: id("howto-overlay"),
        btnCloseHowto: id("btn-close-howto"),
        btnHowtoDone: id("btn-howto-done"),

        // Stats modal
        scoresOverlay: id("scores-overlay"),
        btnCloseScores: id("btn-close-scores"),
        btnScoresDone: id("btn-scores-done"),
        btnResetStats: id("btn-reset-stats"),
        statsPanelAi: id("stats-panel-ai"),
        statsPanelPvp: id("stats-panel-pvp"),
        statAiPlayed: id("stat-ai-played"),
        statAiWon: id("stat-ai-won"),
        statAiLost: id("stat-ai-lost"),
        statAiDraws: id("stat-ai-draws"),
        statAiStreak: id("stat-ai-streak"),
        statDiffEasy: id("stat-diff-easy"),
        statDiffMedium: id("stat-diff-medium"),
        statDiffHard: id("stat-diff-hard"),
        statPvpPlayed: id("stat-pvp-played"),
        statPvpWon: id("stat-pvp-won"),
        statPvpLost: id("stat-pvp-lost"),
        statPvpDraws: id("stat-pvp-draws"),
        statPvpStreak: id("stat-pvp-streak")
      };
    },

    _bindEvents() {
      // Menu selectors
      this._bindRadioGroup(this.dom.modeOptions, "data-mode", (val) => {
        this.settings.mode = val;
        StorageManager.save();
        SoundEngine.playClick();
        this._updateMenuVisibility();
        this._updateMenuBestPill();
      });

      this._bindRadioGroup(this.dom.sizeOptions, "data-size", (val) => {
        this.settings.boardSize = Number(val);
        StorageManager.save();
        SoundEngine.playClick();
        this._updateSizeDescription();
      });

      this._bindRadioGroup(this.dom.difficultyOptions, "data-difficulty", (val) => {
        this.settings.difficulty = val;
        StorageManager.save();
        SoundEngine.playClick();
      });

      this._bindRadioGroup(this.dom.starterGroup, "data-starter", (val) => {
        this.settings.starter = val;
        StorageManager.save();
        SoundEngine.playClick();
      });

      this._setupRovingGroup(this.dom.modeOptions, "[data-mode]", "aria-checked");
      this._setupRovingGroup(this.dom.sizeOptions, "[data-size]", "aria-checked");
      this._setupRovingGroup(this.dom.difficultyOptions, "[data-difficulty]", "aria-checked");
      this._setupRovingGroup(this.dom.starterGroup, "[data-starter]", "aria-checked");

      this.dom.inputP1Name.addEventListener("input", () => {
        this.settings.p1Name = this.dom.inputP1Name.value;
        StorageManager.save();
      });
      this.dom.inputP2Name.addEventListener("input", () => {
        this.settings.p2Name = this.dom.inputP2Name.value;
        StorageManager.save();
      });
      this.dom.chkTabletopFlip.addEventListener("change", () => {
        this.settings.tabletopFlip = this.dom.chkTabletopFlip.checked;
        StorageManager.save();
        SoundEngine.playClick();
      });

      // Menu buttons
      this.dom.btnPlay.addEventListener("click", () => {
        SoundEngine.playClick();
        this.startNewMatch();
      });
      this.dom.btnHowToPlay.addEventListener("click", () => {
        SoundEngine.playClick();
        this._openModal(this.dom.howtoOverlay);
      });
      this.dom.btnBestScores.addEventListener("click", () => {
        SoundEngine.playClick();
        this._refreshStatsUI();
        this._openModal(this.dom.scoresOverlay);
      });

      // Sound toggles
      [this.dom.btnMenuSound, this.dom.btnSound, this.dom.btnPauseSound].forEach((btn) => {
        btn.addEventListener("click", () => {
          this.toggleSound();
        });
      });

      // Gameplay HUD buttons
      this.dom.btnHome.addEventListener("click", () => {
        SoundEngine.playClick();
        this.goToMenu();
      });
      this.dom.btnNewGame.addEventListener("click", () => {
        SoundEngine.playClick();
        this.goToMenu();
      });
      this.dom.btnPause.addEventListener("click", () => {
        SoundEngine.playClick();
        this.togglePause();
      });
      this.dom.btnRestart.addEventListener("click", () => {
        SoundEngine.playClick();
        this.restartMatch();
      });

      // Pause overlay buttons
      this.dom.btnResume.addEventListener("click", () => {
        SoundEngine.playClick();
        this.resumeGame();
      });
      this.dom.btnPauseRestart.addEventListener("click", () => {
        SoundEngine.playClick();
        this.restartMatch();
      });
      this.dom.btnPauseMenu.addEventListener("click", () => {
        SoundEngine.playClick();
        this.goToMenu();
      });

      // Game Over buttons
      this.dom.btnRematch.addEventListener("click", () => {
        SoundEngine.playClick();
        this.startNewMatch(true);
      });
      this.dom.btnOverNew.addEventListener("click", () => {
        SoundEngine.playClick();
        this.goToMenu();
      });
      this.dom.btnOverMenu.addEventListener("click", () => {
        SoundEngine.playClick();
        this.goToMenu();
      });

      // Modals close buttons
      this.dom.btnCloseHowto.addEventListener("click", () => {
        SoundEngine.playClick();
        this._closeModal(this.dom.howtoOverlay);
      });
      this.dom.btnHowtoDone.addEventListener("click", () => {
        SoundEngine.playClick();
        this._closeModal(this.dom.howtoOverlay);
      });
      this.dom.btnCloseScores.addEventListener("click", () => {
        SoundEngine.playClick();
        this._closeModal(this.dom.scoresOverlay);
      });
      this.dom.btnScoresDone.addEventListener("click", () => {
        SoundEngine.playClick();
        this._closeModal(this.dom.scoresOverlay);
      });
      this.dom.btnResetStats.addEventListener("click", () => {
        if (!window.confirm("Reset all saved stats and win streaks?")) return;
        SoundEngine.playClick();
        StorageManager.resetStats();
        this._refreshStatsUI();
        this._updateMenuBestPill();
      });

      // Stats tabs
      const statsTabsContainer = document.querySelector(".stats-tabs");
      this._setupRovingGroup(statsTabsContainer, ".stats-tab", "aria-selected");
      document.querySelectorAll(".stats-tab").forEach((tab) => {
        tab.addEventListener("click", () => {
          SoundEngine.playClick();
          const which = tab.getAttribute("data-stats-tab");
          document.querySelectorAll(".stats-tab").forEach((t) => {
            const active = t === tab;
            t.classList.toggle("active", active);
            t.setAttribute("aria-selected", active ? "true" : "false");
          });
          this.dom.statsPanelAi.classList.toggle("hidden", which !== "ai");
          this.dom.statsPanelPvp.classList.toggle("hidden", which !== "pvp");
        });
      });

      // Backdrop click to close info modals
      [this.dom.howtoOverlay, this.dom.scoresOverlay].forEach((overlay) => {
        overlay.addEventListener("click", (e) => {
          if (e.target === overlay) this._closeModal(overlay);
        });
      });

      // Canvas pointer events (supports touch, mouse, stylus — tap OR dot-to-dot drag!)
      const canvas = this.dom.gameCanvas;
      canvas.addEventListener("pointerdown", (e) => this._onPointerDown(e));
      canvas.addEventListener("pointermove", (e) => this._onPointerMove(e));
      canvas.addEventListener("pointerup", (e) => this._onPointerUp(e));
      canvas.addEventListener("pointercancel", () => this._clearDrag());
      canvas.addEventListener("pointerleave", () => {
        if (!this.renderer.dragStartDot) {
          this.renderer.hoveredEdge = -1;
          this.renderer.requestDraw();
        }
      });

      // Keyboard controls (full accessibility & desktop convenience)
      window.addEventListener("keydown", (e) => this._onKeyDown(e));

      // Responsive resizing
      window.addEventListener("resize", () => {
        if (this.screen !== "menu") {
          this.renderer.resize();
        }
        ConfettiEngine.resize();
      });

      // Handle tab visibility changes cleanly
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
          this.renderer.pauseLoop();
          ConfettiEngine.clear();
          MenuHero.stop();
          this.lastTick = 0;
        } else {
          if (this.screen === "menu") {
            MenuHero.start();
          } else {
            this.renderer.resumeLoop();
            if (this.screen === "playing") {
              this.lastTick = performance.now();
            }
          }
        }
      });
    },

    _bindRadioGroup(container, attr, onChange) {
      container.querySelectorAll(`[${attr}]`).forEach((btn) => {
        btn.addEventListener("click", () => {
          const val = btn.getAttribute(attr);
          container.querySelectorAll(`[${attr}]`).forEach((b) => {
            b.setAttribute("aria-checked", b === btn ? "true" : "false");
          });
          onChange(val);
        });
      });
    },

    _syncMenuFromSettings() {
      const s = this.settings;
      this.dom.modeOptions.querySelectorAll("[data-mode]").forEach((b) => {
        b.setAttribute("aria-checked", b.getAttribute("data-mode") === s.mode ? "true" : "false");
      });
      this.dom.sizeOptions.querySelectorAll("[data-size]").forEach((b) => {
        b.setAttribute("aria-checked", Number(b.getAttribute("data-size")) === s.boardSize ? "true" : "false");
      });
      this.dom.difficultyOptions.querySelectorAll("[data-difficulty]").forEach((b) => {
        b.setAttribute("aria-checked", b.getAttribute("data-difficulty") === s.difficulty ? "true" : "false");
      });
      this.dom.starterGroup.querySelectorAll("[data-starter]").forEach((b) => {
        b.setAttribute("aria-checked", b.getAttribute("data-starter") === String(s.starter) ? "true" : "false");
      });
      this.dom.inputP1Name.value = s.p1Name === "Player 1" ? "" : s.p1Name;
      this.dom.inputP2Name.value = s.p2Name === "Player 2" ? "" : s.p2Name;
      this.dom.chkTabletopFlip.checked = Boolean(s.tabletopFlip);
      this._updateSizeDescription();
      this._updateMenuVisibility();
    },

    _updateSizeDescription() {
      const cfg = BOARD_CONFIGS[this.settings.boardSize] || BOARD_CONFIGS[4];
      this.dom.sizeDescription.textContent = cfg.desc;
    },

    _updateMenuVisibility() {
      const isAI = this.settings.mode === "ai";
      const isLocal2P = this.settings.mode === "local2p";
      this.dom.aiDifficultySection.classList.toggle("hidden", !isAI);
      this.dom.p2NameField.classList.toggle("hidden", isAI);
      this.dom.namesGrid.classList.toggle("single-player", isAI);
      this.dom.local2pOptions.classList.toggle("hidden", !isLocal2P);

      // Update starter label for AI mode
      const starterP2 = this.dom.starterGroup.querySelector('[data-starter="2"]');
      if (starterP2) starterP2.textContent = isAI ? "Computer" : "Player 2";
    },

    _updateMenuBestPill() {
      const isAI = this.settings.mode === "ai";
      const streak = isAI ? StorageManager.data.stats.ai.bestStreak : StorageManager.data.stats.pvp.bestStreak;
      this.dom.menuBestValue.textContent = String(streak);
    },

    _updateSoundUI() {
      const on = SoundEngine.enabled;
      const icon = on ? "🔊" : "🔇";
      const label = on ? "Sound ON" : "Sound OFF";
      [this.dom.btnMenuSound, this.dom.btnSound, this.dom.btnPauseSound].forEach((btn) => {
        if (!btn) return;
        btn.setAttribute("aria-pressed", on ? "true" : "false");
        const iEl = btn.querySelector(".sound-icon");
        const lEl = btn.querySelector(".sound-label");
        if (iEl) iEl.textContent = icon;
        if (lEl) lEl.textContent = label;
      });
    },

    toggleSound() {
      const next = !SoundEngine.enabled;
      SoundEngine.setEnabled(next);
      this.settings.sound = next;
      StorageManager.save();
      this._updateSoundUI();
      if (next) SoundEngine.playClick();
    },

    _getPlayerNames() {
      const p1 = sanitizeName(this.settings.p1Name, "Player 1");
      const p2 =
        this.settings.mode === "ai"
          ? `Computer`
          : sanitizeName(this.settings.p2Name, "Player 2");
      return { 1: p1, 2: p2 };
    },

    _determineStartingPlayer() {
      if (this.settings.starter === "2") return 2;
      if (this.settings.starter === "alt") {
        const who = StorageManager.data.altStarterNext;
        StorageManager.data.altStarterNext = who === 1 ? 2 : 1;
        StorageManager.save();
        return who;
      }
      return 1;
    },

    startNewMatch() {
      this._clearDrag();
      this._clearAITimer();
      this._clearGameOverTimer();
      this._clearAnnounceTimer();
      ConfettiEngine.clear();
      MenuHero.stop();
      this._closeAllOverlays();

      const starter = this._determineStartingPlayer();
      this.state = new BoardState(this.settings.boardSize, starter);
      this.streakCount = 0;
      this.elapsedMs = 0;
      this.screen = "playing";

      document.body.classList.add("in-game");
      this.dom.menuScreen.classList.add("hidden");
      this.dom.gameScreen.classList.remove("hidden");

      const flip = this.settings.mode === "local2p" && this.settings.tabletopFlip;
      this.dom.playersBar.classList.toggle("tabletop-flip", flip);

      const names = this._getPlayerNames();
      this.dom.nameP1.textContent = names[1];
      this.dom.nameP2.textContent = names[2];

      const modeLabel =
        this.settings.mode === "ai"
          ? `vs Computer · ${DIFFICULTY_LABELS[this.settings.difficulty]}`
          : this.settings.mode === "local2p"
          ? "Two Players · Face-to-Face"
          : "Player vs Player";
      const totalBoxes = this.state.topo.totalBoxes;
      this.dom.hudModeLabel.textContent = modeLabel;
      this.dom.hudBoardLabel.textContent = `${this.state.n}×${this.state.n} dots · ${totalBoxes} boxes`;

      this.renderer.resize();
      this.renderer.setState(this.state);
      this.renderer.resumeLoop();

      this._updateHUD();
      this._startTimer();
      this._announce(`New game started. ${names[this.state.currentPlayer]} goes first.`);

      this._maybeScheduleAI();
    },

    restartMatch() {
      this.startNewMatch(false);
    },

    goToMenu() {
      this._clearDrag();
      this._clearAITimer();
      this._clearGameOverTimer();
      this._clearAnnounceTimer();
      this._stopTimer();
      ConfettiEngine.clear();
      this._closeAllOverlays();

      this.screen = "menu";
      document.body.classList.remove("in-game");
      this.dom.gameScreen.classList.add("hidden");
      this.dom.menuScreen.classList.remove("hidden");
      this._updateMenuBestPill();
      MenuHero.start();
    },

    togglePause() {
      if (this.screen === "playing") this.pauseGame();
      else if (this.screen === "paused") this.resumeGame();
    },

    pauseGame() {
      if (this.screen !== "playing") return;
      this.screen = "paused";
      this._clearDrag();
      this._clearAITimer();
      this._stopTimer();
      this.dom.pauseScore.textContent = `${this.state.scores[1]} – ${this.state.scores[2]}`;
      this.dom.pauseLeft.textContent = String(this.state.topo.totalBoxes - this.state.boxesClaimed);
      this.dom.pauseTime.textContent = formatTime(this.elapsedMs);
      this._openModal(this.dom.pauseOverlay);
    },

    resumeGame() {
      if (this.screen !== "paused") return;
      this.screen = "playing";
      this._closeModal(this.dom.pauseOverlay);
      this._startTimer();
      this._updateHUD();
      this._maybeScheduleAI();
    },

    _startTimer() {
      this._stopTimer();
      this.lastTick = performance.now();
      this.dom.hudTimer.textContent = formatTime(this.elapsedMs);
      this.timerInterval = window.setInterval(() => {
        if (this.screen !== "playing" || document.hidden) return;
        const now = performance.now();
        if (this.lastTick > 0) this.elapsedMs += now - this.lastTick;
        this.lastTick = now;
        this.dom.hudTimer.textContent = formatTime(this.elapsedMs);
      }, 250);
    },

    _stopTimer() {
      if (this.timerInterval !== null) {
        window.clearInterval(this.timerInterval);
        this.timerInterval = null;
      }
      this.lastTick = 0;
    },

    _clearAITimer() {
      if (this.aiTimer !== null) {
        window.clearTimeout(this.aiTimer);
        this.aiTimer = null;
      }
      this.aiBusy = false;
      if (this.dom.gameCanvas) {
        this.dom.gameCanvas.classList.remove("ai-thinking");
      }
      if (this.dom.thinkingDots) {
        this.dom.thinkingDots.classList.add("hidden");
      }
    },

    _isAITurn() {
      return (
        this.screen === "playing" &&
        this.settings.mode === "ai" &&
        this.state &&
        !this.state.isGameOver() &&
        this.state.currentPlayer === 2
      );
    },

    _maybeScheduleAI() {
      if (!this._isAITurn()) return;
      if (this.aiBusy) return;

      this.aiBusy = true;
      this.dom.gameCanvas.classList.add("ai-thinking");
      this.dom.thinkingDots.classList.remove("hidden");
      this.dom.turnText.textContent = "Computer thinking";
      this.dom.statusP2.textContent = "Thinking…";
      this.dom.statusP1.textContent = "Waiting";

      const diff = this.settings.difficulty;
      const delay = AI_THINK_DELAY[diff] || 400;

      this.aiTimer = window.setTimeout(() => {
        this.aiTimer = null;
        if (this.screen !== "playing" || !this._isAITurn()) {
          this.aiBusy = false;
          return;
        }
        const move = DotsAI.chooseMove(this.state, diff);
        this.aiBusy = false;
        this.dom.gameCanvas.classList.remove("ai-thinking");
        this.dom.thinkingDots.classList.add("hidden");
        if (move !== -1) {
          this._commitMove(move, true);
        }
      }, delay);
    },

    _commitMove(edgeId, isAI = false) {
      if (this.screen !== "playing" || !this.state) return false;
      if (!this.state.isLegal(edgeId)) return false;

      const res = this.state.applyMove(edgeId);
      if (!res.valid) return false;

      const names = this._getPlayerNames();
      const gained = res.completedBoxes.length;

      // Audio feedback
      SoundEngine.playLine(isAI);
      if (gained > 0) {
        SoundEngine.playBox(gained, this.streakCount);
        this.streakCount += gained;
        this._bumpScore(res.player);
        this._announce(
          `${names[res.player]} completed ${gained === 1 ? "a box" : gained + " boxes"} and gets another turn!`
        );
      } else {
        this.streakCount = 0;
        if (!res.gameOver) SoundEngine.playTurn();
      }

      this.renderer.animateMove(edgeId, res.completedBoxes, res.player);
      this._updateHUD();

      if (res.gameOver) {
        this._handleGameOver();
      } else if (this._isAITurn()) {
        this._maybeScheduleAI();
      }
      return true;
    },

    _bumpScore(player) {
      const el = player === 1 ? this.dom.scoreP1 : this.dom.scoreP2;
      el.classList.remove("bump");
      // Force reflow to restart animation smoothly
      void el.offsetWidth;
      el.classList.add("bump");
    },

    _updateHUD() {
      if (!this.state) return;
      const names = this._getPlayerNames();
      const cur = this.state.currentPlayer;
      const total = this.state.topo.totalBoxes;
      const done = this.state.boxesClaimed;

      this.dom.scoreP1.textContent = String(this.state.scores[1]);
      this.dom.scoreP2.textContent = String(this.state.scores[2]);
      this.dom.hudBoxesDone.textContent = String(done);
      this.dom.hudBoxesTotal.textContent = String(total);
      this.dom.hudBoxesLeft.textContent = String(total - done);

      this.dom.cardP1.classList.toggle("active", cur === 1 && !this.state.isGameOver());
      this.dom.cardP2.classList.toggle("active", cur === 2 && !this.state.isGameOver());

      this.dom.turnDot.classList.toggle("p2", cur === 2);

      if (this.state.isGameOver()) {
        this.dom.statusP1.textContent = "Finished";
        this.dom.statusP2.textContent = "Finished";
        this.dom.turnText.textContent = "Game Over";
      } else if (cur === 1) {
        this.dom.statusP1.textContent = this.settings.mode === "ai" ? "Your turn" : "Drawing";
        this.dom.statusP2.textContent = "Waiting";
        this.dom.turnText.textContent = `${names[1]}'s Turn`;
      } else {
        this.dom.statusP1.textContent = "Waiting";
        this.dom.statusP2.textContent = this.aiBusy ? "Thinking…" : "Drawing";
        this.dom.turnText.textContent = this.aiBusy ? "Computer thinking" : `${names[2]}'s Turn`;
      }
    },

    _handleGameOver() {
      this._clearAITimer();
      this._stopTimer();
      this.screen = "gameover";

      const winner = this.state.getWinner();
      const names = this._getPlayerNames();
      const newRecord = StorageManager.recordResult(this.settings.mode, this.settings.difficulty, winner);
      this._updateMenuBestPill();

      let badge = "🏆";
      let title = "";
      let subtitle = "";

      if (winner === 0) {
        badge = "🤝";
        title = "It's a Draw!";
        subtitle = "Evenly matched — what a sharp graph-paper duel!";
        SoundEngine.playDraw();
      } else if (this.settings.mode === "ai") {
        if (winner === 1) {
          badge = "🏆";
          title = `${names[1]} Wins!`;
          subtitle = `You outsmarted the ${DIFFICULTY_LABELS[this.settings.difficulty]} AI!`;
          SoundEngine.playWin();
          ConfettiEngine.burst(["#2f80ed", "#5da0ff", "#f4b400", "#229963"]);
        } else {
          badge = "🤖";
          title = "Computer Wins!";
          subtitle = "Great match — try a rematch and trap the chains!";
          SoundEngine.playLose();
        }
      } else {
        badge = "🏆";
        title = `${names[winner]} Wins!`;
        subtitle = "Brilliant boxes and smart planning on the notebook grid!";
        SoundEngine.playWin();
        ConfettiEngine.burst(
          winner === 1
            ? ["#2f80ed", "#5da0ff", "#f4b400", "#229963"]
            : ["#e4572e", "#ff855c", "#f4b400", "#229963"]
        );
      }

      this.dom.resultBadge.textContent = badge;
      this.dom.gameoverTitle.textContent = title;
      this.dom.gameoverSubtitle.textContent = subtitle;
      this.dom.recordBanner.classList.toggle("hidden", !newRecord || winner !== 1);

      this.dom.finalNameP1.textContent = names[1];
      this.dom.finalNameP2.textContent = names[2];
      this.dom.finalScoreP1.textContent = String(this.state.scores[1]);
      this.dom.finalScoreP2.textContent = String(this.state.scores[2]);
      this.dom.finalBoxP1.classList.toggle("winner", winner === 1);
      this.dom.finalBoxP2.classList.toggle("winner", winner === 2);

      this.dom.finalMoves.textContent = String(this.state.movesPlayed);
      this.dom.finalBoxes.textContent = `${this.state.boxesClaimed} / ${this.state.topo.totalBoxes}`;
      this.dom.finalDuration.textContent = formatTime(this.elapsedMs);

      this._announce(`${title} Final score ${this.state.scores[1]} to ${this.state.scores[2]}.`);

      // Small delay so the player sees the final completed box animation cleanly
      this._clearGameOverTimer();
      this.gameOverTimer = window.setTimeout(() => {
        this.gameOverTimer = null;
        if (this.screen === "gameover") {
          this._openModal(this.dom.gameoverOverlay);
        }
      }, REDUCED_MOTION ? 40 : 480);
    },

    /* ---------------- Pointer Interaction (Tap OR Drag) ---------------- */
    _onPointerDown(e) {
      if (this.screen !== "playing" || this._isAITurn() || this.aiBusy) return;
      SoundEngine.unlock();
      if (this.activePointerId !== null) return;

      e.preventDefault();
      this.activePointerId = e.pointerId;
      this.dragMoved = false;
      this.renderer.keyboardActive = false;

      const pos = this.renderer.clientToCanvas(e.clientX, e.clientY);
      try {
        this.dom.gameCanvas.setPointerCapture(e.pointerId);
      } catch (_err) {
        // Safe fallback
      }

      const dot = this.renderer.hitTestDot(pos.x, pos.y);
      if (dot) {
        this.renderer.dragStartDot = dot;
        this.renderer.dragCurrentPos = pos;
        this.renderer.dragTargetEdge = -1;
        this.renderer.requestDraw();
      } else {
        this.renderer.hoveredEdge = this.renderer.hitTestEdge(pos.x, pos.y);
        this.renderer.requestDraw();
      }
    },

    _onPointerMove(e) {
      if (this.screen !== "playing" || this._isAITurn() || this.aiBusy) return;
      const pos = this.renderer.clientToCanvas(e.clientX, e.clientY);

      if (this.renderer.dragStartDot && this.activePointerId === e.pointerId) {
        e.preventDefault();
        this.dragMoved = true;
        this.renderer.dragCurrentPos = pos;

        const targetDot = this.renderer.hitTestDot(pos.x, pos.y);
        if (targetDot) {
          const edge = this.renderer.findEdgeBetweenDots(this.renderer.dragStartDot, targetDot);
          this.renderer.dragTargetEdge = this.state.isLegal(edge) ? edge : -1;
        } else {
          // Also allow snapping toward nearest direction while dragging past midpoint
          const sp = this.renderer.dotPos(this.renderer.dragStartDot.r, this.renderer.dragStartDot.c);
          const dx = pos.x - sp.x;
          const dy = pos.y - sp.y;
          const dist = Math.hypot(dx, dy);
          if (dist > this.renderer.step * 0.28) {
            let dr = 0;
            let dc = 0;
            if (Math.abs(dx) >= Math.abs(dy)) dc = dx > 0 ? 1 : -1;
            else dr = dy > 0 ? 1 : -1;
            const neighbor = { r: this.renderer.dragStartDot.r + dr, c: this.renderer.dragStartDot.c + dc };
            if (neighbor.r >= 0 && neighbor.r < this.state.n && neighbor.c >= 0 && neighbor.c < this.state.n) {
              const edge = this.renderer.findEdgeBetweenDots(this.renderer.dragStartDot, neighbor);
              this.renderer.dragTargetEdge = this.state.isLegal(edge) ? edge : -1;
            } else {
              this.renderer.dragTargetEdge = -1;
            }
          } else {
            this.renderer.dragTargetEdge = -1;
          }
        }
        this.renderer.requestDraw();
        return;
      }

      if (e.pointerType === "mouse") {
        const edge = this.renderer.hitTestEdge(pos.x, pos.y);
        if (edge !== this.renderer.hoveredEdge) {
          this.renderer.hoveredEdge = edge;
          this.renderer.requestDraw();
        }
      }
    },

    _onPointerUp(e) {
      if (this.activePointerId !== e.pointerId) return;
      const pos = this.renderer.clientToCanvas(e.clientX, e.clientY);

      let chosen = -1;
      if (this.renderer.dragStartDot) {
        if (this.renderer.dragTargetEdge !== -1) {
          chosen = this.renderer.dragTargetEdge;
        } else if (!this.dragMoved) {
          // If user simply tapped near a dot & line gap, allow nearest edge fallback
          chosen = this.renderer.hitTestEdge(pos.x, pos.y);
        }
      } else {
        chosen = this.renderer.hitTestEdge(pos.x, pos.y);
      }

      this._clearDrag();
      if (chosen !== -1 && !this._isAITurn() && !this.aiBusy) {
        this._commitMove(chosen, false);
      }
    },

    _clearDrag() {
      this.activePointerId = null;
      this.dragMoved = false;
      this.renderer.dragStartDot = null;
      this.renderer.dragCurrentPos = null;
      this.renderer.dragTargetEdge = -1;
      this.renderer.requestDraw();
    },

    /* ---------------- Keyboard Accessibility ---------------- */
    _onKeyDown(e) {
      const key = e.key;

      // Global shortcuts when in modal/overlays
      if (key === "Escape") {
        if (e.defaultPrevented) return;
        if (!this.dom.howtoOverlay.classList.contains("hidden")) {
          this._closeModal(this.dom.howtoOverlay);
          return;
        }
        if (!this.dom.scoresOverlay.classList.contains("hidden")) {
          this._closeModal(this.dom.scoresOverlay);
          return;
        }
        if (this.screen === "playing" || this.screen === "paused") {
          this.togglePause();
        }
        return;
      }

      // Don't hijack typing inside name inputs
      if (document.activeElement && document.activeElement.tagName === "INPUT") {
        return;
      }

      if (key === "m" || key === "M") {
        if (e.repeat) return;
        this.toggleSound();
        return;
      }

      if (this.screen === "playing" || this.screen === "paused") {
        if (key === "p" || key === "P") {
          if (e.repeat) return;
          this.togglePause();
          return;
        }
        if (key === "r" || key === "R") {
          if (e.repeat) return;
          this.restartMatch();
          return;
        }
      }

      if (this.screen !== "playing" || this._isAITurn() || this.aiBusy) return;

      // Navigate edges with arrow keys or WASD
      if (
        key === "ArrowRight" || key === "d" || key === "D" ||
        key === "ArrowLeft" || key === "a" || key === "A" ||
        key === "ArrowDown" || key === "s" || key === "S" ||
        key === "ArrowUp" || key === "w" || key === "W"
      ) {
        e.preventDefault();
        if (document.activeElement !== this.dom.gameCanvas && typeof this.dom.gameCanvas.focus === "function") {
          this.dom.gameCanvas.focus({ preventScroll: true });
        }
        this.renderer.keyboardActive = true;
        this.renderer.hoveredEdge = -1;
        this._moveKeyboardFocus(key);
        this.renderer.requestDraw();
        return;
      }

      if ((key === "Enter" || key === " ") && document.activeElement === this.dom.gameCanvas) {
        e.preventDefault();
        this.renderer.keyboardActive = true;
        if (this.state.isLegal(this.renderer.focusedEdge)) {
          this._commitMove(this.renderer.focusedEdge, false);
        }
      }
    },

    _moveKeyboardFocus(key) {
      const legal = this.state.getLegalMoves();
      if (legal.length === 0) return;

      const cur = this.renderer.focusedEdge;
      const topo = this.state.topo;
      const curEd = topo.edges[cur] || topo.edges[legal[0]];
      const curX = (curEd.c1 + curEd.c2) * 0.5;
      const curY = (curEd.r1 + curEd.r2) * 0.5;

      const dx = key === "ArrowRight" || key === "d" || key === "D" ? 1 : key === "ArrowLeft" || key === "a" || key === "A" ? -1 : 0;
      const dy = key === "ArrowDown" || key === "s" || key === "S" ? 1 : key === "ArrowUp" || key === "w" || key === "W" ? -1 : 0;

      let bestEdge = -1;
      let bestCost = Infinity;
      for (let i = 0; i < legal.length; i++) {
        const e = legal[i];
        if (e === cur) continue;
        const ed = topo.edges[e];
        const ex = (ed.c1 + ed.c2) * 0.5;
        const ey = (ed.r1 + ed.r2) * 0.5;
        const vx = ex - curX;
        const vy = ey - curY;
        const forward = vx * dx + vy * dy;
        if (forward <= 0.05) continue;
        const lateral = Math.abs(vx * dy - vy * dx);
        const cost = forward + lateral * 2.1;
        if (cost < bestCost) {
          bestCost = cost;
          bestEdge = e;
        }
      }

      if (bestEdge !== -1) {
        this.renderer.focusedEdge = bestEdge;
      } else {
        // Wrap around deterministically
        const idx = legal.indexOf(cur);
        this.renderer.focusedEdge = legal[(idx + 1) % legal.length];
      }
    },

    /* ---------------- Modals & Stats ---------------- */
    _setupRovingGroup(container, itemSelector, activeAttr = "aria-checked") {
      if (!container) return;
      const a11y = window.GPG && window.GPG.a11y;
      if (a11y && typeof a11y.setupRovingGroup === "function") {
        a11y.setupRovingGroup(container, itemSelector, { activeAttr });
        return;
      }
      const syncTabIndexes = () => {
        const items = Array.prototype.slice.call(container.querySelectorAll(itemSelector));
        if (!items.length) return;
        let activeIdx = items.findIndex((el) => el.getAttribute(activeAttr) === "true");
        if (activeIdx < 0) activeIdx = 0;
        items.forEach((el, idx) => {
          el.setAttribute("tabindex", idx === activeIdx ? "0" : "-1");
        });
      };
      container.addEventListener("keydown", (e) => {
        if (!["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
        const items = Array.prototype.slice
          .call(container.querySelectorAll(itemSelector))
          .filter((el) => !el.disabled);
        const curIdx = items.indexOf(document.activeElement);
        if (curIdx === -1 || !items.length) return;
        e.preventDefault();
        let nextIdx = curIdx;
        if (e.key === "ArrowRight" || e.key === "ArrowDown") nextIdx = (curIdx + 1) % items.length;
        else if (e.key === "ArrowLeft" || e.key === "ArrowUp") nextIdx = (curIdx - 1 + items.length) % items.length;
        else if (e.key === "Home") nextIdx = 0;
        else if (e.key === "End") nextIdx = items.length - 1;
        items.forEach((el, idx) => el.setAttribute("tabindex", idx === nextIdx ? "0" : "-1"));
        const target = items[nextIdx];
        target.focus();
        target.click();
      });
      container.addEventListener("click", () => {
        window.requestAnimationFrame(syncTabIndexes);
      });
      syncTabIndexes();
    },

    _openModal(el) {
      el.classList.remove("hidden");
      this._activeModal = el;
      const a11y = window.GPG && window.GPG.a11y;
      if (a11y && typeof a11y.trapFocus === "function") {
        let onEscape;
        if (el === this.dom.howtoOverlay || el === this.dom.scoresOverlay) {
          onEscape = () => this._closeModal(el);
        } else if (el === this.dom.pauseOverlay) {
          onEscape = () => this.resumeGame();
        }
        a11y.trapFocus(el, onEscape ? { onEscape } : undefined);
      } else {
        this._lastFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        const first = el.querySelector('button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])');
        if (first && typeof first.focus === "function") {
          first.focus({ preventScroll: true });
        }
      }
    },

    _closeModal(el) {
      el.classList.add("hidden");
      if (this._activeModal === el) {
        const a11y = window.GPG && window.GPG.a11y;
        if (a11y && typeof a11y.releaseFocus === "function") {
          a11y.releaseFocus();
        } else if (this._lastFocused && this._lastFocused.isConnected && typeof this._lastFocused.focus === "function") {
          this._lastFocused.focus({ preventScroll: true });
        }
        this._lastFocused = null;
        this._activeModal = null;
      }
    },

    _closeAllOverlays() {
      this.dom.pauseOverlay.classList.add("hidden");
      this.dom.gameoverOverlay.classList.add("hidden");
      this.dom.howtoOverlay.classList.add("hidden");
      this.dom.scoresOverlay.classList.add("hidden");
      if (this._activeModal) {
        const a11y = window.GPG && window.GPG.a11y;
        if (a11y && typeof a11y.releaseFocus === "function") {
          a11y.releaseFocus();
        }
        this._lastFocused = null;
        this._activeModal = null;
      }
    },

    _clearGameOverTimer() {
      if (this.gameOverTimer !== null) {
        window.clearTimeout(this.gameOverTimer);
        this.gameOverTimer = null;
      }
    },

    _clearAnnounceTimer() {
      if (this.announceTimer !== null) {
        window.clearTimeout(this.announceTimer);
        this.announceTimer = null;
      }
    },

    _refreshStatsUI() {
      const ai = StorageManager.data.stats.ai;
      const pvp = StorageManager.data.stats.pvp;
      this.dom.statAiPlayed.textContent = String(ai.played);
      this.dom.statAiWon.textContent = String(ai.won);
      this.dom.statAiLost.textContent = String(ai.lost);
      this.dom.statAiDraws.textContent = String(ai.draws);
      this.dom.statAiStreak.textContent = String(ai.bestStreak);
      this.dom.statDiffEasy.textContent = `${ai.byDifficulty.easy.w}W · ${ai.byDifficulty.easy.l}L · ${ai.byDifficulty.easy.d}D`;
      this.dom.statDiffMedium.textContent = `${ai.byDifficulty.medium.w}W · ${ai.byDifficulty.medium.l}L · ${ai.byDifficulty.medium.d}D`;
      this.dom.statDiffHard.textContent = `${ai.byDifficulty.hard.w}W · ${ai.byDifficulty.hard.l}L · ${ai.byDifficulty.hard.d}D`;

      this.dom.statPvpPlayed.textContent = String(pvp.played);
      this.dom.statPvpWon.textContent = String(pvp.won);
      this.dom.statPvpLost.textContent = String(pvp.lost);
      this.dom.statPvpDraws.textContent = String(pvp.draws);
      this.dom.statPvpStreak.textContent = String(pvp.bestStreak);
    },

    _announce(message) {
      if (!this.dom.srAnnouncer) return;
      this._clearAnnounceTimer();
      this.dom.srAnnouncer.textContent = "";
      this.announceTimer = window.setTimeout(() => {
        this.announceTimer = null;
        this.dom.srAnnouncer.textContent = message;
      }, 20);
    }
  };

  /* Boot cleanly once DOM is ready */
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => GameController.init());
  } else {
    GameController.init();
  }
})();
