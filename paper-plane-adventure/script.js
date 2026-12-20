/* ============================================================================
   Graph Paper Paper Plane Adventure
   Zero-dependency ES6+ HTML5 Canvas Arcade Game
   Part of the GraphPaper Games collection
   ============================================================================ */

(() => {
  'use strict';

  /* ==========================================================================
     1. CONFIGURATION & CONSTANTS
     ========================================================================== */
  const STORAGE_KEY = 'gp_paper_plane_adventure_v1';

  const MODES = {
    classic: {
      id: 'classic',
      label: 'Classic',
      desc: 'Endless flight'
    },
    challenge: {
      id: 'challenge',
      label: 'Challenge',
      desc: 'Target goals'
    },
    relax: {
      id: 'relax',
      label: 'Relax',
      desc: 'No game over'
    }
  };

  const DIFFICULTIES = {
    beginner: {
      id: 'beginner',
      label: 'Beginner',
      baseSpeed: 185,
      maxSpeed: 310,
      speedRamp: 2.2,        // px/s per second of flight
      spawnInterval: 2.05,   // seconds between obstacles
      minSpawnInterval: 1.28,
      gapRatio: 0.44,
      minGap: 148,
      gravity: 590,
      liftAccel: 1380,
      diveAccel: 620,
      maxUpSpeed: 295,
      maxDownSpeed: 340,
      movingChance: 0.14,
      bookChance: 0.10,
      ballChance: 0.18,
      stageDistScale: 0.8,
      stageStarScale: 0.8
    },
    normal: {
      id: 'normal',
      label: 'Normal',
      baseSpeed: 230,
      maxSpeed: 390,
      speedRamp: 3.1,
      spawnInterval: 1.72,
      minSpawnInterval: 1.02,
      gapRatio: 0.37,
      minGap: 128,
      gravity: 690,
      liftAccel: 1580,
      diveAccel: 720,
      maxUpSpeed: 335,
      maxDownSpeed: 385,
      movingChance: 0.24,
      bookChance: 0.16,
      ballChance: 0.22,
      stageDistScale: 1.0,
      stageStarScale: 1.0
    },
    hard: {
      id: 'hard',
      label: 'Hard',
      baseSpeed: 280,
      maxSpeed: 465,
      speedRamp: 4.0,
      spawnInterval: 1.44,
      minSpawnInterval: 0.84,
      gapRatio: 0.32,
      minGap: 116,
      gravity: 790,
      liftAccel: 1780,
      diveAccel: 840,
      maxUpSpeed: 375,
      maxDownSpeed: 430,
      movingChance: 0.34,
      bookChance: 0.22,
      ballChance: 0.26,
      stageDistScale: 1.25,
      stageStarScale: 1.2
    },
    extreme: {
      id: 'extreme',
      label: 'Extreme',
      baseSpeed: 328,
      maxSpeed: 540,
      speedRamp: 5.0,
      spawnInterval: 1.24,
      minSpawnInterval: 0.72,
      gapRatio: 0.285,
      minGap: 108,
      gravity: 880,
      liftAccel: 1960,
      diveAccel: 940,
      maxUpSpeed: 410,
      maxDownSpeed: 470,
      movingChance: 0.44,
      bookChance: 0.26,
      ballChance: 0.30,
      stageDistScale: 1.5,
      stageStarScale: 1.35
    }
  };

  const SCORE_VALUES = {
    silverStar: 10,
    goldStar: 25,
    bonusToken: 50,
    streakBonus: 25,
    distUnit: 10, // 1 point per 10 distance units
    challengeStageBonus: 250
  };

  const POWERUP_CONFIG = {
    shield: { id: 'shield', label: 'Shield', icon: '🛡', duration: 0, color: '#2f80ed', oneHit: true },
    slow:   { id: 'slow',   label: 'Slow-Mo', icon: '⏱', duration: 6.5, color: '#26a69a', oneHit: false },
    magnet: { id: 'magnet', label: 'Magnet', icon: '🧲', duration: 7.5, color: '#e4572e', oneHit: false },
    double: { id: 'double', label: '2× Score', icon: '2×', duration: 8.5, color: '#f4b400', oneHit: false }
  };

  const TIMED_POWERUP_KEYS = ['slow', 'magnet', 'double'];
  const ALL_POWERUP_KEYS = ['shield', 'slow', 'magnet', 'double'];

  const PLANE_W = 54;
  const PLANE_H = 24;
  const PIXELS_PER_METER = 26;
  const STREAK_WINDOW = 3.2;

  let reducedMotion = false;
  if (window.GPG && window.GPG.a11y && typeof window.GPG.a11y.prefersReducedMotion === 'function') {
    reducedMotion = window.GPG.a11y.prefersReducedMotion();
    window.GPG.a11y.onReducedMotionChange((val) => {
      reducedMotion = Boolean(val);
    });
  } else if (window.matchMedia) {
    try {
      const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
      reducedMotion = motionQuery.matches;
      const onMotionChange = (e) => { reducedMotion = Boolean(e.matches); };
      if (motionQuery.addEventListener) motionQuery.addEventListener('change', onMotionChange);
      else if (motionQuery.addListener) motionQuery.addListener(onMotionChange);
    } catch {
      reducedMotion = false;
    }
  }

  /* ==========================================================================
     2. UTILITY HELPERS
     ========================================================================== */
  const clamp = (val, min, max) => (val < min ? min : val > max ? max : val);
  const rand = (min, max) => min + Math.random() * (max - min);
  const randInt = (min, max) => Math.floor(rand(min, max + 1));
  const lerp = (a, b, t) => a + (b - a) * t;

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function circleIntersectsRect(cx, cy, cr, rx, ry, rw, rh) {
    const closestX = clamp(cx, rx, rx + rw);
    const closestY = clamp(cy, ry, ry + rh);
    const dx = cx - closestX;
    const dy = cy - closestY;
    return (dx * dx + dy * dy) <= cr * cr;
  }

  /* ==========================================================================
     3. SAFE LOCAL STORAGE MANAGER
     ========================================================================== */
  const Storage = {
    data: null,

    defaultState() {
      return {
        bestScores: {},
        selectedMode: 'classic',
        selectedDifficulty: 'normal',
        soundOn: true,
        showTouchControls: false,
        stats: {
          totalFlights: 0,
          totalDistance: 0,
          totalStars: 0,
          challengesCleared: 0
        }
      };
    },

    load() {
      const base = this.defaultState();
      const safeCount = (val) => {
        const n = Number(val);
        return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
      };
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            if (parsed.bestScores && typeof parsed.bestScores === 'object' && !Array.isArray(parsed.bestScores)) {
              const cleanScores = {};
              for (const key of Object.keys(parsed.bestScores)) {
                cleanScores[key] = safeCount(parsed.bestScores[key]);
              }
              base.bestScores = cleanScores;
            } else if (parsed.bestScores !== undefined) {
              console.warn('[Paper Plane Adventure] Invalid bestScores format in storage; using empty scores.');
            }
            if (MODES[parsed.selectedMode]) base.selectedMode = parsed.selectedMode;
            if (DIFFICULTIES[parsed.selectedDifficulty]) base.selectedDifficulty = parsed.selectedDifficulty;
            if (typeof parsed.soundOn === 'boolean') base.soundOn = parsed.soundOn;
            if (typeof parsed.showTouchControls === 'boolean') base.showTouchControls = parsed.showTouchControls;
            if (parsed.stats && typeof parsed.stats === 'object' && !Array.isArray(parsed.stats)) {
              base.stats = {
                totalFlights: safeCount(parsed.stats.totalFlights),
                totalDistance: safeCount(parsed.stats.totalDistance),
                totalStars: safeCount(parsed.stats.totalStars),
                challengesCleared: safeCount(parsed.stats.challengesCleared)
              };
            } else if (parsed.stats !== undefined) {
              console.warn('[Paper Plane Adventure] Invalid stats format in storage; using default stats.');
            }
          } else {
            console.warn('[Paper Plane Adventure] Invalid saved data format; using defaults.');
          }
        }
      } catch (err) {
        console.warn('[Paper Plane Adventure] Failed to load saved data:', err);
      }
      this.data = base;
      return base;
    },

    save() {
      if (!this.data) return;
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
      } catch (err) {
        console.warn('[Paper Plane Adventure] Failed to save data:', err);
      }
    },

    scoreKey(mode, difficulty) {
      return `${mode}_${difficulty}`;
    },

    getBest(mode, difficulty) {
      const key = this.scoreKey(mode, difficulty);
      return Number(this.data.bestScores[key]) || 0;
    },

    setBest(mode, difficulty, score) {
      const key = this.scoreKey(mode, difficulty);
      const current = Number(this.data.bestScores[key]) || 0;
      if (score > current) {
        this.data.bestScores[key] = score;
        this.save();
        return true;
      }
      return false;
    },

    resetAll() {
      const keepSound = this.data ? this.data.soundOn : true;
      const keepTouch = this.data ? this.data.showTouchControls : false;
      this.data = this.defaultState();
      this.data.soundOn = keepSound;
      this.data.showTouchControls = keepTouch;
      this.save();
    }
  };

  /* ==========================================================================
     4. PROCEDURAL WEB AUDIO ENGINE
     ========================================================================== */
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.enabled = true;
      this.noiseBuffer = null;
      this.lastLiftSound = 0;
    }

    setEnabled(flag) {
      this.enabled = Boolean(flag);
    }

    unlock() {
      if (!this.enabled || document.hidden) return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.ctx) {
        try {
          this.ctx = new AudioCtx();
          this.buildNoiseBuffer();
        } catch (err) {
          console.warn('[Paper Plane Adventure] AudioContext creation failed:', err);
          return;
        }
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch((err) => {
          console.warn('[Paper Plane Adventure] AudioContext resume failed:', err);
        });
      }
    }

    suspend() {
      if (this.ctx && this.ctx.state === 'running') {
        this.ctx.suspend().catch((err) => {
          console.warn('[Paper Plane Adventure] AudioContext suspend failed:', err);
        });
      }
    }

    buildNoiseBuffer() {
      if (!this.ctx) return;
      const sr = this.ctx.sampleRate;
      const len = Math.floor(sr * 0.45);
      const buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }

    ready() {
      return this.enabled && this.ctx && this.ctx.state === 'running';
    }

    playTone(freq, endFreq, duration, type = 'sine', volume = 0.12, delay = 0) {
      if (!this.ready()) return;
      try {
        const now = this.ctx.currentTime + delay;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        if (endFreq && endFreq !== freq) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
        }
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(volume, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + duration + 0.02);
      } catch (err) {
        console.warn('[Paper Plane Adventure] playTone failed:', err);
      }
    }

    playNoise(duration, filterFreq, volume = 0.08, q = 1.2) {
      if (!this.ready() || !this.noiseBuffer) return;
      try {
        const now = this.ctx.currentTime;
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(filterFreq, now);
        filter.Q.setValueAtTime(q, now);
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(volume, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        src.start(now);
        src.stop(now + duration + 0.03);
      } catch (err) {
        console.warn('[Paper Plane Adventure] playNoise failed:', err);
      }
    }

    click() {
      this.unlock();
      this.playTone(540, 320, 0.06, 'triangle', 0.09);
    }

    liftWhoosh() {
      if (!this.ready()) return;
      const now = performance.now();
      if (now - this.lastLiftSound < 210) return;
      this.lastLiftSound = now;
      this.playNoise(0.11, 950, 0.035, 1.4);
    }

    star(isGold, streak = 1) {
      const bump = Math.min(streak - 1, 8) * 35;
      if (isGold) {
        this.playTone(660 + bump, 880 + bump, 0.12, 'triangle', 0.12);
        this.playTone(990 + bump, 1320 + bump, 0.16, 'sine', 0.1, 0.06);
      } else {
        this.playTone(560 + bump, 820 + bump, 0.11, 'sine', 0.1);
      }
    }

    bonusToken() {
      this.playTone(523, 523, 0.1, 'triangle', 0.12, 0);
      this.playTone(659, 659, 0.1, 'triangle', 0.12, 0.07);
      this.playTone(784, 1046, 0.18, 'triangle', 0.13, 0.14);
    }

    powerUp() {
      this.playTone(440, 660, 0.11, 'sine', 0.12, 0);
      this.playTone(660, 880, 0.12, 'triangle', 0.12, 0.08);
      this.playTone(880, 1174, 0.19, 'sine', 0.11, 0.16);
    }

    shieldBlock() {
      this.playTone(520, 190, 0.18, 'sawtooth', 0.09);
      this.playNoise(0.16, 1600, 0.09, 2.0);
    }

    bounceSoft() {
      this.playTone(260, 170, 0.1, 'triangle', 0.08);
      this.playNoise(0.08, 600, 0.04, 1.0);
    }

    crash() {
      this.playNoise(0.28, 420, 0.18, 0.9);
      this.playTone(185, 65, 0.3, 'sawtooth', 0.14);
    }

    gameOver() {
      this.playTone(392, 349, 0.18, 'triangle', 0.12, 0.08);
      this.playTone(330, 293, 0.2, 'triangle', 0.12, 0.26);
      this.playTone(261, 196, 0.38, 'triangle', 0.12, 0.45);
    }

    stageClear() {
      this.playTone(523, 523, 0.12, 'triangle', 0.13, 0);
      this.playTone(659, 659, 0.12, 'triangle', 0.13, 0.1);
      this.playTone(784, 784, 0.14, 'triangle', 0.13, 0.2);
      this.playTone(1046, 1046, 0.35, 'triangle', 0.14, 0.32);
    }
  }

  /* ==========================================================================
     5. PARTICLE & FLOATING TEXT POOL (Zero GC churn)
     ========================================================================== */
  class EffectsPool {
    constructor(maxParticles = 140, maxTexts = 24) {
      this.particles = [];
      this.texts = [];
      this.trail = [];
      this.trailCap = 36;
      for (let i = 0; i < maxParticles; i++) {
        this.particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, size: 3, rot: 0, vrot: 0, life: 0, maxLife: 1, color: '#fff', stroke: '', shape: 'circle' });
      }
      for (let i = 0; i < maxTexts; i++) {
        this.texts.push({ active: false, x: 0, y: 0, vy: -45, life: 0, maxLife: 0.9, text: '', color: '#1d2b53', size: 16 });
      }
    }

    clear() {
      for (let i = 0; i < this.particles.length; i++) this.particles[i].active = false;
      for (let i = 0; i < this.texts.length; i++) this.texts[i].active = false;
      this.trail.length = 0;
    }

    hasActive() {
      for (let i = 0; i < this.particles.length; i++) {
        if (this.particles[i].active) return true;
      }
      for (let i = 0; i < this.texts.length; i++) {
        if (this.texts[i].active) return true;
      }
      return false;
    }

    spawnParticle(x, y, vx, vy, size, life, color, shape = 'circle', stroke = '') {
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        if (!p.active) {
          p.active = true;
          p.x = x;
          p.y = y;
          p.vx = vx;
          p.vy = vy;
          p.size = size;
          p.rot = rand(0, Math.PI * 2);
          p.vrot = rand(-6, 6);
          p.life = life;
          p.maxLife = life;
          p.color = color;
          p.stroke = stroke;
          p.shape = shape;
          return;
        }
      }
    }

    burst(x, y, count, colors, speedMin = 60, speedMax = 200, shape = 'paper', stroke = '#1d2b53') {
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + rand(-0.35, 0.35);
        const speed = rand(speedMin, speedMax);
        this.spawnParticle(
          x, y,
          Math.cos(angle) * speed,
          Math.sin(angle) * speed - 20,
          rand(3.5, 7),
          rand(0.38, 0.72),
          pick(colors),
          shape,
          stroke
        );
      }
    }

    paperPuff(x, y) {
      this.burst(x, y, 8, ['#ffffff', '#e3f0ff', '#d9e7f3'], 35, 110, 'paper', '#8aa6c1');
    }

    starBurst(x, y, isGold) {
      const colors = isGold ? ['#f4b400', '#ffe066', '#ffffff'] : ['#b8d0e6', '#ffffff', '#7fb3e8'];
      this.burst(x, y, isGold ? 11 : 7, colors, 55, 165, 'star', '#1d2b53');
    }

    crashBurst(x, y) {
      this.burst(x, y, 18, ['#ffffff', '#e3f0ff', '#e4572e', '#f4b400'], 80, 260, 'paper', '#1d2b53');
    }

    spawnText(x, y, text, color = '#1d2b53', size = 17) {
      for (let i = 0; i < this.texts.length; i++) {
        const t = this.texts[i];
        if (!t.active) {
          t.active = true;
          t.x = x;
          t.y = y;
          t.vy = -56;
          t.life = 0.85;
          t.maxLife = 0.85;
          t.text = text;
          t.color = color;
          t.size = size;
          return;
        }
      }
    }

    pushTrail(x, y, boosted) {
      this.trail.push({ x, y, boosted });
      if (this.trail.length > this.trailCap) {
        this.trail.shift();
      }
    }

    update(dt, scrollSpeed) {
      // Trail scrolls left with world
      for (let i = this.trail.length - 1; i >= 0; i--) {
        this.trail[i].x -= scrollSpeed * dt;
        if (this.trail[i].x < -60) this.trail.splice(i, 1);
      }

      // Particles
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        if (!p.active) continue;
        p.life -= dt;
        if (p.life <= 0) {
          p.active = false;
          continue;
        }
        if (reducedMotion) {
          p.x -= scrollSpeed * 0.25 * dt;
          continue;
        }
        p.x += (p.vx - scrollSpeed * 0.25) * dt;
        p.y += p.vy * dt;
        p.vy += 260 * dt;
        p.rot += p.vrot * dt;
      }

      // Floating texts
      for (let i = 0; i < this.texts.length; i++) {
        const t = this.texts[i];
        if (!t.active) continue;
        t.life -= dt;
        if (t.life <= 0) {
          t.active = false;
          continue;
        }
        if (reducedMotion) continue;
        t.y += t.vy * dt;
        t.vy *= 0.96;
      }
    }
  }

  /* ==========================================================================
     6. RESPONSIVE WORLD LAYOUT
     ========================================================================== */
  class WorldLayout {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.cssW = 800;
      this.cssH = 600;
      this.dpr = 1;
      this.scale = 1;
      this.worldW = 800;
      this.worldH = 600;
      this.corridorTop = 26;
      this.corridorBottom = 574;
      this.corridorH = 548;
      this.planeX = 135;
      this.resize();
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      this.cssW = Math.max(320, rect.width || window.innerWidth);
      this.cssH = Math.max(320, rect.height || window.innerHeight);
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);

      this.canvas.width = Math.round(this.cssW * this.dpr);
      this.canvas.height = Math.round(this.cssH * this.dpr);

      // Balanced scale so gameplay reads clearly on phones, tablets, and desktops
      const rawScale = Math.min(this.cssW / 470, this.cssH / 520);
      this.scale = clamp(rawScale, 0.56, 1.48);

      this.worldW = this.cssW / this.scale;
      this.worldH = this.cssH / this.scale;

      // On very tall portrait screens, center a fair flight corridor so vertical feel stays consistent
      const maxCorridorH = 610;
      const topPad = 48; // clear HUD pills
      const bottomPad = 24;
      const usableH = this.worldH - topPad - bottomPad;
      if (usableH > maxCorridorH) {
        const extra = (usableH - maxCorridorH) * 0.5;
        this.corridorTop = topPad + extra;
        this.corridorBottom = this.corridorTop + maxCorridorH;
      } else {
        this.corridorTop = topPad;
        this.corridorBottom = Math.max(this.corridorTop + 260, this.worldH - bottomPad);
      }
      this.corridorH = this.corridorBottom - this.corridorTop;
      this.planeX = clamp(this.worldW * 0.19, 68, 178);
    }
  }

  /* ==========================================================================
     7. OBSTACLE & COLLECTIBLE FACTORIES
     ========================================================================== */
  const ObstacleFactory = {
    nextId: 1,

    createPattern(world, diff, modeId, elapsed, distance) {
      const obstacles = [];
      const spawnX = world.worldW + 70;
      const top = world.corridorTop;
      const bottom = world.corridorBottom;
      const ch = world.corridorH;
      const relax = modeId === 'relax';

      // Gradual gap tightening based on distance
      const tighten = relax ? 0 : Math.min(distance * 0.065, 28);
      const baseGap = clamp(ch * (diff.gapRatio + (relax ? 0.1 : 0)) - tighten, diff.minGap + (relax ? 46 : 0), ch * 0.62);
      const margin = 24;
      const safeMinY = top + margin + baseGap * 0.5;
      const safeMaxY = bottom - margin - baseGap * 0.5;
      const gapCenter = safeMinY >= safeMaxY ? (top + bottom) * 0.5 : rand(safeMinY, safeMaxY);

      const roll = Math.random();
      const canBook = !relax && distance >= 25 && roll < diff.bookChance;
      const canBall = roll >= diff.bookChance && roll < diff.bookChance + diff.ballChance;

      if (canBook) {
        // 5. Falling Book obstacle (drops from above with clear warning arrow)
        const w = rand(52, 68);
        const h = rand(66, 86);
        const bookX = world.worldW * rand(0.56, 0.84);
        obstacles.push({
          id: this.nextId++,
          type: 'book',
          x: bookX,
          y: top - h - 18,
          w,
          h,
          color: pick(['#3b6fb6', '#d9534f', '#2e8b67', '#8b5cc7']),
          vy: 0,
          warningTimer: 0.88,
          falling: false,
          scored: false,
          rot: rand(-0.08, 0.08)
        });
        return { obstacles, gapY: bottom - ch * 0.3, spawnX: bookX };
      }

      if (canBall) {
        // 6. Flying Crumpled Paper Ball (spinning projectile)
        const r = rand(18, 25);
        const y = rand(top + 48, bottom - 48);
        obstacles.push({
          id: this.nextId++,
          type: 'paperball',
          x: spawnX + r,
          y,
          w: r * 2,
          h: r * 2,
          r,
          vxExtra: rand(45, 95) * (relax ? 0.45 : 1),
          vyWave: rand(18, 42),
          waveFreq: rand(2.0, 3.6),
          baseY: y,
          phase: rand(0, Math.PI * 2),
          rot: 0,
          rotSpeed: rand(-4.5, 4.5),
          scored: false
        });
        const altGapY = y > (top + bottom) * 0.5 ? Math.max(top + 55, y - 110) : Math.min(bottom - 55, y + 110);
        return { obstacles, gapY: altGapY, spawnX };
      }

      // Decide between paired gate obstacles (pencils / rulers / barriers / moving) or mid-air floats (eraser / paperclip)
      const gateRoll = Math.random();
      const isMoving = !relax && elapsed > 8 && Math.random() < diff.movingChance;

      if (gateRoll < 0.28) {
        // 1. Pencil Pair (classic vertical top & bottom pencils)
        const w = 34;
        const topH = Math.max(26, gapCenter - baseGap * 0.5 - top);
        const botY = gapCenter + baseGap * 0.5;
        const botH = Math.max(26, bottom - botY);
        const color = pick(['#f4b400', '#e4572e', '#2f80ed', '#26a69a']);
        const amp = isMoving ? Math.min(34, Math.max(0, Math.min(topH, botH) - 24)) : 0;
        const freq = rand(1.4, 2.3);
        const phase = rand(0, Math.PI * 2);

        obstacles.push({
          id: this.nextId++, type: 'pencil', side: 'top',
          x: spawnX, y: top, w, h: topH, baseH: topH,
          color, moving: isMoving && amp > 8, amp, freq, phase, scored: false
        });
        obstacles.push({
          id: this.nextId++, type: 'pencil', side: 'bottom',
          x: spawnX, y: botY, w, h: botH, baseY: botY, baseH: botH,
          color, moving: isMoving && amp > 8, amp, freq, phase, scored: false
        });
      } else if (gateRoll < 0.50) {
        // 3. Wooden Ruler (single tall top OR bottom ruler with generous space)
        const fromTop = Math.random() < 0.5;
        const w = 38;
        const h = clamp(ch - baseGap - rand(10, 46), ch * 0.28, ch * 0.58);
        const y = fromTop ? top : bottom - h;
        const amp = isMoving ? rand(22, 42) : 0;
        obstacles.push({
          id: this.nextId++, type: 'ruler', side: fromTop ? 'top' : 'bottom',
          x: spawnX, y, baseY: y, baseH: h, w, h,
          moving: isMoving && amp > 0, amp, freq: rand(1.2, 2.0), phase: rand(0, Math.PI * 2),
          scored: false
        });
      } else if (gateRoll < 0.70) {
        // 7. Spiral Notebook Barrier (wide sturdy divider with tape stripes)
        const fromTop = Math.random() < 0.5;
        const w = 52;
        const h = clamp(ch * rand(0.32, 0.52), 92, ch - baseGap + 8);
        const y = fromTop ? top : bottom - h;
        obstacles.push({
          id: this.nextId++, type: 'barrier', side: fromTop ? 'top' : 'bottom',
          x: spawnX, y, w, h,
          color: pick(['#5c7cfa', '#e8590c', '#229963', '#845ef7']),
          scored: false
        });
      } else if (gateRoll < 0.86) {
        // 2. Notebook Eraser (floating bevelled pink/blue eraser block)
        const w = rand(58, 76);
        const h = rand(40, 52);
        const y = rand(top + 38, bottom - h - 38);
        const amp = isMoving ? rand(28, 52) : rand(0, 18);
        obstacles.push({
          id: this.nextId++, type: 'eraser',
          x: spawnX, y, baseY: y, w, h,
          moving: amp > 12, amp, freq: rand(1.4, 2.2), phase: rand(0, Math.PI * 2),
          scored: false
        });
        const altY = y + h * 0.5 > (top + bottom) * 0.5 ? Math.max(top + 52, y - 82) : Math.min(bottom - 52, y + h + 82);
        return { obstacles, gapY: altY, spawnX };
      } else {
        // 4. Giant Paper Clip (vertical metallic loop floating in sky)
        const w = 28;
        const h = rand(96, 128);
        const y = rand(top + 28, bottom - h - 28);
        const amp = isMoving ? rand(22, 46) : 0;
        obstacles.push({
          id: this.nextId++, type: 'paperclip',
          x: spawnX, y, baseY: y, w, h,
          moving: isMoving && amp > 0, amp, freq: rand(1.5, 2.4), phase: rand(0, Math.PI * 2),
          scored: false
        });
        const altY = y + h * 0.5 > (top + bottom) * 0.5 ? Math.max(top + 52, y - 78) : Math.min(bottom - 52, y + h + 78);
        return { obstacles, gapY: altY, spawnX };
      }

      return { obstacles, gapY: gapCenter, spawnX };
    }
  };

  const CollectibleFactory = {
    spawnArc(items, startX, centerY, world, count = 3) {
      const spacing = 42;
      for (let i = 0; i < count; i++) {
        const yOffset = Math.sin((i / Math.max(1, count - 1)) * Math.PI) * -22;
        const y = clamp(centerY + yOffset, world.corridorTop + 34, world.corridorBottom - 34);
        const isGold = Math.random() < 0.28;
        items.push({
          kind: isGold ? 'gold' : 'silver',
          x: startX + i * spacing,
          y,
          baseY: y,
          r: isGold ? 15 : 12.5,
          phase: rand(0, Math.PI * 2),
          collected: false
        });
      }
    },

    spawnSpecial(items, x, y, world) {
      const safeY = clamp(y, world.corridorTop + 42, world.corridorBottom - 42);
      const roll = Math.random();
      if (roll < 0.34) {
        items.push({
          kind: 'token',
          x, y: safeY, baseY: safeY, r: 17, phase: rand(0, Math.PI * 2), collected: false
        });
      } else {
        const pu = pick(['shield', 'slow', 'magnet', 'double']);
        items.push({
          kind: 'powerup',
          powerup: pu,
          x, y: safeY, baseY: safeY, r: 18, phase: rand(0, Math.PI * 2), collected: false
        });
      }
    }
  };

  /* ==========================================================================
     8. CANVAS RENDERER (Hand-drawn notebook graph paper aesthetic)
     ========================================================================== */
  class Renderer {
    constructor(layout) {
      this.layout = layout;
      this.gridPattern = null;
      this.gridCanvas = document.createElement('canvas');
      this.buildGridTile();
    }

    buildGridTile() {
      const size = 110;
      this.gridCanvas.width = size;
      this.gridCanvas.height = size;
      const g = this.gridCanvas.getContext('2d');
      g.fillStyle = '#f4f8fc';
      g.fillRect(0, 0, size, size);

      // Minor 22px graph lines
      g.strokeStyle = '#d9e7f3';
      g.lineWidth = 1;
      g.beginPath();
      for (let i = 22; i < size; i += 22) {
        g.moveTo(i + 0.5, 0);
        g.lineTo(i + 0.5, size);
        g.moveTo(0, i + 0.5);
        g.lineTo(size, i + 0.5);
      }
      g.stroke();

      // Major 110px grid lines
      g.strokeStyle = '#bfd5e8';
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(0.5, 0);
      g.lineTo(0.5, size);
      g.moveTo(0, 0.5);
      g.lineTo(size, 0.5);
      g.stroke();

      this.gridPattern = this.layout.ctx.createPattern(this.gridCanvas, 'repeat');
    }

    drawStarPath(ctx, cx, cy, spikes, outerR, innerR) {
      let rot = (Math.PI / 2) * 3;
      const step = Math.PI / spikes;
      ctx.beginPath();
      ctx.moveTo(cx, cy - outerR);
      for (let i = 0; i < spikes; i++) {
        ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
        rot += step;
        ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
        rot += step;
      }
      ctx.closePath();
    }

    drawBackground(ctx, world, state) {
      const w = world.worldW;
      const h = world.worldH;
      const scroll = state.bgScroll;

      // 1. Cached scrolling graph paper tile
      ctx.save();
      const ox = -(scroll % 110);
      ctx.translate(ox, 0);
      ctx.fillStyle = this.gridPattern || '#f4f8fc';
      ctx.fillRect(-ox, 0, w + 120, h);
      ctx.restore();

      // 2. Subtle vertical red notebook margin lines drifting softly far apart
      ctx.save();
      const marginSpacing = 520;
      const mStart = -((scroll * 0.45) % marginSpacing);
      ctx.strokeStyle = 'rgba(242, 183, 178, 0.52)';
      ctx.lineWidth = 1.8;
      for (let x = mStart; x < w + marginSpacing; x += marginSpacing) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      ctx.restore();

      // 3. Soft parallax pencil clouds & notebook doodles
      for (let i = 0; i < state.clouds.length; i++) {
        const c = state.clouds[i];
        this.drawCloud(ctx, c.x, c.y, c.s, c.alpha);
      }
      for (let i = 0; i < state.doodles.length; i++) {
        const d = state.doodles[i];
        this.drawDoodle(ctx, d);
      }

      // 4. Slow-motion cool tint wash
      if (state.powerups.slow > 0) {
        ctx.fillStyle = 'rgba(38, 166, 154, 0.08)';
        ctx.fillRect(0, 0, w, h);
      }

      // 5. Flight corridor boundaries (notebook ruled lines & subtle ticks)
      const top = world.corridorTop;
      const bot = world.corridorBottom;
      if (top > 56) {
        ctx.fillStyle = 'rgba(217, 231, 243, 0.28)';
        ctx.fillRect(0, 0, w, top);
      }
      if (h - bot > 34) {
        ctx.fillStyle = 'rgba(217, 231, 243, 0.34)';
        ctx.fillRect(0, bot, w, h - bot);
      }

      // Dashed pencil top & bottom border lines
      ctx.save();
      ctx.strokeStyle = '#8aa6c1';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([8, 6]);
      ctx.lineDashOffset = scroll * 0.8;
      ctx.beginPath();
      ctx.moveTo(0, top);
      ctx.lineTo(w, top);
      ctx.moveTo(0, bot);
      ctx.lineTo(w, bot);
      ctx.stroke();
      ctx.setLineDash([]);

      // Moving bottom notebook ruler ticks
      const tickStep = 44;
      const tickOffset = -(scroll % tickStep);
      ctx.strokeStyle = 'rgba(91, 113, 137, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let x = tickOffset; x < w + tickStep; x += tickStep) {
        ctx.moveTo(x, bot);
        ctx.lineTo(x, bot + 7);
        ctx.moveTo(x + tickStep * 0.5, bot);
        ctx.lineTo(x + tickStep * 0.5, bot + 4);
      }
      ctx.stroke();
      ctx.restore();
    }

    drawCloud(ctx, x, y, s, alpha) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(s, s);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#8aa6c1';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-26, 10);
      ctx.bezierCurveTo(-36, 10, -36, -6, -22, -7);
      ctx.bezierCurveTo(-18, -20, 4, -22, 10, -9);
      ctx.bezierCurveTo(22, -13, 34, -4, 30, 8);
      ctx.bezierCurveTo(36, 12, 32, 16, 22, 16);
      ctx.lineTo(-24, 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    drawDoodle(ctx, d) {
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.globalAlpha = 0.28;
      ctx.strokeStyle = '#5b7189';
      ctx.lineWidth = 1.5;
      ctx.lineCap = 'round';
      if (d.kind === 'bird') {
        ctx.beginPath();
        ctx.moveTo(-9, 2);
        ctx.quadraticCurveTo(-4, -5, 0, 1);
        ctx.quadraticCurveTo(4, -5, 9, 2);
        ctx.stroke();
      } else if (d.kind === 'star') {
        this.drawStarPath(ctx, 0, 0, 5, 7, 3.2);
        ctx.stroke();
      } else {
        // small loop doodle
        ctx.beginPath();
        ctx.moveTo(-12, 4);
        ctx.bezierCurveTo(-4, -8, 6, 10, 12, -2);
        ctx.stroke();
      }
      ctx.restore();
    }

    drawTrail(ctx, trail) {
      if (trail.length < 2) return;
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 1; i < trail.length; i++) {
        const prev = trail[i - 1];
        const curr = trail[i];
        const t = i / trail.length;
        ctx.globalAlpha = t * 0.55;
        ctx.strokeStyle = curr.boosted ? '#e4572e' : '#5b7189';
        ctx.lineWidth = 1.5 + t * 2.2;
        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y);
        ctx.lineTo(curr.x, curr.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    drawObstacle(ctx, o, time) {
      ctx.save();
      if (o.type === 'pencil') this.drawPencil(ctx, o);
      else if (o.type === 'eraser') this.drawEraser(ctx, o);
      else if (o.type === 'ruler') this.drawRuler(ctx, o);
      else if (o.type === 'paperclip') this.drawPaperClip(ctx, o);
      else if (o.type === 'book') this.drawFallingBook(ctx, o, time);
      else if (o.type === 'paperball') this.drawPaperBall(ctx, o);
      else if (o.type === 'barrier') this.drawNotebookBarrier(ctx, o);
      ctx.restore();
    }

    drawPencil(ctx, o) {
      const { x, y, w, h, side, color } = o;
      const tipH = Math.min(28, h * 0.34);
      const eraserH = Math.min(18, h * 0.2);
      const ferruleH = Math.min(10, h * 0.1);
      const bodyY = side === 'top' ? y + eraserH + ferruleH : y + tipH;
      const bodyH = Math.max(4, h - tipH - eraserH - ferruleH);

      ctx.strokeStyle = '#1d2b53';
      ctx.lineWidth = 2.2;
      ctx.lineJoin = 'round';

      if (side === 'top') {
        // Pink eraser
        ctx.fillStyle = '#f28ca8';
        ctx.fillRect(x, y, w, eraserH);
        ctx.strokeRect(x, y, w, eraserH);
        // Metal ferrule
        ctx.fillStyle = '#cfd8dc';
        ctx.fillRect(x, y + eraserH, w, ferruleH);
        ctx.strokeRect(x, y + eraserH, w, ferruleH);
        // Hex body
        ctx.fillStyle = color;
        ctx.fillRect(x, bodyY, w, bodyH);
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(x + w * 0.32, bodyY, w * 0.36, bodyH);
        ctx.strokeRect(x, bodyY, w, bodyH);
        // Wood cone tip pointing down
        const coneTop = bodyY + bodyH;
        ctx.fillStyle = '#f3d2a4';
        ctx.beginPath();
        ctx.moveTo(x, coneTop);
        ctx.lineTo(x + w, coneTop);
        ctx.lineTo(x + w * 0.5, y + h);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Graphite point
        ctx.fillStyle = '#2d3748';
        ctx.beginPath();
        ctx.moveTo(x + w * 0.34, y + h - tipH * 0.34);
        ctx.lineTo(x + w * 0.66, y + h - tipH * 0.34);
        ctx.lineTo(x + w * 0.5, y + h);
        ctx.closePath();
        ctx.fill();
      } else {
        // Pointing up
        ctx.fillStyle = '#f3d2a4';
        ctx.beginPath();
        ctx.moveTo(x, y + tipH);
        ctx.lineTo(x + w, y + tipH);
        ctx.lineTo(x + w * 0.5, y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#2d3748';
        ctx.beginPath();
        ctx.moveTo(x + w * 0.34, y + tipH * 0.34);
        ctx.lineTo(x + w * 0.66, y + tipH * 0.34);
        ctx.lineTo(x + w * 0.5, y);
        ctx.closePath();
        ctx.fill();
        // Body
        ctx.fillStyle = color;
        ctx.fillRect(x, bodyY, w, bodyH);
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(x + w * 0.32, bodyY, w * 0.36, bodyH);
        ctx.strokeRect(x, bodyY, w, bodyH);
        // Ferrule
        const ferY = bodyY + bodyH;
        ctx.fillStyle = '#cfd8dc';
        ctx.fillRect(x, ferY, w, ferruleH);
        ctx.strokeRect(x, ferY, w, ferruleH);
        // Eraser
        ctx.fillStyle = '#f28ca8';
        ctx.fillRect(x, ferY + ferruleH, w, eraserH);
        ctx.strokeRect(x, ferY + ferruleH, w, eraserH);
      }
    }

    drawEraser(ctx, o) {
      const { x, y, w, h } = o;
      // Soft shadow
      ctx.fillStyle = 'rgba(29,43,83,0.12)';
      ctx.fillRect(x + 4, y + 4, w, h);

      // Left pink half
      const split = w * 0.62;
      ctx.fillStyle = '#f7a1b0';
      ctx.fillRect(x, y, split, h);
      // Right blue half
      ctx.fillStyle = '#6da4de';
      ctx.fillRect(x + split, y, w - split, h);
      // Glossy top strip
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(x + 2, y + 3, w - 4, 7);
      // Outline
      ctx.strokeStyle = '#1d2b53';
      ctx.lineWidth = 2.4;
      ctx.strokeRect(x, y, w, h);
      ctx.beginPath();
      ctx.moveTo(x + split, y);
      ctx.lineTo(x + split, y + h);
      ctx.stroke();

      // Tiny "ERASER" label
      ctx.fillStyle = '#1d2b53';
      ctx.font = 'bold 9px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('RUB', x + split * 0.5, y + h * 0.6);
    }

    drawRuler(ctx, o) {
      const { x, y, w, h } = o;
      ctx.fillStyle = '#f7dc84';
      ctx.strokeStyle = '#1d2b53';
      ctx.lineWidth = 2.3;
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(x + 4, y, 8, h);
      ctx.strokeRect(x, y, w, h);

      // Ruler tick marks on both edges
      ctx.beginPath();
      let idx = 0;
      for (let ty = y + 12; ty < y + h - 8; ty += 12) {
        const len = idx % 2 === 0 ? 12 : 7;
        ctx.moveTo(x, ty);
        ctx.lineTo(x + len, ty);
        idx++;
      }
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Hole near end
      ctx.fillStyle = '#f4f8fc';
      ctx.beginPath();
      const holeY = o.side === 'top' ? y + h - 18 : y + 18;
      ctx.arc(x + w * 0.62, holeY, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    drawPaperClip(ctx, o) {
      const { x, y, w, h } = o;
      const cx = x + w * 0.5;
      // Outer metallic stroke shadow
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      const drawLoop = (strokeColor, lw) => {
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.moveTo(cx + w * 0.16, y + h * 0.72);
        ctx.lineTo(cx + w * 0.16, y + h * 0.24);
        ctx.arc(cx, y + h * 0.24, w * 0.16, 0, Math.PI, true);
        ctx.lineTo(cx - w * 0.16, y + h * 0.84);
        ctx.arc(cx, y + h * 0.84, w * 0.28, Math.PI, 0, true);
        ctx.lineTo(cx + w * 0.28, y + h * 0.14);
        ctx.arc(cx, y + h * 0.14, w * 0.36, 0, Math.PI, true);
        ctx.lineTo(cx - w * 0.36, y + h * 0.66);
        ctx.stroke();
      };

      drawLoop('#1d2b53', 8.5);
      drawLoop('#b8c9da', 4.5);
      drawLoop('#f1f6fb', 1.6);
    }

    drawFallingBook(ctx, o, time) {
      // Warning arrow at top of corridor before it drops
      if (!o.falling) {
        const top = this.layout.corridorTop;
        const cx = o.x + o.w * 0.5;
        const pulse = 0.65 + Math.sin(time * 20) * 0.35;
        ctx.save();
        ctx.globalAlpha = pulse;
        // Dashed drop guide line
        ctx.strokeStyle = '#d9384e';
        ctx.lineWidth = 1.8;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(cx, top + 28);
        ctx.lineTo(cx, this.layout.corridorBottom - 16);
        ctx.stroke();
        ctx.setLineDash([]);

        // Red warning triangle badge
        ctx.fillStyle = '#d9384e';
        ctx.strokeStyle = '#1d2b53';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, top + 28);
        ctx.lineTo(cx - 14, top + 6);
        ctx.lineTo(cx + 14, top + 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('!', cx, top + 21);
        ctx.restore();
        return;
      }

      const cx = o.x + o.w * 0.5;
      const cy = o.y + o.h * 0.5;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(o.rot);
      const hw = o.w * 0.5;
      const hh = o.h * 0.5;

      // Book cover
      ctx.fillStyle = o.color;
      ctx.strokeStyle = '#1d2b53';
      ctx.lineWidth = 2.4;
      ctx.fillRect(-hw, -hh, o.w, o.h);
      ctx.strokeRect(-hw, -hh, o.w, o.h);

      // Spine
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(-hw, -hh, 11, o.h);
      ctx.beginPath();
      ctx.moveTo(-hw + 11, -hh);
      ctx.lineTo(-hw + 11, hh);
      ctx.stroke();

      // White pages strip on bottom
      ctx.fillStyle = '#f8f9fa';
      ctx.fillRect(-hw + 11, hh - 9, o.w - 13, 7);

      // Title label patch
      ctx.fillStyle = '#fff8e1';
      ctx.fillRect(-hw + 16, -hh + 14, o.w - 22, 22);
      ctx.strokeRect(-hw + 16, -hh + 14, o.w - 22, 22);
      ctx.fillStyle = '#1d2b53';
      ctx.font = 'bold 9px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('MATH', 5, -hh + 28);
      ctx.restore();
    }

    drawPaperBall(ctx, o) {
      ctx.save();
      ctx.translate(o.x, o.y);
      ctx.rotate(o.rot);
      const r = o.r;

      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#1d2b53';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      const pts = 9;
      for (let i = 0; i < pts; i++) {
        const a = (i / pts) * Math.PI * 2;
        const rad = r * (i % 2 === 0 ? 1.0 : 0.84);
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Crumple ink lines
      ctx.strokeStyle = '#5b7189';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-r * 0.55, -r * 0.25);
      ctx.lineTo(r * 0.1, r * 0.1);
      ctx.lineTo(r * 0.55, -r * 0.35);
      ctx.moveTo(-r * 0.2, r * 0.5);
      ctx.lineTo(r * 0.15, r * 0.05);
      ctx.lineTo(r * 0.45, r * 0.45);
      ctx.stroke();
      ctx.restore();
    }

    drawNotebookBarrier(ctx, o) {
      const { x, y, w, h, color } = o;
      // Main card wall
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#1d2b53';
      ctx.lineWidth = 2.5;
      ctx.fillRect(x, y, w, h);

      // Header tab color strip
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 12, h);

      // Diagonal hatch stripes for clarity
      ctx.save();
      ctx.beginPath();
      ctx.rect(x + 12, y, w - 12, h);
      ctx.clip();
      ctx.strokeStyle = 'rgba(29,43,83,0.12)';
      ctx.lineWidth = 5;
      for (let d = -h; d < w + h; d += 18) {
        ctx.beginPath();
        ctx.moveTo(x + 12 + d, y);
        ctx.lineTo(x + 12 + d - 28, y + h);
        ctx.stroke();
      }
      ctx.restore();

      ctx.strokeRect(x, y, w, h);
      ctx.beginPath();
      ctx.moveTo(x + 12, y);
      ctx.lineTo(x + 12, y + h);
      ctx.stroke();

      // Spiral binder rings along left edge
      ctx.strokeStyle = '#1d2b53';
      ctx.lineWidth = 2.2;
      for (let ry = y + 16; ry < y + h - 10; ry += 22) {
        ctx.fillStyle = '#f4f8fc';
        ctx.beginPath();
        ctx.arc(x + 6, ry, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(x - 1, ry, 5.5, Math.PI * 0.6, Math.PI * 1.4, false);
        ctx.stroke();
      }
    }

    drawCollectible(ctx, item, time, plane, magnetActive) {
      if (item.collected) return;
      ctx.save();

      // Magnet pull dotted line
      if (magnetActive && item.kind !== 'powerup') {
        const dx = plane.x - item.x;
        const dy = plane.y - item.y;
        if (dx * dx + dy * dy < 220 * 220) {
          ctx.strokeStyle = 'rgba(228,87,46,0.45)';
          ctx.lineWidth = 1.6;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(item.x, item.y);
          ctx.lineTo(plane.x, plane.y);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }

      const bob = Math.sin(time * 4.2 + item.phase) * 3.5;
      ctx.translate(item.x, item.y + bob);

      if (item.kind === 'gold' || item.kind === 'silver') {
        const isGold = item.kind === 'gold';
        const r = item.r;
        const scalePulse = 1 + Math.sin(time * 5 + item.phase) * 0.08;
        ctx.scale(scalePulse, scalePulse);

        // Soft sparkle halo
        ctx.fillStyle = isGold ? 'rgba(244,180,0,0.22)' : 'rgba(138,166,193,0.22)';
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.25, 0, Math.PI * 2);
        ctx.fill();

        this.drawStarPath(ctx, 0, 0, 5, r, r * 0.46);
        ctx.fillStyle = isGold ? '#f4b400' : '#dce6f0';
        ctx.strokeStyle = '#1d2b53';
        ctx.lineWidth = 2;
        ctx.fill();
        ctx.stroke();

        // Inner highlight
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.beginPath();
        ctx.arc(-r * 0.18, -r * 0.18, r * 0.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (item.kind === 'token') {
        // Golden A+ Bonus Score Sticker
        const r = item.r;
        ctx.fillStyle = 'rgba(228,87,46,0.18)';
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.28, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#fff3d6';
        ctx.strokeStyle = '#e4572e';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#e4572e';
        ctx.font = '900 13px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('A+', 0, 1);
      } else if (item.kind === 'powerup') {
        const cfg = POWERUP_CONFIG[item.powerup];
        const r = item.r;
        const pulse = 1 + Math.sin(time * 6 + item.phase) * 0.08;
        ctx.scale(pulse, pulse);

        ctx.fillStyle = `${cfg.color}33`;
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.38, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = cfg.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = '#1d2b53';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, 0, r + 2, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#1d2b53';
        ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(cfg.icon, 0, 1);
      }

      ctx.restore();
    }

    drawPaperPlane(ctx, plane, time, powerups, invulnTimer) {
      ctx.save();
      ctx.translate(plane.x, plane.y);

      // Invulnerability blink after hit
      if (invulnTimer > 0 && Math.floor(invulnTimer * 14) % 2 === 0) {
        ctx.globalAlpha = 0.42;
      }

      // Double-score golden aura
      if (powerups.double > 0) {
        ctx.fillStyle = 'rgba(244, 180, 0, 0.2)';
        ctx.beginPath();
        ctx.ellipse(0, 0, 38, 22, plane.angle, 0, Math.PI * 2);
        ctx.fill();
      }

      // Magnet subtle pulsing field
      if (powerups.magnet > 0) {
        const mr = 38 + (time * 36) % 26;
        ctx.strokeStyle = `rgba(228, 87, 46, ${0.42 * (1 - (mr - 38) / 26)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, mr, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.rotate(plane.angle);

      // Subtle paper plane drop shadow
      ctx.fillStyle = 'rgba(29, 43, 83, 0.1)';
      ctx.beginPath();
      ctx.moveTo(28, 6);
      ctx.lineTo(-26, -3);
      ctx.lineTo(-14, 18);
      ctx.closePath();
      ctx.fill();

      // Folded back wing
      ctx.fillStyle = '#f7fbff';
      ctx.strokeStyle = '#1d2b53';
      ctx.lineWidth = 2.1;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(28, 0);
      ctx.lineTo(-28, -11);
      ctx.lineTo(-14, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Underside inner keel shadow fold
      ctx.fillStyle = '#cde0f2';
      ctx.beginPath();
      ctx.moveTo(28, 0);
      ctx.lineTo(-14, -2);
      ctx.lineTo(-10, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Small triangular lower wing gusset
      ctx.fillStyle = '#a6c4de';
      ctx.beginPath();
      ctx.moveTo(-10, 14);
      ctx.lineTo(0, 4);
      ctx.lineTo(-13, 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Front main crisp white wing
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(28, 0);
      ctx.lineTo(-24, 6);
      ctx.lineTo(-13, 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Orange painted nose accent (signature GraphPaper Games touch)
      ctx.fillStyle = '#e4572e';
      ctx.beginPath();
      ctx.moveTo(28, 0);
      ctx.lineTo(13, -3);
      ctx.lineTo(15, 2.5);
      ctx.closePath();
      ctx.fill();

      // Fine pencil fold line
      ctx.strokeStyle = '#9bb5cc';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-11, 1);
      ctx.lineTo(14, 0);
      ctx.stroke();

      // Active Shield bubble
      if (powerups.shield > 0) {
        const pulse = 1 + Math.sin(time * 7) * 0.04;
        ctx.scale(pulse, pulse);
        ctx.fillStyle = 'rgba(47, 128, 237, 0.16)';
        ctx.strokeStyle = '#2f80ed';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.ellipse(2, 0, 35, 21, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Highlight arc on shield
        ctx.strokeStyle = 'rgba(255,255,255,0.75)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(4, -2, 22, -Math.PI * 0.85, -Math.PI * 0.35);
        ctx.stroke();
      }

      ctx.restore();
    }

    drawParticlesAndTexts(ctx, fx) {
      // Particles
      for (let i = 0; i < fx.particles.length; i++) {
        const p = fx.particles[i];
        if (!p.active) continue;
        const alpha = clamp(p.life / p.maxLife, 0, 1);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        if (p.shape === 'paper') {
          ctx.fillRect(-p.size * 0.5, -p.size * 0.35, p.size, p.size * 0.7);
          if (p.stroke) {
            ctx.strokeStyle = p.stroke;
            ctx.lineWidth = 1;
            ctx.strokeRect(-p.size * 0.5, -p.size * 0.35, p.size, p.size * 0.7);
          }
        } else if (p.shape === 'star') {
          this.drawStarPath(ctx, 0, 0, 5, p.size, p.size * 0.45);
          ctx.fill();
          if (p.stroke) {
            ctx.strokeStyle = p.stroke;
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Floating score popups
      for (let i = 0; i < fx.texts.length; i++) {
        const t = fx.texts[i];
        if (!t.active) continue;
        const alpha = clamp(t.life / t.maxLife, 0, 1);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = `900 ${t.size}px "Trebuchet MS", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#ffffff';
        ctx.strokeText(t.text, t.x, t.y);
        ctx.fillStyle = t.color;
        ctx.fillText(t.text, t.x, t.y);
        ctx.restore();
      }
    }

    render(world, state, fx) {
      const ctx = world.ctx;
      ctx.save();
      ctx.setTransform(world.dpr, 0, 0, world.dpr, 0, 0);
      ctx.scale(world.scale, world.scale);

      // Subtle screen shake on impact
      if (state.shakeTimer > 0 && !reducedMotion) {
        const mag = state.shakeIntensity * (state.shakeTimer / 0.3);
        ctx.translate(rand(-mag, mag), rand(-mag, mag));
      }

      this.drawBackground(ctx, world, state);
      this.drawTrail(ctx, fx.trail);

      for (let i = 0; i < state.obstacles.length; i++) {
        this.drawObstacle(ctx, state.obstacles[i], state.time);
      }

      const magnetActive = state.powerups.magnet > 0;
      for (let i = 0; i < state.collectibles.length; i++) {
        this.drawCollectible(ctx, state.collectibles[i], state.time, state.plane, magnetActive);
      }

      this.drawPaperPlane(ctx, state.plane, state.time, state.powerups, state.invulnTimer);
      this.drawParticlesAndTexts(ctx, fx);

      ctx.restore();
    }
  }

  /* ==========================================================================
     9. CORE GAME ENGINE
     ========================================================================== */
  class GameEngine {
    constructor(canvas, ui) {
      this.canvas = canvas;
      this.ui = ui;
      this.layout = new WorldLayout(canvas);
      this.renderer = new Renderer(this.layout);
      this.sound = new SoundEngine();
      this.fx = new EffectsPool();

      this.sound.setEnabled(Storage.data.soundOn);

      // Top-level state machine: 'menu' | 'playing' | 'paused' | 'gameover' | 'stageclear'
      this.phase = 'menu';
      this.mode = Storage.data.selectedMode;
      this.difficulty = Storage.data.selectedDifficulty;
      this.challengeStage = 1;
      this.challengeLives = 3;
      this.challengeGoalDist = 200;
      this.challengeGoalStars = 12;

      this.rafId = null;
      this.lastTime = 0;
      this.hasInteracted = false;

      // Input flags
      this.input = {
        keyUp: false,
        keyDown: false,
        pointerUp: false,
        btnUp: false,
        btnDown: false
      };

      this.state = this.createInitialState();
      this.seedAmbientWorld();
      this.startLoop();
    }

    createInitialState() {
      const cy = (this.layout.corridorTop + this.layout.corridorBottom) * 0.5;
      return {
        time: 0,
        elapsed: 0,
        bgScroll: 0,
        speed: DIFFICULTIES[this.difficulty].baseSpeed,
        distancePx: 0,
        distance: 0,
        lastDistScore: 0,
        bonusPoints: 0,
        stars: 0,
        score: 0,
        streak: 0,
        streakTimer: 0,
        spawnTimer: 1.0,
        specialTimer: 7.5,
        trailTimer: 0,
        invulnTimer: 0,
        shakeTimer: 0,
        shakeIntensity: 0,
        isNewRecord: false,
        plane: {
          x: this.layout.planeX,
          y: cy,
          vy: 0,
          angle: 0,
          relY: 0.5
        },
        powerups: {
          shield: 0,
          slow: 0,
          magnet: 0,
          double: 0
        },
        obstacles: [],
        collectibles: [],
        clouds: [],
        doodles: []
      };
    }

    seedAmbientWorld() {
      this.state.clouds = [];
      this.state.doodles = [];
      for (let i = 0; i < 6; i++) {
        this.state.clouds.push({
          x: rand(0, this.layout.worldW),
          y: rand(this.layout.corridorTop + 20, this.layout.corridorBottom - 40),
          s: rand(0.65, 1.3),
          speed: rand(16, 36),
          alpha: rand(0.55, 0.85)
        });
      }
      for (let i = 0; i < 8; i++) {
        this.state.doodles.push({
          x: rand(0, this.layout.worldW),
          y: rand(this.layout.corridorTop + 30, this.layout.corridorBottom - 30),
          kind: pick(['bird', 'star', 'loop']),
          speed: rand(22, 48)
        });
      }
    }

    computeChallengeTargets(stage) {
      const diff = DIFFICULTIES[this.difficulty];
      const baseDist = 140 + (stage - 1) * 75;
      const baseStars = 8 + (stage - 1) * 5;
      return {
        dist: Math.round((baseDist * diff.stageDistScale) / 10) * 10,
        stars: Math.max(5, Math.round(baseStars * diff.stageStarScale))
      };
    }

    startFlight(keepStage = false) {
      this.sound.unlock();
      if (this.mode === 'challenge') {
        if (!keepStage) this.challengeStage = 1;
        const targets = this.computeChallengeTargets(this.challengeStage);
        this.challengeGoalDist = targets.dist;
        this.challengeGoalStars = targets.stars;
        this.challengeLives = 3;
      }

      this.clearInputs();
      this.fx.clear();
      this.state = this.createInitialState();
      this.seedAmbientWorld();
      this.hasInteracted = false;
      this.phase = 'playing';

      // Place a welcoming starter arc of stars right ahead
      CollectibleFactory.spawnArc(
        this.state.collectibles,
        this.layout.planeX + 250,
        this.state.plane.y - 16,
        this.layout,
        3
      );

      this.ui.showGameplay(this);
      this.startLoop();
      this.ui.announce(`Flight started. ${MODES[this.mode].label} mode, ${DIFFICULTIES[this.difficulty].label} difficulty.`);
    }

    nextChallengeStage() {
      this.challengeStage += 1;
      this.startFlight(true);
    }

    pause() {
      if (this.phase !== 'playing') return;
      this.phase = 'paused';
      this.stopLoop();
      this.clearInputs();
      this.ui.showPause(this);
    }

    resume() {
      if (this.phase !== 'paused') return;
      this.phase = 'playing';
      this.lastTime = performance.now();
      this.ui.hidePause();
      this.startLoop();
    }

    returnToMenu() {
      // Save Relax run score if player accumulated progress cleanly
      if ((this.phase === 'playing' || this.phase === 'paused') && this.mode === 'relax' && this.state.distance >= 5) {
        this.recordStatsAndBest(false);
      }
      this.clearInputs();
      this.ui.clearHintTimers();
      this.phase = 'menu';
      this.fx.clear();
      this.state.obstacles = [];
      this.state.collectibles = [];
      this.state.powerups = { shield: 0, slow: 0, magnet: 0, double: 0 };
      this.state.invulnTimer = 0;
      this.ui.showMenu(this);
      this.startLoop();
    }

    clearInputs() {
      this.input.keyUp = false;
      this.input.keyDown = false;
      this.input.pointerUp = false;
      this.input.btnUp = false;
      this.input.btnDown = false;
      this.ui.clearTouchActiveStates();
    }

    isClimbing() {
      return this.input.keyUp || this.input.pointerUp || this.input.btnUp;
    }

    isDiving() {
      return this.input.keyDown || this.input.btnDown;
    }

    registerInteraction() {
      if (!this.hasInteracted && this.phase === 'playing') {
        this.hasInteracted = true;
        this.ui.hideFlightHint();
      }
    }

    handleResize() {
      const oldTop = this.layout.corridorTop;
      const oldH = this.layout.corridorH || 1;
      const relY = clamp((this.state.plane.y - oldTop) / oldH, 0.05, 0.95);

      this.layout.resize();
      if (!this.renderer.gridPattern) {
        this.renderer.buildGridTile();
      }

      const newTop = this.layout.corridorTop;
      const newBottom = this.layout.corridorBottom;
      const newH = this.layout.corridorH || 1;
      const scaleY = newH / oldH;

      this.state.plane.x = this.layout.planeX;
      this.state.plane.y = newTop + relY * newH;

      if (Math.abs(newTop - oldTop) > 0.01 || Math.abs(newH - oldH) > 0.01) {
        const s = this.state;
        const mapY = (y) => newTop + ((y - oldTop) / oldH) * newH;

        for (let i = 0; i < s.obstacles.length; i++) {
          const o = s.obstacles[i];
          if (o.type === 'pencil') {
            if (typeof o.baseH === 'number') o.baseH = Math.max(24, o.baseH * scaleY);
            o.h = Math.max(24, o.h * scaleY);
            if (typeof o.amp === 'number') o.amp *= scaleY;
            if (o.side === 'top') {
              o.y = newTop;
            } else {
              o.y = newBottom - o.h;
              if (typeof o.baseY === 'number') o.baseY = newBottom - o.baseH;
            }
          } else if (o.type === 'ruler' || o.type === 'barrier') {
            if (typeof o.baseH === 'number') o.baseH = Math.max(24, o.baseH * scaleY);
            o.h = Math.max(24, o.h * scaleY);
            if (typeof o.amp === 'number') o.amp *= scaleY;
            if (o.side === 'top') {
              o.y = newTop;
              if (typeof o.baseY === 'number') o.baseY = newTop;
            } else {
              o.y = newBottom - o.h;
              if (typeof o.baseY === 'number') o.baseY = newBottom - (typeof o.baseH === 'number' ? o.baseH : o.h);
            }
          } else if (o.type === 'eraser' || o.type === 'paperclip') {
            if (typeof o.amp === 'number') o.amp *= scaleY;
            const maxY = Math.max(newTop + 8, newBottom - o.h - 8);
            o.y = clamp(mapY(o.y), newTop + 8, maxY);
            if (typeof o.baseY === 'number') o.baseY = clamp(mapY(o.baseY), newTop + 8, maxY);
          } else if (o.type === 'paperball') {
            if (typeof o.vyWave === 'number') o.vyWave *= scaleY;
            const minBallY = newTop + o.r + 8;
            const maxBallY = Math.max(minBallY, newBottom - o.r - 8);
            o.y = clamp(mapY(o.y), minBallY, maxBallY);
            if (typeof o.baseY === 'number') o.baseY = clamp(mapY(o.baseY), minBallY, maxBallY);
          } else if (o.type === 'book') {
            if (!o.falling) {
              o.y = newTop - o.h - 18;
            } else {
              o.y = mapY(o.y);
            }
          }
        }

        for (let i = 0; i < s.collectibles.length; i++) {
          const item = s.collectibles[i];
          const minItemY = newTop + 20;
          const maxItemY = Math.max(minItemY, newBottom - 20);
          item.y = clamp(mapY(item.y), minItemY, maxItemY);
          if (typeof item.baseY === 'number') item.baseY = clamp(mapY(item.baseY), minItemY, maxItemY);
        }

        for (let i = 0; i < s.clouds.length; i++) {
          const c = s.clouds[i];
          c.y = newTop + clamp((c.y - oldTop) / oldH, 0, 1) * newH;
        }
        for (let i = 0; i < s.doodles.length; i++) {
          const d = s.doodles[i];
          d.y = newTop + clamp((d.y - oldTop) / oldH, 0, 1) * newH;
        }
      }

      if (this.phase === 'paused' || this.phase === 'gameover' || this.phase === 'stageclear') {
        this.renderer.render(this.layout, this.state, this.fx);
      }
    }

    stopLoop() {
      if (this.rafId !== null) {
        window.cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    startLoop() {
      if (this.rafId !== null || document.hidden) return;
      this.lastTime = performance.now();
      const tick = (now) => {
        this.rafId = null;
        if (document.hidden) return;

        const dt = Math.min(Math.max((now - this.lastTime) / 1000, 0), 0.05);
        this.lastTime = now;
        this.update(dt);

        if (this.phase !== 'paused') {
          this.renderer.render(this.layout, this.state, this.fx);
        }

        if (this.phase === 'paused') {
          return;
        }
        if ((this.phase === 'gameover' || this.phase === 'stageclear') &&
            this.state.shakeTimer <= 0 &&
            !this.fx.hasActive()) {
          return;
        }

        this.rafId = window.requestAnimationFrame(tick);
      };
      this.rafId = window.requestAnimationFrame(tick);
    }

    updateAmbient(dt) {
      const s = this.state;
      s.time += dt;
      s.bgScroll += 70 * dt;
      const cy = (this.layout.corridorTop + this.layout.corridorBottom) * 0.5;
      s.plane.x = this.layout.planeX;
      s.plane.y = cy + Math.sin(s.time * 1.45) * 34;
      s.plane.angle = Math.cos(s.time * 1.45) * 0.14;

      s.trailTimer -= dt;
      if (s.trailTimer <= 0) {
        s.trailTimer = 0.04;
        this.fx.pushTrail(s.plane.x - 24, s.plane.y, false);
      }

      this.updateScenery(dt, 1.0);
      this.fx.update(dt, 70);
    }

    updateScenery(dt, speedFactor) {
      const s = this.state;
      const w = this.layout.worldW;
      for (let i = 0; i < s.clouds.length; i++) {
        const c = s.clouds[i];
        c.x -= c.speed * speedFactor * dt;
        if (c.x < -70) {
          c.x = w + rand(40, 140);
          c.y = rand(this.layout.corridorTop + 18, this.layout.corridorBottom - 36);
        }
      }
      for (let i = 0; i < s.doodles.length; i++) {
        const d = s.doodles[i];
        d.x -= d.speed * speedFactor * dt;
        if (d.x < -40) {
          d.x = w + rand(25, 110);
          d.y = rand(this.layout.corridorTop + 26, this.layout.corridorBottom - 26);
        }
      }
    }

    update(dt) {
      if (this.phase === 'menu') {
        this.updateAmbient(dt);
        return;
      }
      if (this.phase === 'paused') {
        return; // Freeze all physics, timers, and animations on pause
      }
      if (this.phase === 'gameover' || this.phase === 'stageclear') {
        // Gentle settle for particles and floating texts after end
        this.state.time += dt;
        if (this.state.shakeTimer > 0) this.state.shakeTimer = Math.max(0, this.state.shakeTimer - dt);
        this.fx.update(dt, 25);
        return;
      }

      // === Active Gameplay ===
      const s = this.state;
      const diff = DIFFICULTIES[this.difficulty];
      const relax = this.mode === 'relax';
      s.time += dt;
      s.elapsed += dt;

      if (s.invulnTimer > 0) s.invulnTimer = Math.max(0, s.invulnTimer - dt);
      if (s.shakeTimer > 0) s.shakeTimer = Math.max(0, s.shakeTimer - dt);

      // Update timed power-ups
      for (let i = 0; i < TIMED_POWERUP_KEYS.length; i++) {
        const key = TIMED_POWERUP_KEYS[i];
        if (s.powerups[key] > 0) {
          s.powerups[key] = Math.max(0, s.powerups[key] - dt);
        }
      }

      // Update streak timer
      if (s.streakTimer > 0) {
        s.streakTimer -= dt;
        if (s.streakTimer <= 0) s.streak = 0;
      }

      // Progressive world speed
      const rawSpeed = Math.min(diff.maxSpeed, diff.baseSpeed + s.elapsed * diff.speedRamp * (relax ? 0.4 : 1));
      const slowFactor = s.powerups.slow > 0 ? 0.55 : 1.0;
      const worldSpeed = rawSpeed * slowFactor;
      s.speed = worldSpeed;
      s.bgScroll += worldSpeed * dt;

      // Distance & score accumulation
      s.distancePx += worldSpeed * dt;
      s.distance = Math.floor(s.distancePx / PIXELS_PER_METER);
      s.lastDistScore = Math.floor(s.distance / SCORE_VALUES.distUnit);
      s.score = s.lastDistScore + s.bonusPoints;

      // Airplane vertical flight physics
      const climbing = this.isClimbing();
      const diving = this.isDiving();
      let ay = diff.gravity;
      if (climbing) {
        ay -= diff.liftAccel;
        this.sound.liftWhoosh();
      }
      if (diving) {
        ay += diff.diveAccel;
      }

      s.plane.vy += ay * dt;
      // Gentle air drag when coasting makes gliding feel crisp and paper-like
      if (!climbing && !diving) {
        s.plane.vy *= Math.pow(0.45, dt);
      }
      s.plane.vy = clamp(s.plane.vy, -diff.maxUpSpeed, diff.maxDownSpeed);
      s.plane.y += s.plane.vy * dt;

      // Keep plane strictly inside visible flight corridor
      const halfH = PLANE_H * 0.5;
      const minY = this.layout.corridorTop + halfH + 2;
      const maxY = this.layout.corridorBottom - halfH - 2;
      if (s.plane.y < minY) {
        s.plane.y = minY;
        if (s.plane.vy < 0) s.plane.vy = 0;
      } else if (s.plane.y > maxY) {
        s.plane.y = maxY;
        if (s.plane.vy > 0) s.plane.vy = 0;
      }

      // Smooth bank/pitch angle based on vertical velocity
      const targetAngle = clamp(s.plane.vy / 580, -0.46, 0.48);
      s.plane.angle = lerp(s.plane.angle, targetAngle, clamp(dt * 12, 0, 1));

      // Trail emission
      s.trailTimer -= dt;
      if (s.trailTimer <= 0) {
        s.trailTimer = 0.032;
        this.fx.pushTrail(s.plane.x - 24, s.plane.y + 1, climbing);
      }

      this.updateScenery(dt, worldSpeed / 120);

      // Obstacle spawning
      s.spawnTimer -= dt;
      if (s.spawnTimer <= 0) {
        const pattern = ObstacleFactory.createPattern(this.layout, diff, this.mode, s.elapsed, s.distance);
        for (let i = 0; i < pattern.obstacles.length; i++) {
          s.obstacles.push(pattern.obstacles[i]);
        }

        // Frequently place stars right along the safe flight path!
        if (Math.random() < 0.78) {
          const arcCount = Math.random() < 0.45 ? 3 : 2;
          CollectibleFactory.spawnArc(
            s.collectibles,
            pattern.spawnX + rand(95, 165),
            pattern.gapY + rand(-24, 24),
            this.layout,
            arcCount
          );
        }

        const paceTighten = Math.min(s.elapsed * 0.011, diff.spawnInterval - diff.minSpawnInterval);
        const nextInterval = (diff.spawnInterval - paceTighten) * (relax ? 1.25 : 1) * (s.powerups.slow > 0 ? 1 / 0.55 : 1);
        s.spawnTimer = Math.max(diff.minSpawnInterval, nextInterval) + rand(-0.08, 0.14);
      }

      // Special item / Power-up spawning
      s.specialTimer -= dt;
      if (s.specialTimer <= 0) {
        s.specialTimer = rand(6.8, 10.5);
        CollectibleFactory.spawnSpecial(
          s.collectibles,
          this.layout.worldW + 60,
          rand(this.layout.corridorTop + 56, this.layout.corridorBottom - 56),
          this.layout
        );
      }

      // Update obstacles & check collisions
      const px = s.plane.x;
      const py = s.plane.y;
      // Forgiving inner plane hitbox (feels great on mobile & desktop!)
      const pHitR = 11.5;

      for (let i = s.obstacles.length - 1; i >= 0; i--) {
        const o = s.obstacles[i];
        if (o.type === 'book') {
          if (!o.falling) {
            o.warningTimer -= dt;
            if (o.warningTimer <= 0) {
              o.falling = true;
              o.vy = 110 * slowFactor;
            }
          } else {
            o.x -= worldSpeed * 0.42 * dt;
            o.vy += 420 * slowFactor * dt;
            o.y += o.vy * dt;
          }
          if (o.y > this.layout.corridorBottom + 120 || o.x + o.w < -80) {
            s.obstacles.splice(i, 1);
            continue;
          }
        } else {
          const extra = o.type === 'paperball' ? o.vxExtra * slowFactor : 0;
          o.x -= (worldSpeed + extra) * dt;

          if (o.type === 'paperball') {
            o.rot += o.rotSpeed * dt;
            o.y = o.baseY + Math.sin(s.time * o.waveFreq + o.phase) * o.vyWave;
            o.y = clamp(o.y, this.layout.corridorTop + o.r + 8, this.layout.corridorBottom - o.r - 8);
          } else if (o.moving) {
            const offset = Math.sin(s.time * o.freq + o.phase) * o.amp;
            if (o.type === 'pencil' && o.side === 'top') {
              o.h = Math.max(24, o.baseH + offset);
            } else if (o.type === 'pencil' && o.side === 'bottom') {
              o.y = o.baseY + offset;
              o.h = Math.max(24, this.layout.corridorBottom - o.y);
            } else {
              o.y = clamp(o.baseY + offset, this.layout.corridorTop + 8, this.layout.corridorBottom - o.h - 8);
            }
          }

          if (o.x + (o.w || o.r * 2) < -90) {
            s.obstacles.splice(i, 1);
            continue;
          }
        }

        // Collision check (only when not invulnerable)
        if (s.invulnTimer <= 0) {
          let hit = false;
          if (o.type === 'paperball') {
            const dx = px - o.x;
            const dy = py - o.y;
            const sumR = pHitR + o.r * 0.82;
            hit = (dx * dx + dy * dy) <= sumR * sumR;
          } else if (o.type === 'book' && !o.falling) {
            hit = false;
          } else {
            const pad = o.type === 'pencil' ? 4 : 3;
            hit = circleIntersectsRect(px, py, pHitR, o.x + pad, o.y + pad, Math.max(4, o.w - pad * 2), Math.max(4, o.h - pad * 2));
          }

          if (hit) {
            this.handleCollision(o);
            if (this.phase !== 'playing') return;
          }
        }
      }

      // Update collectibles & pickups
      const magnetActive = s.powerups.magnet > 0;
      const doubleActive = s.powerups.double > 0;
      for (let i = s.collectibles.length - 1; i >= 0; i--) {
        const item = s.collectibles[i];
        item.x -= worldSpeed * dt;

        // Magnet pull
        if (magnetActive && item.kind !== 'powerup') {
          const dx = px - item.x;
          const dy = py - item.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < 220 * 220 && distSq > 1) {
            const d = Math.sqrt(distSq);
            const pull = 460 * dt;
            item.x += (dx / d) * pull;
            item.y += (dy / d) * pull;
          }
        }

        if (item.x < -50) {
          s.collectibles.splice(i, 1);
          continue;
        }

        const dx = px - item.x;
        const dy = py - item.y;
        const pickupR = item.r + 22;
        if (dx * dx + dy * dy <= pickupR * pickupR) {
          this.collectItem(item, doubleActive);
          s.collectibles.splice(i, 1);
        }
      }

      // Update Challenge Mode win condition
      if (this.mode === 'challenge' && s.distance >= this.challengeGoalDist && s.stars >= this.challengeGoalStars) {
        this.completeChallengeStage();
        return;
      }

      this.fx.update(dt, worldSpeed);
      this.ui.updateHUD(this);
    }

    collectItem(item, doubleActive) {
      const s = this.state;
      const mult = doubleActive ? 2 : 1;

      if (item.kind === 'silver' || item.kind === 'gold') {
        const isGold = item.kind === 'gold';
        const pts = (isGold ? SCORE_VALUES.goldStar : SCORE_VALUES.silverStar) * mult;
        s.bonusPoints += pts;
        s.stars += 1;
        s.streak += 1;
        s.streakTimer = STREAK_WINDOW;

        this.fx.starBurst(item.x, item.y, isGold);
        this.fx.spawnText(item.x, item.y - 10, `+${pts}`, isGold ? '#d49400' : '#2f80ed', isGold ? 18 : 15);
        this.sound.star(isGold, s.streak);

        // Streak bonus every 5 stars
        if (s.streak > 0 && s.streak % 5 === 0) {
          const sb = SCORE_VALUES.streakBonus * mult;
          s.bonusPoints += sb;
          this.fx.spawnText(s.plane.x + 12, s.plane.y - 30, `STREAK +${sb}!`, '#e4572e', 18);
          this.sound.bonusToken();
        }
      } else if (item.kind === 'token') {
        const pts = SCORE_VALUES.bonusToken * mult;
        s.bonusPoints += pts;
        this.fx.burst(item.x, item.y, 12, ['#e4572e', '#f4b400', '#ffffff'], 70, 190, 'star', '#1d2b53');
        this.fx.spawnText(item.x, item.y - 12, `A+  +${pts}`, '#e4572e', 20);
        this.sound.bonusToken();
      } else if (item.kind === 'powerup') {
        const cfg = POWERUP_CONFIG[item.powerup];
        s.bonusPoints += 15;
        if (cfg.oneHit) {
          s.powerups.shield = 1;
        } else {
          s.powerups[cfg.id] = cfg.duration;
        }
        this.fx.burst(item.x, item.y, 14, [cfg.color, '#ffffff', '#f4b400'], 60, 185, 'circle', '#1d2b53');
        this.fx.spawnText(item.x, item.y - 12, `${cfg.label}!`, cfg.color, 18);
        this.sound.powerUp();
        this.ui.announce(`${cfg.label} activated`);
      }

      s.score = s.lastDistScore + s.bonusPoints;
    }

    handleCollision(obstacle) {
      const s = this.state;

      // 1. Shield absorbs the hit cleanly
      if (s.powerups.shield > 0) {
        s.powerups.shield = 0;
        s.invulnTimer = 1.4;
        s.shakeTimer = 0.22;
        s.shakeIntensity = 6;
        this.fx.burst(s.plane.x, s.plane.y, 14, ['#2f80ed', '#e3f0ff', '#ffffff'], 70, 210, 'paper', '#1d2b53');
        this.fx.spawnText(s.plane.x, s.plane.y - 26, 'SHIELDED!', '#2f80ed', 18);
        this.sound.shieldBlock();
        this.ui.announce('Shield blocked collision');
        return;
      }

      // 2. Relax Mode: soft bounce, no game over
      if (this.mode === 'relax') {
        s.invulnTimer = 0.9;
        s.plane.vy = s.plane.y > (this.layout.corridorTop + this.layout.corridorBottom) * 0.5 ? -220 : 140;
        this.fx.paperPuff(s.plane.x, s.plane.y);
        this.fx.spawnText(s.plane.x, s.plane.y - 24, 'BOOP!', '#229963', 16);
        this.sound.bounceSoft();
        return;
      }

      // 3. Challenge Mode: limited hits (3 hearts)
      if (this.mode === 'challenge' && this.challengeLives > 1) {
        this.challengeLives -= 1;
        s.invulnTimer = 1.6;
        s.shakeTimer = 0.28;
        s.shakeIntensity = 8;
        s.streak = 0;
        const center = obstacle.type === 'paperball' ? obstacle.y : obstacle.y + (obstacle.h || 0) * 0.5;
        s.plane.vy = s.plane.y <= center ? -240 : 190;
        this.fx.crashBurst(s.plane.x, s.plane.y);
        this.fx.spawnText(s.plane.x, s.plane.y - 26, '-1 HIT', '#d9384e', 18);
        this.sound.crash();
        this.ui.updateHUD(this);
        this.ui.announce(`Hit! ${this.challengeLives} hits remaining.`);
        return;
      }

      // 4. Game Over
      if (this.mode === 'challenge') this.challengeLives = 0;
      this.endRun();
    }

    recordStatsAndBest(stageCleared) {
      const s = this.state;
      const isNew = Storage.setBest(this.mode, this.difficulty, s.score);
      s.isNewRecord = isNew;
      Storage.data.stats.totalFlights += 1;
      Storage.data.stats.totalDistance += s.distance;
      Storage.data.stats.totalStars += s.stars;
      if (stageCleared) Storage.data.stats.challengesCleared += 1;
      Storage.save();
    }

    completeChallengeStage() {
      const s = this.state;
      const bonus = SCORE_VALUES.challengeStageBonus * this.challengeStage;
      s.bonusPoints += bonus;
      s.score = s.lastDistScore + s.bonusPoints;
      this.phase = 'stageclear';
      this.clearInputs();

      this.fx.burst(s.plane.x, s.plane.y, 26, ['#f4b400', '#229963', '#2f80ed', '#e4572e', '#ffffff'], 90, 290, 'star', '#1d2b53');
      this.sound.stageClear();
      this.recordStatsAndBest(true);
      this.ui.showStageClear(this, bonus);
      this.ui.announce(`Stage ${this.challengeStage} cleared! Score ${s.score}.`);
    }

    endRun() {
      const s = this.state;
      this.phase = 'gameover';
      this.clearInputs();
      s.shakeTimer = 0.32;
      s.shakeIntensity = 11;
      this.fx.crashBurst(s.plane.x, s.plane.y);
      this.sound.crash();
      this.sound.gameOver();
      this.recordStatsAndBest(false);
      this.ui.showGameOver(this);
      this.ui.announce(`Game over. Final score ${s.score}.`);
    }
  }

  /* ==========================================================================
     10. UI CONTROLLER & INPUT MANAGER
     ========================================================================== */
  class UIController {
    constructor() {
      this.el = {
        canvas: document.getElementById('game-canvas'),
        sr: document.getElementById('sr-announcer'),
        menuScreen: document.getElementById('menu-screen'),
        menuBestValue: document.getElementById('menu-best-value'),
        modeOptions: document.getElementById('mode-options'),
        difficultyOptions: document.getElementById('difficulty-options'),
        btnPlay: document.getElementById('btn-play'),
        btnPlayLabel: document.getElementById('btn-play-label'),
        btnHowToPlay: document.getElementById('btn-how-to-play'),
        btnBestScores: document.getElementById('btn-best-scores'),
        btnMenuSound: document.getElementById('btn-menu-sound'),
        chkTouchControls: document.getElementById('chk-touch-controls'),

        hud: document.getElementById('hud'),
        hudScore: document.getElementById('hud-score'),
        hudDistance: document.getElementById('hud-distance'),
        hudStars: document.getElementById('hud-stars'),
        btnHudSound: document.getElementById('btn-hud-sound'),
        btnPause: document.getElementById('btn-pause'),
        challengeBar: document.getElementById('challenge-bar'),
        challengeStageLabel: document.getElementById('challenge-stage-label'),
        challengeDistText: document.getElementById('challenge-dist-text'),
        challengeDistFill: document.getElementById('challenge-dist-fill'),
        challengeStarText: document.getElementById('challenge-star-text'),
        challengeStarFill: document.getElementById('challenge-star-fill'),
        challengeLives: document.getElementById('challenge-lives'),
        relaxBadge: document.getElementById('relax-badge'),
        streakBadge: document.getElementById('streak-badge'),
        streakCount: document.getElementById('streak-count'),
        activePowerups: document.getElementById('active-powerups'),
        flightHint: document.getElementById('flight-hint'),
        touchPad: document.getElementById('touch-pad'),
        btnTouchUp: document.getElementById('btn-touch-up'),
        btnTouchDown: document.getElementById('btn-touch-down'),

        pauseModal: document.getElementById('pause-modal'),
        pauseMeta: document.getElementById('pause-meta'),
        btnResume: document.getElementById('btn-resume'),
        btnPauseRestart: document.getElementById('btn-pause-restart'),
        btnPauseMenu: document.getElementById('btn-pause-menu'),
        btnPauseSound: document.getElementById('btn-pause-sound'),
        btnPauseTouch: document.getElementById('btn-pause-touch'),
        pauseTouchLabel: document.getElementById('pause-touch-label'),

        gameoverModal: document.getElementById('gameover-modal'),
        newRecordRibbon: document.getElementById('new-record-ribbon'),
        gameoverEmoji: document.getElementById('gameover-emoji'),
        gameoverTitle: document.getElementById('gameover-title'),
        gameoverSubtitle: document.getElementById('gameover-subtitle'),
        resScore: document.getElementById('res-score'),
        resDistance: document.getElementById('res-distance'),
        resStars: document.getElementById('res-stars'),
        resBest: document.getElementById('res-best'),
        resBonusNote: document.getElementById('res-bonus-note'),
        btnNextStage: document.getElementById('btn-next-stage'),
        btnNextStageLabel: document.getElementById('btn-next-stage-label'),
        btnPlayAgain: document.getElementById('btn-play-again'),
        btnPlayAgainLabel: document.getElementById('btn-play-again-label'),
        btnGameoverMenu: document.getElementById('btn-gameover-menu'),

        helpModal: document.getElementById('help-modal'),
        scoresModal: document.getElementById('scores-modal'),
        scoresTableBody: document.getElementById('scores-table-body'),
        statFlights: document.getElementById('stat-flights'),
        statDist: document.getElementById('stat-dist'),
        statStars: document.getElementById('stat-stars'),
        statCleared: document.getElementById('stat-cleared'),
        btnResetScores: document.getElementById('btn-reset-scores')
      };

      this.engine = null;
      this.hintTimeout = null;
      this.hintHideTimeout = null;
      this.activeCanvasPointerId = null;
      this.touchPointerResets = [];
      this._fallbackLastFocus = null;
      this.puEls = {};
      this.lastHudScore = -1;
      this.lastHudDist = -1;
      this.lastHudStars = -1;
      this.lastChallengeStage = -1;
      this.lastChallengeDistText = '';
      this.lastChallengeDistWidth = '';
      this.lastChallengeStarText = '';
      this.lastChallengeStarWidth = '';
      this.lastChallengeLives = '';
      this.lastStreak = -1;
    }

    trapModal(modalEl, initialFocus, onEscape) {
      if (!modalEl) return;
      if (window.GPG && window.GPG.a11y && typeof window.GPG.a11y.trapFocus === 'function') {
        window.GPG.a11y.trapFocus(modalEl, {
          initialFocus: initialFocus || undefined,
          onEscape: onEscape || undefined
        });
        return;
      }
      this._fallbackLastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const target = initialFocus || modalEl.querySelector('button:not([disabled]):not(.hidden), [href], [tabindex="0"]');
      if (target && typeof target.focus === 'function') {
        try {
          target.focus({ preventScroll: true });
        } catch {
          target.focus();
        }
      }
    }

    releaseModalFocus() {
      if (window.GPG && window.GPG.a11y && typeof window.GPG.a11y.releaseFocus === 'function') {
        window.GPG.a11y.releaseFocus();
        return;
      }
      const restore = this._fallbackLastFocus;
      this._fallbackLastFocus = null;
      if (restore && restore.isConnected && typeof restore.focus === 'function') {
        try {
          restore.focus({ preventScroll: true });
        } catch {
          restore.focus();
        }
      }
    }

    closeInfoModal(modalEl) {
      if (!modalEl || modalEl.classList.contains('hidden')) return;
      modalEl.classList.add('hidden');
      this.releaseModalFocus();
    }

    setupRovingGroupFallback(container, itemSelector) {
      if (!container) return;
      container.addEventListener('keydown', (e) => {
        const keys = ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'Home', 'End'];
        if (keys.indexOf(e.key) === -1) return;
        const items = Array.prototype.slice.call(container.querySelectorAll(itemSelector)).filter((el) => !el.disabled);
        if (!items.length) return;
        const curIdx = items.indexOf(document.activeElement);
        if (curIdx === -1) return;
        e.preventDefault();
        let nextIdx = curIdx;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') nextIdx = (curIdx + 1) % items.length;
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') nextIdx = (curIdx - 1 + items.length) % items.length;
        else if (e.key === 'Home') nextIdx = 0;
        else if (e.key === 'End') nextIdx = items.length - 1;
        items.forEach((el, idx) => el.setAttribute('tabindex', idx === nextIdx ? '0' : '-1'));
        const target = items[nextIdx];
        target.focus();
        target.click();
      });
    }

    bind(engine) {
      this.engine = engine;
      this.syncMenuSelections();
      this.syncSoundButtons();
      this.syncTouchToggle();

      // Menu radio selectors
      this.el.modeOptions.addEventListener('click', (e) => {
        const chip = e.target.closest('[data-mode]');
        if (!chip) return;
        engine.sound.click();
        engine.mode = chip.dataset.mode;
        Storage.data.selectedMode = engine.mode;
        Storage.save();
        this.syncMenuSelections();
      });

      this.el.difficultyOptions.addEventListener('click', (e) => {
        const chip = e.target.closest('[data-difficulty]');
        if (!chip) return;
        engine.sound.click();
        engine.difficulty = chip.dataset.difficulty;
        Storage.data.selectedDifficulty = engine.difficulty;
        Storage.save();
        this.syncMenuSelections();
      });

      // Roving tabindex arrow-key navigation for radiogroups
      if (window.GPG && window.GPG.a11y && typeof window.GPG.a11y.setupRovingGroup === 'function') {
        window.GPG.a11y.setupRovingGroup(this.el.modeOptions, '[data-mode]', { activeAttr: 'aria-checked' });
        window.GPG.a11y.setupRovingGroup(this.el.difficultyOptions, '[data-difficulty]', { activeAttr: 'aria-checked' });
      } else {
        this.setupRovingGroupFallback(this.el.modeOptions, '[data-mode]');
        this.setupRovingGroupFallback(this.el.difficultyOptions, '[data-difficulty]');
      }

      // Primary actions
      this.el.btnPlay.addEventListener('click', () => {
        engine.sound.click();
        engine.startFlight(false);
      });

      this.el.btnHowToPlay.addEventListener('click', () => {
        engine.sound.click();
        this.el.helpModal.classList.remove('hidden');
        this.trapModal(
          this.el.helpModal,
          this.el.helpModal.querySelector('[data-close-modal="help-modal"]'),
          () => this.closeInfoModal(this.el.helpModal)
        );
      });

      this.el.btnBestScores.addEventListener('click', () => {
        engine.sound.click();
        this.populateScoresModal();
        this.el.scoresModal.classList.remove('hidden');
        this.trapModal(
          this.el.scoresModal,
          this.el.scoresModal.querySelector('[data-close-modal="scores-modal"]'),
          () => this.closeInfoModal(this.el.scoresModal)
        );
      });

      this.el.btnResetScores.addEventListener('click', () => {
        engine.sound.click();
        if (window.confirm('Clear all saved best scores and flight statistics?')) {
          Storage.resetAll();
          this.populateScoresModal();
          this.syncMenuSelections();
        }
      });

      // Close modal buttons
      document.querySelectorAll('[data-close-modal]').forEach((btn) => {
        btn.addEventListener('click', () => {
          engine.sound.click();
          const target = document.getElementById(btn.dataset.closeModal);
          this.closeInfoModal(target);
        });
      });

      // Sound toggles
      const toggleSound = () => {
        const next = !Storage.data.soundOn;
        Storage.data.soundOn = next;
        Storage.save();
        engine.sound.setEnabled(next);
        if (next) engine.sound.click();
        this.syncSoundButtons();
      };
      this.el.btnMenuSound.addEventListener('click', toggleSound);
      this.el.btnHudSound.addEventListener('click', toggleSound);
      this.el.btnPauseSound.addEventListener('click', toggleSound);

      // Touch controls toggles
      this.el.chkTouchControls.addEventListener('change', () => {
        engine.sound.click();
        Storage.data.showTouchControls = this.el.chkTouchControls.checked;
        Storage.save();
        this.syncTouchToggle();
      });

      this.el.btnPauseTouch.addEventListener('click', () => {
        engine.sound.click();
        Storage.data.showTouchControls = !Storage.data.showTouchControls;
        Storage.save();
        this.syncTouchToggle();
      });

      // Pause & Game Over actions
      this.el.btnPause.addEventListener('click', () => {
        engine.sound.click();
        engine.pause();
      });
      this.el.btnResume.addEventListener('click', () => {
        engine.sound.click();
        engine.resume();
      });
      this.el.btnPauseRestart.addEventListener('click', () => {
        engine.sound.click();
        this.el.pauseModal.classList.add('hidden');
        this.releaseModalFocus();
        engine.startFlight(this.engine.mode === 'challenge');
      });
      this.el.btnPauseMenu.addEventListener('click', () => {
        engine.sound.click();
        engine.returnToMenu();
      });

      this.el.btnNextStage.addEventListener('click', () => {
        engine.sound.click();
        this.el.gameoverModal.classList.add('hidden');
        this.releaseModalFocus();
        engine.nextChallengeStage();
      });
      this.el.btnPlayAgain.addEventListener('click', () => {
        engine.sound.click();
        this.el.gameoverModal.classList.add('hidden');
        this.releaseModalFocus();
        engine.startFlight(this.engine.mode === 'challenge' && this.engine.phase === 'stageclear');
      });
      this.el.btnGameoverMenu.addEventListener('click', () => {
        engine.sound.click();
        engine.returnToMenu();
      });

      // Canvas pointer controls (touch hold & mouse click hold anywhere on canvas)
      this.el.canvas.addEventListener('pointerdown', (e) => {
        if (engine.phase !== 'playing') return;
        if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
        if (this.activeCanvasPointerId !== null) return;
        e.preventDefault();
        this.activeCanvasPointerId = e.pointerId;
        engine.sound.unlock();
        engine.registerInteraction();
        engine.input.pointerUp = true;
      });
      const releasePointer = (e) => {
        if (this.activeCanvasPointerId === null) return;
        if (e && e.pointerId !== this.activeCanvasPointerId) return;
        this.activeCanvasPointerId = null;
        engine.input.pointerUp = false;
      };
      window.addEventListener('pointerup', releasePointer);
      window.addEventListener('pointercancel', releasePointer);

      // Optional on-screen Up / Down button bindings
      const bindHoldBtn = (btn, field) => {
        let btnPointerId = null;
        this.touchPointerResets.push(() => { btnPointerId = null; });
        btn.addEventListener('pointerdown', (e) => {
          if (engine.phase !== 'playing') return;
          if (btnPointerId !== null) return;
          e.preventDefault();
          e.stopPropagation();
          btnPointerId = e.pointerId;
          try {
            if (btn.setPointerCapture) btn.setPointerCapture(e.pointerId);
          } catch {
            // Ignore if pointer capture is unsupported or already lost
          }
          engine.sound.unlock();
          engine.registerInteraction();
          engine.input[field] = true;
          btn.classList.add('active');
        });
        const release = (e) => {
          if (btnPointerId === null) return;
          if (e && e.pointerId !== btnPointerId) return;
          if (e) e.stopPropagation();
          btnPointerId = null;
          engine.input[field] = false;
          btn.classList.remove('active');
        };
        btn.addEventListener('pointerup', release);
        btn.addEventListener('pointercancel', release);
        btn.addEventListener('lostpointercapture', release);
      };
      bindHoldBtn(this.el.btnTouchUp, 'btnUp');
      bindHoldBtn(this.el.btnTouchDown, 'btnDown');

      // Keyboard controls
      window.addEventListener('keydown', (e) => {
        const code = e.code;
        if (engine.phase === 'playing') {
          if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') {
            e.preventDefault();
            engine.sound.unlock();
            engine.registerInteraction();
            engine.input.keyUp = true;
          } else if (code === 'ArrowDown' || code === 'KeyS') {
            e.preventDefault();
            engine.registerInteraction();
            engine.input.keyDown = true;
          } else if (code === 'KeyP' || code === 'Escape') {
            if (e.repeat) return;
            e.preventDefault();
            engine.pause();
          } else if (code === 'KeyM') {
            if (e.repeat) return;
            toggleSound();
          }
        } else if (engine.phase === 'paused') {
          if (code === 'KeyP' || code === 'Escape' || code === 'Space') {
            if (e.repeat) return;
            e.preventDefault();
            engine.resume();
          } else if (code === 'KeyM') {
            if (e.repeat) return;
            toggleSound();
          }
        } else if (code === 'Escape') {
          if (e.repeat) return;
          // Close open info modals on menu
          this.closeInfoModal(this.el.helpModal);
          this.closeInfoModal(this.el.scoresModal);
        }
      }, { passive: false });

      window.addEventListener('keyup', (e) => {
        const code = e.code;
        if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') {
          engine.input.keyUp = false;
        } else if (code === 'ArrowDown' || code === 'KeyS') {
          engine.input.keyDown = false;
        }
      });

      // Clear stuck inputs when window loses focus
      window.addEventListener('blur', () => {
        engine.clearInputs();
      });

      // Auto-pause, suspend audio, and stop rAF when tab/app goes into background
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          engine.sound.suspend();
          engine.stopLoop();
          if (engine.phase === 'playing') {
            engine.pause();
          }
        } else if (engine.phase !== 'paused') {
          engine.startLoop();
        }
      });

      // Resize & orientation changes without resetting active flight
      let resizeRaf = null;
      const onResize = () => {
        if (resizeRaf) return;
        resizeRaf = window.requestAnimationFrame(() => {
          resizeRaf = null;
          engine.handleResize();
        });
      };
      window.addEventListener('resize', onResize);
      window.addEventListener('orientationchange', onResize);

      // Clicking outside info modals closes them
      [this.el.helpModal, this.el.scoresModal].forEach((backdrop) => {
        backdrop.addEventListener('click', (e) => {
          if (e.target === backdrop) this.closeInfoModal(backdrop);
        });
      });
    }

    syncMenuSelections() {
      const { mode, difficulty } = this.engine;
      this.el.modeOptions.querySelectorAll('[data-mode]').forEach((btn) => {
        const active = btn.dataset.mode === mode;
        btn.setAttribute('aria-checked', String(active));
        btn.setAttribute('tabindex', active ? '0' : '-1');
      });
      this.el.difficultyOptions.querySelectorAll('[data-difficulty]').forEach((btn) => {
        const active = btn.dataset.difficulty === difficulty;
        btn.setAttribute('aria-checked', String(active));
        btn.setAttribute('tabindex', active ? '0' : '-1');
      });
      this.el.menuBestValue.textContent = String(Storage.getBest(mode, difficulty));
      this.el.btnPlayLabel.textContent = mode === 'challenge'
        ? 'Start Challenge'
        : mode === 'relax' ? 'Relax & Fly' : 'Play Flight';
    }

    syncSoundButtons() {
      const on = Storage.data.soundOn;
      const icon = on ? '🔊' : '🔇';
      const label = on ? 'Sound ON' : 'Sound OFF';
      [this.el.btnMenuSound, this.el.btnHudSound, this.el.btnPauseSound].forEach((btn) => {
        btn.setAttribute('aria-pressed', String(on));
        const ic = btn.querySelector('.sound-icon');
        const lb = btn.querySelector('.sound-label');
        if (ic) ic.textContent = icon;
        if (lb) lb.textContent = label;
      });
    }

    syncTouchToggle() {
      const on = Storage.data.showTouchControls;
      this.el.chkTouchControls.checked = on;
      this.el.btnPauseTouch.setAttribute('aria-pressed', String(on));
      this.el.pauseTouchLabel.textContent = `On-screen Buttons: ${on ? 'ON' : 'OFF'}`;
      this.el.touchPad.classList.toggle('hidden', !on);
    }

    clearTouchActiveStates() {
      this.activeCanvasPointerId = null;
      for (let i = 0; i < this.touchPointerResets.length; i++) {
        this.touchPointerResets[i]();
      }
      this.el.btnTouchUp.classList.remove('active');
      this.el.btnTouchDown.classList.remove('active');
    }

    announce(msg) {
      if (!this.el.sr) return;
      if (window.GPG && window.GPG.a11y && typeof window.GPG.a11y.announce === 'function') {
        window.GPG.a11y.announce(this.el.sr, msg);
      } else {
        this.el.sr.textContent = msg;
      }
    }

    clearHintTimers() {
      if (this.hintTimeout) {
        window.clearTimeout(this.hintTimeout);
        this.hintTimeout = null;
      }
      if (this.hintHideTimeout) {
        window.clearTimeout(this.hintHideTimeout);
        this.hintHideTimeout = null;
      }
    }

    showMenu(engine) {
      this.clearHintTimers();
      this.releaseModalFocus();
      document.body.classList.remove('in-game');
      this.el.menuScreen.classList.remove('hidden');
      this.el.hud.classList.add('hidden');
      this.el.pauseModal.classList.add('hidden');
      this.el.gameoverModal.classList.add('hidden');
      this.syncMenuSelections();
      engine.handleResize();
      if (this.el.btnPlay && typeof this.el.btnPlay.focus === 'function') {
        try { this.el.btnPlay.focus({ preventScroll: true }); } catch { this.el.btnPlay.focus(); }
      }
    }

    showGameplay(engine) {
      document.body.classList.add('in-game');
      this.el.menuScreen.classList.add('hidden');
      this.el.pauseModal.classList.add('hidden');
      this.el.gameoverModal.classList.add('hidden');
      this.el.hud.classList.remove('hidden');

      this.el.challengeBar.classList.toggle('hidden', engine.mode !== 'challenge');
      this.el.relaxBadge.classList.toggle('hidden', engine.mode !== 'relax');
      this.el.streakBadge.classList.add('hidden');
      this.el.activePowerups.innerHTML = '';
      this.puEls = {};
      this.syncTouchToggle();

      // Show brief flight hint
      this.clearHintTimers();
      this.el.flightHint.classList.remove('hidden', 'fade-out');
      this.hintTimeout = window.setTimeout(() => this.hideFlightHint(), 5200);

      this.lastHudScore = -1;
      this.lastHudDist = -1;
      this.lastHudStars = -1;
      this.lastChallengeStage = -1;
      this.lastChallengeDistText = '';
      this.lastChallengeDistWidth = '';
      this.lastChallengeStarText = '';
      this.lastChallengeStarWidth = '';
      this.lastChallengeLives = '';
      this.lastStreak = -1;
      this.updateHUD(engine);
    }

    hideFlightHint() {
      this.el.flightHint.classList.add('fade-out');
      if (this.hintHideTimeout) window.clearTimeout(this.hintHideTimeout);
      this.hintHideTimeout = window.setTimeout(() => {
        this.hintHideTimeout = null;
        if (this.el.flightHint.classList.contains('fade-out')) {
          this.el.flightHint.classList.add('hidden');
        }
      }, 420);
    }

    showPause(engine) {
      this.el.pauseMeta.textContent = `${MODES[engine.mode].label} · ${DIFFICULTIES[engine.difficulty].label}`;
      this.el.pauseModal.classList.remove('hidden');
      this.trapModal(this.el.pauseModal, this.el.btnResume, () => engine.resume());
    }

    hidePause() {
      this.el.pauseModal.classList.add('hidden');
      this.releaseModalFocus();
    }

    updateHUD(engine) {
      const s = engine.state;
      if (s.score !== this.lastHudScore) {
        this.el.hudScore.textContent = String(s.score);
        this.lastHudScore = s.score;
      }
      if (s.distance !== this.lastHudDist) {
        this.el.hudDistance.textContent = String(s.distance);
        this.lastHudDist = s.distance;
      }
      if (s.stars !== this.lastHudStars) {
        this.el.hudStars.textContent = String(s.stars);
        this.lastHudStars = s.stars;
      }

      // Challenge goals (dirty-checked)
      if (engine.mode === 'challenge') {
        if (engine.challengeStage !== this.lastChallengeStage) {
          this.el.challengeStageLabel.textContent = `Stage ${engine.challengeStage}`;
          this.lastChallengeStage = engine.challengeStage;
        }
        const dGoal = engine.challengeGoalDist;
        const sGoal = engine.challengeGoalStars;
        const distText = `${Math.min(s.distance, dGoal)}/${dGoal}m`;
        if (distText !== this.lastChallengeDistText) {
          this.el.challengeDistText.textContent = distText;
          this.lastChallengeDistText = distText;
        }
        const distWidth = `${Math.round(clamp((s.distance / dGoal) * 100, 0, 100) * 10) / 10}%`;
        if (distWidth !== this.lastChallengeDistWidth) {
          this.el.challengeDistFill.style.width = distWidth;
          this.lastChallengeDistWidth = distWidth;
        }
        const starText = `${Math.min(s.stars, sGoal)}/${sGoal}`;
        if (starText !== this.lastChallengeStarText) {
          this.el.challengeStarText.textContent = starText;
          this.lastChallengeStarText = starText;
        }
        const starWidth = `${Math.round(clamp((s.stars / sGoal) * 100, 0, 100) * 10) / 10}%`;
        if (starWidth !== this.lastChallengeStarWidth) {
          this.el.challengeStarFill.style.width = starWidth;
          this.lastChallengeStarWidth = starWidth;
        }
        const livesText = '♥'.repeat(engine.challengeLives) + '♡'.repeat(Math.max(0, 3 - engine.challengeLives));
        if (livesText !== this.lastChallengeLives) {
          this.el.challengeLives.textContent = livesText;
          this.lastChallengeLives = livesText;
        }
      }

      // Streak badge (dirty-checked)
      const activeStreak = s.streak >= 3 ? s.streak : 0;
      if (activeStreak !== this.lastStreak) {
        this.lastStreak = activeStreak;
        if (activeStreak > 0) {
          this.el.streakBadge.classList.remove('hidden');
          this.el.streakCount.textContent = String(activeStreak);
        } else {
          this.el.streakBadge.classList.add('hidden');
        }
      }

      // Active power-up pills (hoisted keys & cached fill element)
      for (let i = 0; i < ALL_POWERUP_KEYS.length; i++) {
        const id = ALL_POWERUP_KEYS[i];
        const val = s.powerups[id];
        const cfg = POWERUP_CONFIG[id];
        if (val > 0) {
          let entry = this.puEls[id];
          if (!entry) {
            const chip = document.createElement('div');
            chip.className = `pu-chip ${id}`;
            chip.innerHTML = `<span aria-hidden="true">${cfg.icon}</span><span>${cfg.label}</span><div class="pu-timer-track"><div class="pu-timer-fill"></div></div>`;
            this.el.activePowerups.appendChild(chip);
            entry = { chip, fill: chip.querySelector('.pu-timer-fill'), lastWidth: '' };
            this.puEls[id] = entry;
          }
          const nextWidth = cfg.oneHit
            ? '100%'
            : `${Math.round(clamp((val / cfg.duration) * 100, 0, 100) * 10) / 10}%`;
          if (nextWidth !== entry.lastWidth) {
            entry.fill.style.width = nextWidth;
            entry.lastWidth = nextWidth;
          }
        } else if (this.puEls[id]) {
          this.puEls[id].chip.remove();
          delete this.puEls[id];
        }
      }
    }

    showGameOver(engine) {
      const s = engine.state;
      const best = Storage.getBest(engine.mode, engine.difficulty);
      this.el.newRecordRibbon.classList.toggle('hidden', !s.isNewRecord);
      this.el.gameoverEmoji.textContent = s.isNewRecord ? '🏆' : '✈️';
      this.el.gameoverTitle.textContent = 'Game Over';
      this.el.gameoverSubtitle.textContent = `${MODES[engine.mode].label} · ${DIFFICULTIES[engine.difficulty].label}`;
      this.el.resScore.textContent = String(s.score);
      this.el.resDistance.textContent = `${s.distance}m`;
      this.el.resStars.textContent = String(s.stars);
      this.el.resBest.textContent = String(best);
      this.el.resBonusNote.classList.add('hidden');
      this.el.btnNextStage.classList.add('hidden');
      this.el.btnPlayAgainLabel.textContent = 'Play Again';
      this.el.gameoverModal.classList.remove('hidden');
      this.trapModal(this.el.gameoverModal, this.el.btnPlayAgain);
    }

    showStageClear(engine, bonus) {
      const s = engine.state;
      const best = Storage.getBest(engine.mode, engine.difficulty);
      this.el.newRecordRibbon.classList.toggle('hidden', !s.isNewRecord);
      this.el.gameoverEmoji.textContent = '🎉';
      this.el.gameoverTitle.textContent = `Stage ${engine.challengeStage} Cleared!`;
      this.el.gameoverSubtitle.textContent = `Objective complete on ${DIFFICULTIES[engine.difficulty].label}!`;
      this.el.resScore.textContent = String(s.score);
      this.el.resDistance.textContent = `${s.distance}m`;
      this.el.resStars.textContent = String(s.stars);
      this.el.resBest.textContent = String(best);
      this.el.resBonusNote.textContent = `Challenge Completion Bonus: +${bonus} points!`;
      this.el.resBonusNote.classList.remove('hidden');
      this.el.btnNextStageLabel.textContent = `Next Stage (${engine.challengeStage + 1})`;
      this.el.btnNextStage.classList.remove('hidden');
      this.el.btnPlayAgainLabel.textContent = 'Replay Stage';
      this.el.gameoverModal.classList.remove('hidden');
      this.trapModal(this.el.gameoverModal, this.el.btnNextStage);
    }

    populateScoresModal() {
      const stats = Storage.data.stats;
      this.el.statFlights.textContent = String(stats.totalFlights);
      this.el.statDist.textContent = `${stats.totalDistance}m`;
      this.el.statStars.textContent = String(stats.totalStars);
      this.el.statCleared.textContent = String(stats.challengesCleared);

      const tbody = this.el.scoresTableBody;
      tbody.innerHTML = '';
      for (const diffId of ['beginner', 'normal', 'hard', 'extreme']) {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td>${DIFFICULTIES[diffId].label}</td>
          <td>${Storage.getBest('classic', diffId)}</td>
          <td>${Storage.getBest('challenge', diffId)}</td>
          <td>${Storage.getBest('relax', diffId)}</td>
        `;
        tbody.appendChild(tr);
      }
    }
  }

  /* ==========================================================================
     11. BOOTSTRAP
     ========================================================================== */
  function init() {
    Storage.load();
    const ui = new UIController();
    const engine = new GameEngine(ui.el.canvas, ui);
    ui.bind(engine);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
