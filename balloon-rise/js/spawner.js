/* ============================================================================
   Balloon Rise — Fair Obstacle, Collectible & Event Spawner
   Guarantees a navigable gap on every row and 100% safety in Relaxed Mode.
   ============================================================================ */
(function (root) {
  "use strict";

  const D = root.BalloonData;

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function createObstacle(type, x, y, w, h, extra) {
    const isBreakable = D.ALL_BREAKABLES.includes(type);
    const isDanger = D.ALL_DANGERS.includes(type);
    const isMoving = D.ALL_MOVING.includes(type) || type === "bird";
    return Object.assign(
      {
        id: Math.random().toString(36).slice(2, 10),
        type,
        x,
        y,
        w,
        h,
        vx: 0,
        vy: 0,
        angle: 0,
        rotSpeed: 0,
        phase: Math.random() * Math.PI * 2,
        baseX: x,
        ampX: 0,
        freq: 1.4,
        category: isBreakable ? "breakable" : isDanger ? "danger" : "moving",
        broken: false,
        hitCooldown: 0,
        slowFactor: type === "moving_cloud" ? 0.55 : 0,
        bounceAway: type === "floating_rock" || type === "moving_platform",
        hp: 1
      },
      extra || {}
    );
  }

  function obstacleSize(type) {
    switch (type) {
      case "wooden_box":      return { w: 56, h: 48 };
      case "glass_block":     return { w: 62, h: 38 };
      case "ice_block":       return { w: 60, h: 42 };
      case "paper_wall":      return { w: 96, h: 24 };
      case "bubble_wall":     return { w: 56, h: 56 };
      case "thin_branch":     return { w: 100, h: 18 };
      case "spikes":          return { w: 64, h: 32 };
      case "thorny_branch":   return { w: 96, h: 24 };
      case "cactus":          return { w: 46, h: 64 };
      case "bird":            return { w: 54, h: 34 };
      case "rotating_blade":  return { w: 58, h: 58 };
      case "fire_ball":       return { w: 46, h: 46 };
      case "lightning_cloud": return { w: 88, h: 54 };
      case "moving_cloud":    return { w: 102, h: 44 };
      case "windmill":        return { w: 84, h: 84 };
      case "moving_platform": return { w: 86, h: 24 };
      case "floating_rock":   return { w: 58, h: 46 };
      default:                return { w: 56, h: 40 };
    }
  }

  function createItem(kind, x, y, extra) {
    return Object.assign(
      {
        id: Math.random().toString(36).slice(2, 10),
        kind,
        x,
        y,
        r: kind === "coin" ? 13 : kind === "star" ? 16 : 20,
        collected: false,
        phase: Math.random() * Math.PI * 2,
        vx: 0,
        vy: 0
      },
      extra || {}
    );
  }

  const POWERUP_KEYS = [
    "speed_boost",
    "super_speed",
    "shield",
    "golden_shield",
    "rainbow_star",
    "magnet",
    "slow_motion",
    "double_coins",
    "ghost",
    "wings"
  ];

  function createRowSpawner(ctx) {
    const safeGap = Math.max(115, Math.min(180, ctx.worldW * 0.24));

    function makeSafeGapCenter(prevGapX) {
      const margin = safeGap * 0.65;
      const minX = margin;
      const maxX = Math.max(margin + 10, ctx.worldW - margin);
      if (typeof prevGapX !== "number") return rand(minX, maxX);
      // Keep consecutive gaps reachable smoothly
      const maxStep = Math.min(260, ctx.worldW * 0.45);
      const lo = Math.max(minX, prevGapX - maxStep);
      const hi = Math.min(maxX, prevGapX + maxStep);
      return rand(lo, hi);
    }

    function pickObstacleForMode(mode, levelCfg, heightM, challengeCfg) {
      if (mode === "relaxed") {
        // ZERO dangerous obstacles ever in Relaxed Mode!
        const safePool = [...D.ALL_BREAKABLES, "moving_cloud"];
        return pick(safePool);
      }

      if (mode === "challenge" && challengeCfg) {
        if (challengeCfg.pattern === "breakable_field") {
          return Math.random() < 0.85 ? pick(D.ALL_BREAKABLES) : "moving_cloud";
        }
        if (challengeCfg.pattern === "blades") {
          return Math.random() < 0.62 ? pick(["rotating_blade", "bird", "spikes"]) : pick(D.ALL_BREAKABLES);
        }
        if (challengeCfg.pattern === "storm") {
          return Math.random() < 0.55 ? pick(["lightning_cloud", "moving_cloud", "floating_rock"]) : pick(D.ALL_BREAKABLES);
        }
        if (challengeCfg.pattern === "precision") {
          return Math.random() < 0.58 ? pick(["spikes", "thorny_branch", "cactus", "bird"]) : pick(D.ALL_BREAKABLES);
        }
        return Math.random() < 0.4 ? pick(["spikes", "bird", "rotating_blade"]) : pick(D.ALL_BREAKABLES);
      }

      if (mode === "endless") {
        const diff = Math.min(1, heightM / 2200);
        const r = Math.random();
        if (r < 0.44 - diff * 0.14) return pick(D.ALL_BREAKABLES);
        if (r < 0.66 - diff * 0.08) return pick(D.ALL_MOVING);
        // Gradually unlock dangerous types with height
        const pool = ["spikes"];
        if (heightM >= 60) pool.push("cactus");
        if (heightM >= 140) pool.push("thorny_branch");
        if (heightM >= 220) pool.push("bird");
        if (heightM >= 360) pool.push("rotating_blade");
        if (heightM >= 550) pool.push("fire_ball");
        if (heightM >= 750) pool.push("lightning_cloud");
        return pick(pool);
      }

      // Level Mode
      if (!levelCfg) return pick(D.ALL_BREAKABLES);
      if (levelCfg.isBonus) {
        return pick(["bubble_wall", "paper_wall", "moving_cloud"]);
      }
      const r = Math.random();
      const dangerChance = Math.min(0.48, 0.12 + levelCfg.id * 0.008);
      if (levelCfg.dangers.length > 0 && r < dangerChance) {
        return pick(levelCfg.dangers);
      }
      if (levelCfg.moving.length > 0 && r < dangerChance + 0.25) {
        return pick(levelCfg.moving);
      }
      return pick(levelCfg.breakables);
    }

    function spawnRow(y, state) {
      const { mode, levelCfg, heightM, challengeCfg } = state;
      const obstacles = [];
      const items = [];
      const gapX = makeSafeGapCenter(state.lastGapX);
      state.lastGapX = gapX;
      const gapHalf = mode === "relaxed" ? safeGap * 0.62 : safeGap * 0.5;

      // Determine how many obstacles on this row
      let count = 1;
      if (mode === "relaxed") {
        count = Math.random() < 0.55 ? 1 : 2;
      } else if (mode === "level" && levelCfg) {
        count = levelCfg.isBonus ? 1 : Math.random() < levelCfg.density ? 2 : 1;
        if (levelCfg.id >= 20 && Math.random() < levelCfg.density * 0.4) count = 3;
      } else if (mode === "endless") {
        const diff = Math.min(1, heightM / 2000);
        count = Math.random() < 0.35 + diff * 0.45 ? 2 : 1;
        if (heightM > 400 && Math.random() < diff * 0.45) count = 3;
      } else if (mode === "challenge") {
        count = challengeCfg && challengeCfg.pattern === "coin_lines" ? 1 : (Math.random() < 0.6 ? 2 : 1);
      }

      const maxCols = Math.min(count, Math.max(1, Math.floor((ctx.worldW - 60) / 140)));
      const placed = [];

      for (let i = 0; i < maxCols; i++) {
        const type = pickObstacleForMode(mode, levelCfg, heightM, challengeCfg);
        const sz = obstacleSize(type);
        let placedX = null;

        for (let attempt = 0; attempt < 10; attempt++) {
          const cx = rand(sz.w * 0.5 + 24, ctx.worldW - sz.w * 0.5 - 24);
          // Respect the guaranteed safe gap
          if (Math.abs(cx - gapX) < gapHalf + sz.w * 0.45) continue;
          // Avoid overlapping other obstacles on the same row
          const overlaps = placed.some((p) => Math.abs(p.x - cx) < (p.w + sz.w) * 0.58 + 20);
          if (overlaps) continue;
          placedX = cx;
          break;
        }

        if (placedX === null) continue;
        const extra = {};
        if (type === "rotating_blade" || type === "windmill") {
          extra.rotSpeed = (Math.random() < 0.5 ? -1 : 1) * (type === "windmill" ? 1.45 : 3.2);
        }
        if (type === "bird" || type === "moving_cloud" || type === "moving_platform" || type === "floating_rock") {
          extra.ampX = Math.min(110, ctx.worldW * 0.16);
          extra.freq = type === "bird" ? rand(1.6, 2.3) : rand(0.9, 1.5);
          extra.vx = (Math.random() < 0.5 ? -1 : 1) * (type === "bird" ? 72 : 46);
        }
        const ob = createObstacle(type, placedX, y + rand(-22, 22), sz.w, sz.h, extra);
        placed.push(ob);
        obstacles.push(ob);
      }

      // Spawn a wind tunnel occasionally in higher levels/endless/storm
      const allowWindTunnel = mode !== "relaxed" && (
        (mode === "level" && levelCfg && levelCfg.id >= 12) ||
        (mode === "endless" && heightM >= 220) ||
        (mode === "challenge" && challengeCfg && challengeCfg.pattern === "storm")
      );
      let windZone = null;
      if (allowWindTunnel && Math.random() < 0.1) {
        windZone = {
          y: y - 40,
          h: 190,
          dir: Math.random() < 0.5 ? -1 : 1,
          strength: rand(65, 115)
        };
      }

      // Place generous collectibles along the safe path!
      const coinRoll = Math.random();
      if (mode === "relaxed" || coinRoll < 0.8) {
        const pattern = Math.random();
        const coinCount = (mode === "level" && levelCfg && levelCfg.isBonus) || (challengeCfg && challengeCfg.pattern === "coin_lines")
          ? 5
          : (mode === "relaxed" ? 4 : 3);
        if (pattern < 0.55) {
          // Vertical line of coins
          for (let c = 0; c < coinCount; c++) {
            items.push(createItem("coin", gapX, y + 36 - c * 34));
          }
        } else {
          // Gentle arc of coins
          for (let c = 0; c < coinCount; c++) {
            const t = (c / Math.max(1, coinCount - 1)) - 0.5;
            items.push(createItem("coin", gapX + t * Math.min(110, gapHalf * 1.4), y - Math.cos(t * Math.PI) * 36));
          }
        }
      }

      // Stars
      const starChance = mode === "relaxed" ? 0.42 : (challengeCfg && challengeCfg.pattern === "star_arcs" ? 0.72 : 0.25);
      if (Math.random() < starChance) {
        items.push(createItem("star", Math.max(40, Math.min(ctx.worldW - 40, gapX + rand(-60, 60))), y - rand(30, 80)));
      }

      // Extra Balloon / Heart
      const balloonChance = mode === "relaxed" ? 0.22 : (state.lives < 3 ? 0.14 : 0.08);
      if (Math.random() < balloonChance) {
        const kind = state.lives < 3 && Math.random() < 0.4 ? "heart" : "extra_balloon";
        items.push(createItem(kind, Math.max(44, Math.min(ctx.worldW - 44, gapX + rand(-55, 55))), y - 55));
      }

      // Colour Orb
      const orbChance = mode === "relaxed" ? 0.25 : (challengeCfg && challengeCfg.pattern === "rainbow_rush" ? 0.55 : 0.11);
      if (Math.random() < orbChance) {
        const orbColour = pick(D.COLOUR_ORBS);
        items.push(createItem("colour_orb", rand(54, ctx.worldW - 54), y - rand(20, 70), { colourData: orbColour, r: 19 }));
      }

      // Power-ups
      const powerChance = mode === "relaxed" ? 0.26 : (challengeCfg && challengeCfg.pattern === "boost_run" ? 0.48 : 0.16);
      if (Math.random() < powerChance) {
        let pKey = pick(POWERUP_KEYS);
        if (challengeCfg && challengeCfg.pattern === "boost_run") {
          pKey = Math.random() < 0.7 ? pick(["speed_boost", "super_speed"]) : pKey;
        }
        items.push(createItem(pKey, rand(54, ctx.worldW - 54), y - rand(45, 95), { r: 22 }));
      }

      // Special events: Treasure Balloon, Mystery Box, Golden Balloon Event!
      if (Math.random() < (mode === "relaxed" ? 0.09 : 0.055)) {
        const special = pick(["treasure_balloon", "mystery_box", "golden_event"]);
        items.push(createItem(special, Math.max(54, Math.min(ctx.worldW - 54, gapX)), y - 75, { r: 25 }));
      }

      return { obstacles, items, windZone };
    }

    return { spawnRow };
  }

  root.BalloonSpawner = {
    createRowSpawner,
    createObstacle,
    createItem,
    obstacleSize
  };
})(window);
