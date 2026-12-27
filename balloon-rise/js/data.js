/* ============================================================================
   Balloon Rise — Game Data & Definitions
   Zero-dependency static definitions exposed on window.BalloonData.
   ============================================================================ */
(function (root) {
  "use strict";

  const ENVIRONMENTS = [
    {
      id: "countryside",
      name: "Green Countryside",
      emoji: "🌿",
      unlockCost: 0,
      unlockLevel: 1,
      skyTop: "#38bdf8",
      skyMid: "#93e5fe",
      skyBottom: "#e6f9d8",
      sunColor: "#fef08a",
      sunGlow: "rgba(254, 240, 138, 0.45)",
      cloudColor: "#ffffff",
      farColor: "#86efac",
      midColor: "#4ade80",
      nearColor: "#22c55e",
      groundType: "hills",
      weather: "clear",
      accent: "#16a34a"
    },
    {
      id: "blue_sky",
      name: "Blue Sky & Clouds",
      emoji: "☁️",
      unlockCost: 0,
      unlockLevel: 4,
      skyTop: "#1d4ed8",
      skyMid: "#38bdf8",
      skyBottom: "#e0f2fe",
      sunColor: "#fffbeb",
      sunGlow: "rgba(255, 251, 235, 0.5)",
      cloudColor: "#f8fafc",
      farColor: "#bae6fd",
      midColor: "#e0f2fe",
      nearColor: "#ffffff",
      groundType: "clouds",
      weather: "breeze",
      accent: "#0284c7"
    },
    {
      id: "mountain_valley",
      name: "Mountain Valley",
      emoji: "⛰️",
      unlockCost: 120,
      unlockLevel: 9,
      skyTop: "#0ea5e9",
      skyMid: "#7dd3fc",
      skyBottom: "#fde68a",
      sunColor: "#fef08a",
      sunGlow: "rgba(253, 224, 71, 0.4)",
      cloudColor: "#fff7ed",
      farColor: "#64748b",
      midColor: "#475569",
      nearColor: "#15803d",
      groundType: "mountains",
      weather: "clear",
      accent: "#475569"
    },
    {
      id: "sunset",
      name: "Sunset Sky",
      emoji: "🌅",
      unlockCost: 180,
      unlockLevel: 14,
      skyTop: "#6d28d9",
      skyMid: "#f97316",
      skyBottom: "#fde047",
      sunColor: "#fef9c3",
      sunGlow: "rgba(251, 146, 60, 0.55)",
      cloudColor: "#fed7aa",
      farColor: "#9a3412",
      midColor: "#c2410c",
      nearColor: "#431407",
      groundType: "hills",
      weather: "wind",
      accent: "#ea580c"
    },
    {
      id: "night_sky",
      name: "Night Sky & Stars",
      emoji: "🌙",
      unlockCost: 240,
      unlockLevel: 20,
      skyTop: "#0f172a",
      skyMid: "#1e1b4b",
      skyBottom: "#312e81",
      sunColor: "#f8fafc",
      sunGlow: "rgba(226, 232, 240, 0.35)",
      cloudColor: "#475569",
      farColor: "#1e293b",
      midColor: "#334155",
      nearColor: "#0f172a",
      groundType: "mountains",
      weather: "stars",
      isNight: true,
      accent: "#6366f1"
    },
    {
      id: "rainbow_world",
      name: "Rainbow World",
      emoji: "🌈",
      unlockCost: 300,
      unlockLevel: 26,
      skyTop: "#f472b6",
      skyMid: "#a78bfa",
      skyBottom: "#67e8f9",
      sunColor: "#fef08a",
      sunGlow: "rgba(255, 255, 255, 0.45)",
      cloudColor: "#fdf4ff",
      farColor: "#f9a8d4",
      midColor: "#c4b5fd",
      nearColor: "#99f6e4",
      groundType: "rainbow",
      weather: "sparkles",
      accent: "#ec4899"
    },
    {
      id: "snowy_mountains",
      name: "Snowy Mountains",
      emoji: "❄️",
      unlockCost: 360,
      unlockLevel: 31,
      skyTop: "#334155",
      skyMid: "#94a3b8",
      skyBottom: "#f1f5f9",
      sunColor: "#f8fafc",
      sunGlow: "rgba(241, 245, 249, 0.5)",
      cloudColor: "#f8fafc",
      farColor: "#cbd5e1",
      midColor: "#e2e8f0",
      nearColor: "#f8fafc",
      groundType: "snow_peaks",
      weather: "snow",
      accent: "#0ea5e9"
    },
    {
      id: "candy_world",
      name: "Fantasy Candy World",
      emoji: "🍭",
      unlockCost: 450,
      unlockLevel: 37,
      skyTop: "#f9a8d4",
      skyMid: "#fde68a",
      skyBottom: "#fce7f3",
      sunColor: "#ffffff",
      sunGlow: "rgba(253, 186, 116, 0.45)",
      cloudColor: "#fff1f2",
      farColor: "#f472b6",
      midColor: "#c084fc",
      nearColor: "#34d399",
      groundType: "candy",
      weather: "sparkles",
      accent: "#f43f5e"
    },
    {
      id: "space",
      name: "Space Environment",
      emoji: "🚀",
      unlockCost: 550,
      unlockLevel: 43,
      skyTop: "#020617",
      skyMid: "#0f172a",
      skyBottom: "#1e1b4b",
      sunColor: "#38bdf8",
      sunGlow: "rgba(56, 189, 248, 0.35)",
      cloudColor: "#6366f1",
      farColor: "#312e81",
      midColor: "#4c1d95",
      nearColor: "#0f172a",
      groundType: "space",
      weather: "stars",
      isNight: true,
      isSpace: true,
      accent: "#8b5cf6"
    },
    {
      id: "underwater",
      name: "Underwater Fantasy",
      emoji: "🐠",
      unlockCost: 650,
      unlockLevel: 47,
      skyTop: "#0369a1",
      skyMid: "#0284c7",
      skyBottom: "#0891b2",
      sunColor: "#a5f3fc",
      sunGlow: "rgba(165, 243, 252, 0.35)",
      cloudColor: "rgba(165, 243, 252, 0.35)",
      farColor: "#0e7490",
      midColor: "#0f766e",
      nearColor: "#115e59",
      groundType: "coral",
      weather: "bubbles",
      isUnderwater: true,
      accent: "#06b6d4"
    }
  ];

  const SKINS = [
    { id: "red", name: "Classic Red", cost: 0, primary: "#f43f5e", secondary: "#be123c", highlight: "#fda4af", pattern: "solid" },
    { id: "blue", name: "Sky Blue", cost: 50, primary: "#38bdf8", secondary: "#0284c7", highlight: "#bae6fd", pattern: "solid" },
    { id: "yellow", name: "Sunny Yellow", cost: 60, primary: "#facc15", secondary: "#ca8a04", highlight: "#fef08a", pattern: "solid" },
    { id: "green", name: "Meadow Green", cost: 70, primary: "#4ade80", secondary: "#15803d", highlight: "#bbf7d0", pattern: "solid" },
    { id: "pink", name: "Berry Pink", cost: 90, primary: "#f472b6", secondary: "#be185d", highlight: "#fbcfe8", pattern: "solid" },
    { id: "purple", name: "Grape Purple", cost: 110, primary: "#a78bfa", secondary: "#6d28d9", highlight: "#ddd6fe", pattern: "solid" },
    { id: "rainbow", name: "Rainbow", cost: 220, primary: "#f472b6", secondary: "#38bdf8", highlight: "#ffffff", pattern: "rainbow" },
    { id: "star", name: "Starlight", cost: 260, primary: "#3b82f6", secondary: "#1d4ed8", highlight: "#93c5fd", pattern: "star" },
    { id: "smiley", name: "Happy Smiley", cost: 200, primary: "#fde047", secondary: "#d97706", highlight: "#fef9c3", pattern: "smiley" },
    { id: "bear", name: "Honey Bear", cost: 300, primary: "#d97706", secondary: "#92400e", highlight: "#fde68a", pattern: "animal_bear" },
    { id: "cat", name: "Cute Kitty", cost: 320, primary: "#fb7185", secondary: "#be123c", highlight: "#ffe4e6", pattern: "animal_cat" },
    { id: "panda", name: "Bamboo Panda", cost: 350, primary: "#f8fafc", secondary: "#1e293b", highlight: "#ffffff", pattern: "animal_panda" },
    { id: "bunny", name: "Cloud Bunny", cost: 380, primary: "#e9d5ff", secondary: "#7e22ce", highlight: "#faf5ff", pattern: "animal_bunny" },
    { id: "golden", name: "Royal Golden", cost: 600, primary: "#facc15", secondary: "#b45309", highlight: "#fef9c3", pattern: "golden" }
  ];

  const TRAILS = [
    { id: "none", name: "Classic Air", cost: 0, color: "#ffffff", icon: "💨" },
    { id: "sparkles", name: "Sparkles", cost: 80, color: "#fde047", icon: "✨" },
    { id: "bubbles", name: "Soap Bubbles", cost: 120, color: "#7dd3fc", icon: "🫧" },
    { id: "rainbow", name: "Rainbow Ribbon", cost: 220, color: "#f472b6", icon: "🌈" },
    { id: "stars", name: "Star Dust", cost: 280, color: "#facc15", icon: "⭐" },
    { id: "petals", name: "Flower Petals", cost: 320, color: "#fda4af", icon: "🌸" }
  ];

  const COLOUR_ORBS = [
    { id: "red", name: "Red", primary: "#f43f5e", secondary: "#be123c", highlight: "#fda4af" },
    { id: "blue", name: "Blue", primary: "#38bdf8", secondary: "#0284c7", highlight: "#bae6fd" },
    { id: "green", name: "Green", primary: "#4ade80", secondary: "#15803d", highlight: "#bbf7d0" },
    { id: "yellow", name: "Yellow", primary: "#facc15", secondary: "#ca8a04", highlight: "#fef08a" },
    { id: "pink", name: "Pink", primary: "#f472b6", secondary: "#be185d", highlight: "#fbcfe8" },
    { id: "purple", name: "Purple", primary: "#a78bfa", secondary: "#6d28d9", highlight: "#ddd6fe" },
    { id: "rainbow", name: "Rainbow", primary: "#f472b6", secondary: "#38bdf8", highlight: "#fef08a", isRainbow: true }
  ];

  const POWERUPS = {
    extra_balloon: { id: "extra_balloon", name: "Extra Balloon", icon: "🎈", color: "#f43f5e", duration: 0, storable: false, desc: "+1 Balloon Life (max 10)" },
    speed_boost:   { id: "speed_boost",   name: "Speed Boost",   icon: "⚡", color: "#f59e0b", duration: 5.5, storable: true,  desc: "Faster upward flight" },
    super_speed:   { id: "super_speed",   name: "Super Speed",   icon: "🚀", color: "#ef4444", duration: 4.5, storable: true,  desc: "High-speed rocket flight + invulnerable" },
    shield:        { id: "shield",        name: "Bubble Shield", icon: "🛡️", color: "#38bdf8", duration: 8.0, storable: true,  desc: "Blocks dangerous obstacles" },
    golden_shield: { id: "golden_shield", name: "Golden Shield", icon: "🔰", color: "#facc15", duration: 10.0, storable: true, desc: "Blocks & smashes obstacles" },
    rainbow_star:  { id: "rainbow_star",  name: "Rainbow Star",  icon: "🌟", color: "#ec4899", duration: 7.5, storable: true,  desc: "Temporary rainbow invulnerability" },
    colour_orb:    { id: "colour_orb",    name: "Colour Orb",    icon: "🎨", color: "#a855f7", duration: 0, storable: false, desc: "Changes balloon colour!" },
    magnet:        { id: "magnet",        name: "Coin Magnet",   icon: "🧲", color: "#ef4444", duration: 9.0, storable: true,  desc: "Attracts coins and stars" },
    slow_motion:   { id: "slow_motion",   name: "Slow Motion",   icon: "⏳", color: "#06b6d4", duration: 7.5, storable: true,  desc: "Slows down moving obstacles" },
    double_coins:  { id: "double_coins",  name: "Double Coins",  icon: "💰", color: "#eab308", duration: 10.0, storable: true, desc: "2x coin value!" },
    heart:         { id: "heart",         name: "Heart",         icon: "💖", color: "#fb7185", duration: 0, storable: false, desc: "Restores one lost balloon" },
    ghost:         { id: "ghost",         name: "Ghost Power",   icon: "👻", color: "#c4b5fd", duration: 6.5, storable: true,  desc: "Pass right through obstacles" },
    wings:         { id: "wings",         name: "Angel Wings",   icon: "🪽", color: "#e0f2fe", duration: 9.0, storable: true,  desc: "Smooth stability & gentle wind immunity" }
  };

  const DAILY_REWARDS = [
    { day: 1, coins: 40, label: "40 Coins", icon: "🪙" },
    { day: 2, coins: 65, label: "65 Coins", icon: "🪙" },
    { day: 3, coins: 90, label: "90 Coins", icon: "💰" },
    { day: 4, coins: 120, label: "120 Coins", icon: "🎁" },
    { day: 5, coins: 150, label: "150 Coins", icon: "⭐" },
    { day: 6, coins: 190, label: "190 Coins", icon: "🎈" },
    { day: 7, coins: 300, label: "300 Coins!", icon: "👑" }
  ];

  const ACHIEVEMENTS = [
    { id: "first_flight",     name: "First Flight",       desc: "Reach 100m height",                reward: 30,  icon: "🎈" },
    { id: "sky_explorer",     name: "Sky Explorer",       desc: "Reach 500m in any mode",           reward: 60,  icon: "☁️" },
    { id: "stratosphere",     name: "Cloud Cruiser",      desc: "Reach 1,200m in Endless mode",     reward: 120, icon: "🚀" },
    { id: "coin_starter",     name: "Coin Collector",     desc: "Collect 100 total coins",          reward: 40,  icon: "🪙" },
    { id: "coin_hoarder",     name: "Golden Hoarder",     desc: "Collect 500 total coins",          reward: 100, icon: "💰" },
    { id: "star_chaser",      name: "Star Chaser",        desc: "Collect 25 stars",                 reward: 60,  icon: "⭐" },
    { id: "balloon_friend",   name: "Full Bouquet",       desc: "Hold 10 balloon lives at once",    reward: 100, icon: "🎉" },
    { id: "box_breaker",      name: "Obstacle Smasher",   desc: "Break 30 breakable obstacles",     reward: 50,  icon: "💥" },
    { id: "rainbow_fan",      name: "Colour Splash",      desc: "Collect 10 Colour Orbs",           reward: 50,  icon: "🌈" },
    { id: "power_user",       name: "Power Master",       desc: "Use 20 power-ups",                 reward: 60,  icon: "⚡" },
    { id: "level_5",          name: "Rising Star",        desc: "Complete Level 5",                 reward: 50,  icon: "🏅" },
    { id: "level_15",         name: "Sky Adventurer",     desc: "Complete Level 15",                reward: 90,  icon: "🏆" },
    { id: "level_30",         name: "Cloud Champion",     desc: "Complete Level 30",                reward: 150, icon: "🥇" },
    { id: "level_50",         name: "Balloon Legend",     desc: "Complete Level 50",                reward: 300, icon: "👑" },
    { id: "relaxed_lover",    name: "Zen Floater",        desc: "Reach 300m in Relaxed Mode",       reward: 50,  icon: "🧘" },
    { id: "challenge_winner", name: "Challenger",         desc: "Complete 3 Challenges",            reward: 100, icon: "🎯" },
    { id: "fashionista",      name: "Balloon Collector",  desc: "Unlock 4 balloon skins",           reward: 80,  icon: "🎨" },
    { id: "combo_king",       name: "Combo Streak",       desc: "Reach a x5 collection combo",      reward: 75,  icon: "🔥" }
  ];

  const CHALLENGES = [
    { id: 1, name: "Coin Sprint",        desc: "Collect 25 coins in 45 seconds",                goalType: "coins",    goalTarget: 25, timeLimit: 45, startLives: 3, env: "countryside",     reward: 80,  pattern: "coin_lines" },
    { id: 2, name: "Star Harvest",       desc: "Gather 10 shining stars with 2 balloons",       goalType: "stars",    goalTarget: 10, timeLimit: 55, startLives: 2, env: "blue_sky",        reward: 95,  pattern: "star_arcs" },
    { id: 3, name: "Crate Smasher",      desc: "Break 15 wooden/glass/ice obstacles",           goalType: "breaks",   goalTarget: 15, timeLimit: 50, startLives: 3, env: "mountain_valley", reward: 100, pattern: "breakable_field" },
    { id: 4, name: "One Balloon Flight", desc: "Reach 350m with only 1 balloon!",               goalType: "height",   goalTarget: 350, timeLimit: 60, startLives: 1, env: "sunset",         reward: 120, pattern: "precision" },
    { id: 5, name: "Colour Parade",      desc: "Touch 6 Colour Orbs before time runs out",      goalType: "orbs",     goalTarget: 6,  timeLimit: 50, startLives: 3, env: "rainbow_world",   reward: 110, pattern: "rainbow_rush" },
    { id: 6, name: "Blade Dodger",       desc: "Reach 450m past spinning blades & birds",       goalType: "height",   goalTarget: 450, timeLimit: 65, startLives: 2, env: "night_sky",      reward: 135, pattern: "blades" },
    { id: 7, name: "Storm Escape",       desc: "Reach 420m through strong wind & storms",       goalType: "height",   goalTarget: 420, timeLimit: 60, startLives: 3, env: "snowy_mountains", reward: 130, pattern: "storm" },
    { id: 8, name: "Candy Jackpot",      desc: "Collect 45 coins in 50 seconds",                goalType: "coins",    goalTarget: 45, timeLimit: 50, startLives: 3, env: "candy_world",     reward: 140, pattern: "coin_lines" },
    { id: 9, name: "Bubble Popper",      desc: "Break 25 fragile obstacles in 55 seconds",      goalType: "breaks",   goalTarget: 25, timeLimit: 55, startLives: 3, env: "underwater",      reward: 145, pattern: "breakable_field" },
    { id: 10, name: "Zero-G Stars",      desc: "Gather 16 stars in Space with 2 balloons",      goalType: "stars",    goalTarget: 16, timeLimit: 65, startLives: 2, env: "space",           reward: 165, pattern: "star_arcs" },
    { id: 11, name: "Golden Dash",       desc: "Reach 600m in 55 seconds using boosts",         goalType: "height",   goalTarget: 600, timeLimit: 55, startLives: 3, env: "sunset",         reward: 180, pattern: "boost_run" },
    { id: 12, name: "Grand Sky Master",  desc: "Collect 55 coins & reach 500m with 2 balloons", goalType: "combo_ms", goalTarget: 55, timeLimit: 70, startLives: 2, env: "rainbow_world",   reward: 250, pattern: "precision" }
  ];

  const ALL_BREAKABLES = ["wooden_box", "glass_block", "ice_block", "paper_wall", "bubble_wall", "thin_branch"];
  const ALL_DANGERS = ["spikes", "thorny_branch", "cactus", "bird", "rotating_blade", "fire_ball", "lightning_cloud"];
  const ALL_MOVING = ["moving_cloud", "windmill", "moving_platform", "floating_rock"];

  function envForLevel(num) {
    if (num <= 5)  return "countryside";
    if (num <= 10) return "blue_sky";
    if (num <= 15) return "mountain_valley";
    if (num <= 20) return "sunset";
    if (num <= 25) return "night_sky";
    if (num <= 30) return "rainbow_world";
    if (num <= 35) return "snowy_mountains";
    if (num <= 40) return "candy_world";
    if (num <= 45) return "space";
    return "underwater";
  }

  function buildLevels() {
    const levels = [];
    for (let i = 1; i <= 50; i++) {
      const envId = envForLevel(i);
      const isBonus = i % 10 === 0;
      const targetHeight = Math.round(180 + i * 22 + (i > 25 ? (i - 25) * 14 : 0));
      const baseSpeed = Math.min(205, 118 + i * 1.45);
      const density = Math.min(1.0, 0.34 + i * 0.012);

      // Gradually introduce obstacles so early levels feel super welcoming
      const breakables = ["bubble_wall", "paper_wall"];
      if (i >= 2) breakables.push("wooden_box");
      if (i >= 4) breakables.push("thin_branch");
      if (i >= 7) breakables.push("glass_block");
      if (i >= 11) breakables.push("ice_block");

      const dangers = [];
      if (i >= 2) dangers.push("spikes");
      if (i >= 5) dangers.push("cactus");
      if (i >= 8) dangers.push("thorny_branch");
      if (i >= 12) dangers.push("bird");
      if (i >= 17) dangers.push("rotating_blade");
      if (i >= 23) dangers.push("fire_ball");
      if (i >= 29) dangers.push("lightning_cloud");

      const moving = [];
      if (i >= 3) moving.push("moving_cloud");
      if (i >= 9) moving.push("moving_platform");
      if (i >= 15) moving.push("windmill");
      if (i >= 21) moving.push("floating_rock");

      let weather = "clear";
      if (envId === "snowy_mountains") weather = "snow";
      else if (envId === "night_sky" || envId === "space") weather = "stars";
      else if (envId === "underwater") weather = "bubbles";
      else if (envId === "rainbow_world" || envId === "candy_world") weather = "sparkles";
      else if (i >= 18 && i % 4 === 0) weather = "rain";
      else if (i >= 12 && i % 5 === 0) weather = "wind";

      const checkpoints = [];
      if (targetHeight >= 450) checkpoints.push(Math.round(targetHeight * 0.5));
      if (targetHeight >= 850) {
        checkpoints.length = 0;
        checkpoints.push(Math.round(targetHeight * 0.35), Math.round(targetHeight * 0.7));
      }

      const env = ENVIRONMENTS.find((e) => e.id === envId) || ENVIRONMENTS[0];
      levels.push({
        id: i,
        name: isBonus ? `Bonus Sky ${i}` : `${env.name} ${((i - 1) % 5) + 1}`,
        env: envId,
        isBonus,
        targetHeight,
        baseSpeed,
        density: isBonus ? 0.25 : density,
        breakables,
        dangers: isBonus ? [] : dangers,
        moving,
        weather,
        windStrength: i < 8 ? 0 : Math.min(85, (i - 7) * 2.2),
        checkpoints,
        rewardCoins: isBonus ? 80 + i * 2 : 25 + i * 3,
        starCoins: Math.max(8, Math.round(targetHeight / 32))
      });
    }
    return levels;
  }

  const LEVELS = buildLevels();

  function getEnv(id) {
    return ENVIRONMENTS.find((e) => e.id === id) || ENVIRONMENTS[0];
  }

  function getSkin(id) {
    return SKINS.find((s) => s.id === id) || SKINS[0];
  }

  function getTrail(id) {
    return TRAILS.find((t) => t.id === id) || TRAILS[0];
  }

  function getLevel(id) {
    const idx = Math.max(1, Math.min(LEVELS.length, Math.round(Number(id) || 1))) - 1;
    return LEVELS[idx];
  }

  function getChallenge(id) {
    return CHALLENGES.find((c) => c.id === Number(id)) || CHALLENGES[0];
  }

  /* --------------------------------------------------------------------------
     Advanced Features Data: Evolution, Family, Islands, Companions, Portals,
     Daily Missions
     -------------------------------------------------------------------------- */

  const EVOLUTION_STAGES = [
    { stage: 1, name: "Normal Balloon",    starsRequired: 0,  magnetBonus: 0,   shieldBonus: 0,   rangeBonus: 0,  coinMult: 1.0,  auraColor: null,      trail: null,       icon: "🎈", desc: "Classic joyful balloon" },
    { stage: 2, name: "Shiny Balloon",     starsRequired: 5,  magnetBonus: 20,  shieldBonus: 0.5, rangeBonus: 4,  coinMult: 1.05, auraColor: "#bae6fd", trail: "sparkles", icon: "✨", desc: "+20 magnet, +0.5s shield" },
    { stage: 3, name: "Glowing Balloon",   starsRequired: 14, magnetBonus: 40,  shieldBonus: 1.0, rangeBonus: 8,  coinMult: 1.1,  auraColor: "#fde047", trail: "sparkles", icon: "🌟", desc: "+40 magnet, +1s shield, +10% coins" },
    { stage: 4, name: "Super Balloon",     starsRequired: 28, magnetBonus: 65,  shieldBonus: 1.5, rangeBonus: 12, coinMult: 1.2,  auraColor: "#38bdf8", trail: "bubbles",  icon: "💫", desc: "+65 magnet, +1.5s shield, +20% coins" },
    { stage: 5, name: "Rainbow Balloon",   starsRequired: 48, magnetBonus: 90,  shieldBonus: 2.0, rangeBonus: 16, coinMult: 1.3,  auraColor: "#f472b6", trail: "rainbow",  icon: "🌈", desc: "+90 magnet, +2s shield, +30% coins" },
    { stage: 6, name: "Magical Balloon",   starsRequired: 75, magnetBonus: 120, shieldBonus: 2.5, rangeBonus: 20, coinMult: 1.45, auraColor: "#a78bfa", trail: "stars",    icon: "🔮", desc: "+120 magnet, +2.5s shield, +45% coins" },
    { stage: 7, name: "Legendary Balloon", starsRequired: 110, magnetBonus: 155, shieldBonus: 3.0, rangeBonus: 24, coinMult: 1.6, auraColor: "#facc15", trail: "stars",    icon: "👑", desc: "Ultimate aura, +155 magnet, +3s shield" }
  ];

  const FAMILY_FORMATIONS = [
    { id: "line",   name: "Straight Line",   icon: "┃", desc: "Classic trailing parade" },
    { id: "circle", name: "Circle",          icon: "◎", desc: "Orbits gently around you" },
    { id: "v",      name: "V Formation",     icon: "∨", desc: "Graceful sky-bird flock" },
    { id: "random", name: "Playful Cluster", icon: "✿", desc: "Bouncy drifting bouquet" }
  ];

  const FAMILY_BALLOONS = [
    { id: "red",     name: "Red",     primary: "#f43f5e", secondary: "#be123c", highlight: "#fda4af" },
    { id: "blue",    name: "Blue",    primary: "#38bdf8", secondary: "#0284c7", highlight: "#bae6fd" },
    { id: "yellow",  name: "Yellow",  primary: "#facc15", secondary: "#ca8a04", highlight: "#fef08a" },
    { id: "green",   name: "Green",   primary: "#4ade80", secondary: "#15803d", highlight: "#bbf7d0" },
    { id: "pink",    name: "Pink",    primary: "#f472b6", secondary: "#be185d", highlight: "#fbcfe8" },
    { id: "purple",  name: "Purple",  primary: "#a78bfa", secondary: "#6d28d9", highlight: "#ddd6fe" },
    { id: "golden",  name: "Golden",  primary: "#facc15", secondary: "#b45309", highlight: "#fef9c3" },
    { id: "rainbow", name: "Rainbow", primary: "#f472b6", secondary: "#38bdf8", highlight: "#ffffff", isRainbow: true },
    { id: "bear",    name: "Bear",    primary: "#d97706", secondary: "#92400e", highlight: "#fde68a", emoji: "🐻" },
    { id: "cat",     name: "Kitty",   primary: "#fb7185", secondary: "#be123c", highlight: "#ffe4e6", emoji: "🐱" },
    { id: "panda",   name: "Panda",   primary: "#f8fafc", secondary: "#334155", highlight: "#ffffff", emoji: "🐼" },
    { id: "bunny",   name: "Bunny",   primary: "#e9d5ff", secondary: "#7e22ce", highlight: "#faf5ff", emoji: "🐰" }
  ];

  const SKY_ISLANDS = [
    { id: "green_garden",   name: "Green Garden Island",   emoji: "🏝️", env: "countryside",     hidden: false, event: "coins",    duration: 14, rewardCoins: 45, evoStars: 1, rareItem: "Green Sprout Charm",  color: "#4ade80" },
    { id: "candy_island",   name: "Candy Island",          emoji: "🍭", env: "candy_world",     hidden: false, event: "coins",    duration: 15, rewardCoins: 60, evoStars: 2, rareItem: "Sugar Ribbon",        color: "#f472b6" },
    { id: "treasure_island",name: "Treasure Island",       emoji: "🏴‍☠️", env: "sunset",          hidden: true,  event: "treasure", duration: 15, rewardCoins: 85, evoStars: 2, rareItem: "Sky Compass",         color: "#f59e0b" },
    { id: "rainbow_island", name: "Rainbow Island",        emoji: "🌈", env: "rainbow_world",   hidden: false, event: "stars",    duration: 14, rewardCoins: 55, evoStars: 3, rareItem: "Prism Drop",          color: "#ec4899" },
    { id: "cloud_kingdom",  name: "Cloud Kingdom",         emoji: "🏰", env: "blue_sky",        hidden: true,  event: "cruise",   duration: 13, rewardCoins: 50, evoStars: 2, rareItem: "Royal Cloud Feather", color: "#7dd3fc" },
    { id: "crystal_island", name: "Crystal Island",        emoji: "💎", env: "snowy_mountains", hidden: true,  event: "stars",    duration: 15, rewardCoins: 70, evoStars: 4, rareItem: "Aurora Crystal",      color: "#38bdf8" },
    { id: "golden_island",  name: "Golden Island",         emoji: "👑", env: "sunset",          hidden: true,  event: "treasure", duration: 16, rewardCoins: 110,evoStars: 3, rareItem: "Golden Sun Crest",    color: "#facc15" },
    { id: "magical_forest", name: "Magical Forest Island", emoji: "🧚", env: "night_sky",       hidden: true,  event: "trail",    duration: 15, rewardCoins: 75, evoStars: 3, rareItem: "Fairy Dewdrop",       color: "#a78bfa" }
  ];

  const COMPANIONS = [
    { id: "none",         name: "No Companion",      emoji: "✖️", cost: 0,   ability: "none",       abilityText: "Fly solo",                        orbit: "none",   color: "#94a3b8" },
    { id: "bird",         name: "Little Bird",       emoji: "🐦", cost: 0,   ability: "coin_bonus", abilityText: "+15% coin bonus",                 orbit: "flap",   color: "#38bdf8" },
    { id: "butterfly",    name: "Butterfly",         emoji: "🦋", cost: 90,  ability: "magnet",     abilityText: "+55 collectible attraction",      orbit: "figure8",color: "#f472b6" },
    { id: "baby_dragon",  name: "Baby Dragon",       emoji: "🐉", cost: 180, ability: "shield",     abilityText: "+2s longer protection",           orbit: "side",   color: "#4ade80" },
    { id: "cloud",        name: "Cute Cloud",        emoji: "☁️", cost: 120, ability: "wind",       abilityText: "Reduces wind push by 60%",        orbit: "float",  color: "#e0f2fe" },
    { id: "star",         name: "Little Star",       emoji: "⭐", cost: 200, ability: "evolution",  abilityText: "+1 bonus evo progress every 2nd", orbit: "circle", color: "#fde047" },
    { id: "firefly",      name: "Firefly",           emoji: "✨", cost: 150, ability: "reveal",     abilityText: "Reveals hidden islands brightly", orbit: "zig",    color: "#facc15" },
    { id: "mini_balloon", name: "Mini Air Balloon",  emoji: "🎈", cost: 140, ability: "score",      abilityText: "+15% score bonus",                orbit: "trail",  color: "#fb7185" },
    { id: "teddy",        name: "Flying Teddy",      emoji: "🧸", cost: 240, ability: "score",      abilityText: "+18% cozy score bonus",           orbit: "side",   color: "#d97706" }
  ];

  const PORTALS = [
    { id: "rainbow_portal",  name: "Rainbow Portal",        emoji: "🌈", env: "rainbow_world",   duration: 14, color: "#ec4899", color2: "#38bdf8", safe: true,  bonusType: "stars",    rewardCoins: 45, desc: "Rainbow sky & bonus stars!" },
    { id: "golden_portal",   name: "Golden Portal",         emoji: "🪙", env: "sunset",          duration: 14, color: "#facc15", color2: "#f97316", safe: true,  bonusType: "coins",    rewardCoins: 80, desc: "Shower of extra coins!" },
    { id: "crystal_portal",  name: "Crystal Portal",        emoji: "💎", env: "snowy_mountains", duration: 15, color: "#38bdf8", color2: "#a78bfa", safe: true,  bonusType: "evo",      rewardCoins: 40, desc: "Burst of evolution stars!" },
    { id: "mystery_portal",  name: "Mystery Portal",        emoji: "🔮", env: "space",           duration: 14, color: "#8b5cf6", color2: "#ec4899", safe: true,  bonusType: "mystery",  rewardCoins: 65, desc: "Surprise random rewards!" },
    { id: "speed_portal",    name: "Speed Portal",          emoji: "⚡", env: "blue_sky",        duration: 12, color: "#f59e0b", color2: "#ef4444", safe: true,  bonusType: "speed",    rewardCoins: 55, desc: "High-speed exhilarating flight!" },
    { id: "treasure_portal", name: "Treasure Portal",       emoji: "🎁", env: "candy_world",     duration: 15, color: "#f97316", color2: "#facc15", safe: true,  bonusType: "treasure", rewardCoins: 95, desc: "Treasure boxes everywhere!" },
    { id: "relax_portal",    name: "Relaxing Cloud Portal", emoji: "☁️", env: "blue_sky",        duration: 18, color: "#7dd3fc", color2: "#ffffff", safe: true,  bonusType: "relax",    rewardCoins: 50, desc: "100% safe cloud sanctuary!" }
  ];

  const DAILY_MISSION_POOL = [
    { id: "m_coins",    type: "coins",    target: 50,  label: "Collect 50 coins",           rewardCoins: 45, rewardEvo: 1, icon: "🪙" },
    { id: "m_island",   type: "islands",  target: 1,   label: "Discover 1 sky island",      rewardCoins: 60, rewardEvo: 2, icon: "🏝️" },
    { id: "m_evo",      type: "evoStars", target: 4,   label: "Collect 4 evolution stars",  rewardCoins: 55, rewardEvo: 1, icon: "🌠" },
    { id: "m_fly",      type: "flySec",   target: 120, label: "Fly for 2 minutes",          rewardCoins: 65, rewardEvo: 1, icon: "⏱️" },
    { id: "m_portal",   type: "portals",  target: 1,   label: "Enter a magical portal",     rewardCoins: 50, rewardEvo: 2, icon: "🌀" },
    { id: "m_balloons", type: "balloons", target: 3,   label: "Collect 3 extra balloons",   rewardCoins: 50, rewardEvo: 1, icon: "🎈" }
  ];

  function getEvolutionStage(stars) {
    let cur = EVOLUTION_STAGES[0];
    for (const st of EVOLUTION_STAGES) {
      if (stars >= st.starsRequired) cur = st;
    }
    return cur;
  }

  function getNextEvolutionStage(stars) {
    for (const st of EVOLUTION_STAGES) {
      if (st.starsRequired > stars) return st;
    }
    return null;
  }

  function getCompanion(id) {
    return COMPANIONS.find((c) => c.id === id) || COMPANIONS[0];
  }

  function getIsland(id) {
    return SKY_ISLANDS.find((i) => i.id === id) || SKY_ISLANDS[0];
  }

  function getPortal(id) {
    return PORTALS.find((p) => p.id === id) || PORTALS[0];
  }

  root.BalloonData = {
    ENVIRONMENTS,
    SKINS,
    TRAILS,
    COLOUR_ORBS,
    POWERUPS,
    DAILY_REWARDS,
    ACHIEVEMENTS,
    CHALLENGES,
    LEVELS,
    ALL_BREAKABLES,
    ALL_DANGERS,
    ALL_MOVING,
    EVOLUTION_STAGES,
    FAMILY_FORMATIONS,
    FAMILY_BALLOONS,
    SKY_ISLANDS,
    COMPANIONS,
    PORTALS,
    DAILY_MISSION_POOL,
    MAX_LIVES: 10,
    START_LIVES: 3,
    TOTAL_LEVELS: LEVELS.length,
    getEnv,
    getSkin,
    getTrail,
    getLevel,
    getChallenge,
    getEvolutionStage,
    getNextEvolutionStage,
    getCompanion,
    getIsland,
    getPortal
  };
})(window);
