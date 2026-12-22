/* ============================================================================
   Graph Paper Vehicle Parking — Core Engine, Physics, Levels & UI
   Zero external dependencies · Vanilla ES6+ · HTML5 Canvas + Web Audio API
   ============================================================================ */

(function () {
  "use strict";

  // ==================== CONSTANTS & CONFIGURATION ====================
  const WORLD_W = 1200;
  const WORLD_H = 680;
  const WALL_MARGIN = 18;
  const STORAGE_KEY = "gp_vehicle_parking_v1";
  const MAX_DT = 0.05;
  const PARK_HOLD_REQUIRED = 0.65; // seconds held still inside bay
  const HIT_COOLDOWN = 0.65;       // seconds between counted collisions
  const PX_PER_METER = 18;         // visual scale for telemetry readout

  const DIFFICULTIES = {
    beginner: {
      label: "Beginner",
      bayMargin: 22,       // extra virtual forgiveness in pixels (each side)
      angleTolDeg: 22,     // allowed angle error
      maxParkSpeed: 42,
      speedMult: 0.88,
      timeMult: 1.45,
      extraObstacles: false,
      star3: 880,
      star2: 650,
      hitPenalty: 70
    },
    easy: {
      label: "Easy",
      bayMargin: 14,
      angleTolDeg: 16,
      maxParkSpeed: 34,
      speedMult: 1.0,
      timeMult: 1.2,
      extraObstacles: false,
      star3: 930,
      star2: 700,
      hitPenalty: 100
    },
    medium: {
      label: "Medium",
      bayMargin: 7,
      angleTolDeg: 11,
      maxParkSpeed: 28,
      speedMult: 1.0,
      timeMult: 1.0,
      extraObstacles: true,
      star3: 980,
      star2: 750,
      hitPenalty: 130
    },
    hard: {
      label: "Hard",
      bayMargin: 2,
      angleTolDeg: 7.5,
      maxParkSpeed: 22,
      speedMult: 1.04,
      timeMult: 0.84,
      extraObstacles: true,
      star3: 1040,
      star2: 810,
      hitPenalty: 165
    }
  };

  const COLORS = [
    { id: "blue",   name: "Royal Blue",    hex: "#2f80ed" },
    { id: "red",    name: "Signal Red",    hex: "#e0473a" },
    { id: "green",  name: "Emerald Green", hex: "#229963" },
    { id: "gold",   name: "Amber Gold",    hex: "#e8a317" },
    { id: "orange", name: "Sunset Orange", hex: "#e4572e" },
    { id: "pearl",  name: "Pearl White",   hex: "#e9eff6" },
    { id: "navy",   name: "Slate Navy",    hex: "#32496e" },
    { id: "teal",   name: "Teal Mint",     hex: "#1f9ea8" }
  ];

  const VEHICLES = [
    {
      id: "compact",
      name: "Compact Car",
      shortName: "Compact",
      desc: "Short & nimble with a tight turning radius.",
      length: 76,
      width: 40,
      wheelbase: 48,
      accel: 230,
      revAccel: 170,
      brakeDecel: 390,
      drag: 135,
      maxSpeed: 215,
      maxRevSpeed: 108,
      maxSteer: 0.66,   // rad (~38°)
      steerRate: 2.9,
      shape: "compact",
      stats: { speed: 62, handling: 94, size: 95, braking: 86 }
    },
    {
      id: "sedan",
      name: "Sedan",
      shortName: "Sedan",
      desc: "Smooth and balanced everyday classic.",
      length: 90,
      width: 42,
      wheelbase: 58,
      accel: 245,
      revAccel: 168,
      brakeDecel: 380,
      drag: 128,
      maxSpeed: 238,
      maxRevSpeed: 112,
      maxSteer: 0.60,
      steerRate: 2.65,
      shape: "sedan",
      stats: { speed: 74, handling: 82, size: 78, braking: 82 }
    },
    {
      id: "sports",
      name: "Sports Car",
      shortName: "Sports",
      desc: "Quick acceleration, crisp steering & racing stripes.",
      length: 92,
      width: 44,
      wheelbase: 58,
      accel: 315,
      revAccel: 190,
      brakeDecel: 445,
      drag: 122,
      maxSpeed: 278,
      maxRevSpeed: 122,
      maxSteer: 0.62,
      steerRate: 3.1,
      shape: "sports",
      stats: { speed: 96, handling: 88, size: 75, braking: 95 }
    },
    {
      id: "suv",
      name: "SUV",
      shortName: "SUV",
      desc: "Wide stance, steady inertia & rugged roof rails.",
      length: 96,
      width: 46,
      wheelbase: 62,
      accel: 225,
      revAccel: 158,
      brakeDecel: 365,
      drag: 132,
      maxSpeed: 224,
      maxRevSpeed: 105,
      maxSteer: 0.56,
      steerRate: 2.35,
      shape: "suv",
      stats: { speed: 70, handling: 68, size: 60, braking: 76 }
    },
    {
      id: "hatchback",
      name: "Hatchback",
      shortName: "Hatchback",
      desc: "Versatile short rear makes reverse parking a breeze.",
      length: 80,
      width: 41,
      wheelbase: 51,
      accel: 242,
      revAccel: 180,
      brakeDecel: 400,
      drag: 134,
      maxSpeed: 226,
      maxRevSpeed: 116,
      maxSteer: 0.65,
      steerRate: 2.85,
      shape: "hatchback",
      stats: { speed: 68, handling: 90, size: 88, braking: 88 }
    },
    {
      id: "van",
      name: "Delivery Van",
      shortName: "Van",
      desc: "Long wheelbase & big body — the ultimate parking test.",
      length: 104,
      width: 48,
      wheelbase: 68,
      accel: 205,
      revAccel: 145,
      brakeDecel: 345,
      drag: 138,
      maxSpeed: 206,
      maxRevSpeed: 98,
      maxSteer: 0.54,
      steerRate: 2.15,
      shape: "van",
      stats: { speed: 56, handling: 58, size: 42, braking: 72 }
    }
  ];

  const ENVIRONMENTS = [
    {
      id: "beginner",
      name: "Beginner Parking Lot",
      shortName: "Beginner Lot",
      asphalt: "#45505e",
      asphaltAlt: "#3d4754",
      curb: "#c9d4e0",
      borderBg: "#7fa872",
      stripe: "#f5f8fc",
      accent: "#f4b400",
      laneDash: "rgba(255,255,255,0.45)",
      decor: "trees"
    },
    {
      id: "city",
      name: "City Parking",
      shortName: "City Parking",
      asphalt: "#373f49",
      asphaltAlt: "#2f363f",
      curb: "#bfc6ce",
      borderBg: "#9aa5b1",
      stripe: "#f7c948",
      accent: "#f5f8fc",
      laneDash: "rgba(247,201,72,0.42)",
      decor: "city"
    },
    {
      id: "mall",
      name: "Shopping Mall Parking",
      shortName: "Shopping Mall",
      asphalt: "#414a56",
      asphaltAlt: "#38404b",
      curb: "#d8dee6",
      borderBg: "#c4ceda",
      stripe: "#ffffff",
      accent: "#f59e0b",
      laneDash: "rgba(255,255,255,0.4)",
      decor: "mall"
    },
    {
      id: "office",
      name: "Office Parking",
      shortName: "Office Park",
      asphalt: "#3d4854",
      asphaltAlt: "#343e49",
      curb: "#cdd7e2",
      borderBg: "#6f927a",
      stripe: "#e5f0fb",
      accent: "#38bdf8",
      laneDash: "rgba(229,240,251,0.4)",
      decor: "office"
    },
    {
      id: "advanced",
      name: "Advanced Parking Area",
      shortName: "Advanced Lot",
      asphalt: "#333942",
      asphaltAlt: "#2a3038",
      curb: "#b4bec8",
      borderBg: "#5d6875",
      stripe: "#facc15",
      accent: "#fb7185",
      laneDash: "rgba(250,204,21,0.38)",
      decor: "industrial"
    }
  ];

  // Helper factories for clean, readable level definitions
  const deg = (d) => (d * Math.PI) / 180;
  const pCar = (x, y, angleDeg = -90, color = "#e4572e", kind = "sedan") => ({
    type: "car", x, y, w: kind === "van" ? 96 : kind === "suv" ? 88 : kind === "compact" ? 74 : 84,
    h: kind === "van" ? 44 : kind === "suv" ? 43 : 40, angle: deg(angleDeg), color, kind
  });
  const wall = (x, y, w, h, angleDeg = 0, label = "") => ({
    type: "wall", x, y, w, h, angle: deg(angleDeg), label
  });
  const pillar = (x, y, r = 18) => ({
    type: "pillar", x, y, r
  });
  const cart = (x, y, angleDeg = 0) => ({
    type: "cart", x, y, w: 30, h: 18, angle: deg(angleDeg)
  });
  const barrier = (x, y, w, h = 16, angleDeg = 0) => ({
    type: "barrier", x, y, w, h, angle: deg(angleDeg)
  });
  const planter = (x, y, w, h, angleDeg = 0) => ({
    type: "planter", x, y, w, h, angle: deg(angleDeg)
  });
  const cone = (x, y) => ({
    type: "cone", x, y, r: 10
  });
  const bay = (x, y, angleDeg = -90, dir = "forward", w = 128, h = 72) => ({
    x, y, w, h, angle: deg(angleDeg), dir
  });
  const decoBay = (x, y, w, h, angleDeg = 0) => ({ x, y, w, h, angle: deg(angleDeg) });
  const arrow = (x, y, angleDeg = 0) => ({ x, y, angle: deg(angleDeg) });

  // ==================== 30 HAND-CRAFTED UNIQUE LEVELS ====================
  // Note: world is 1200x680, usable inside walls [18..1182, 18..662].
  // Bay `angle` is the target heading of the car inside the bay:
  //   0 = Right (+X), -90 = Up (-Y), 90 = Down (+Y), 180 = Left (-X)
  // Bay `w` = length along car heading; `h` = width perpendicular to heading.
  // Widest/longest player vehicle is Delivery Van (104 x 48). So bays are >= 118 x 62.

  const LEVELS = [
    // ---------- ENVIRONMENT 1: BEGINNER PARKING LOT (1–6) ----------
    {
      id: 1, env: 0, name: "First Drive", challenge: "Straight Parking",
      objective: "Drive straight forward into the green bay.",
      timeLimit: 45,
      spawn: { x: 220, y: 340, angle: deg(0) },
      target: bay(940, 340, 0, "forward", 136, 76),
      obstacles: [
        pCar(940, 210, 0, "#e4572e", "sedan"),
        pCar(940, 470, 0, "#2f80ed", "compact")
      ],
      hardExtras: [cone(560, 240), cone(560, 440)],
      markings: [decoBay(940, 210, 136, 76, 0), decoBay(940, 470, 136, 76, 0)],
      arrows: [arrow(450, 340, 0), arrow(700, 340, 0)]
    },
    {
      id: 2, env: 0, name: "Right Turn Bay", challenge: "Straight Parking",
      objective: "Turn right into the lower parking space.",
      timeLimit: 48,
      spawn: { x: 180, y: 240, angle: deg(0) },
      target: bay(760, 520, 90, "forward", 132, 74),
      obstacles: [
        pCar(610, 520, 90, "#f4b400", "hatchback"),
        pCar(910, 520, 90, "#229963", "sedan"),
        planter(400, 120, 340, 56)
      ],
      hardExtras: [cone(620, 340)],
      markings: [decoBay(610, 520, 132, 74, 90), decoBay(910, 520, 132, 74, 90)],
      arrows: [arrow(420, 240, 0), arrow(760, 330, 90)]
    },
    {
      id: 3, env: 0, name: "Left Turn Bay", challenge: "Straight Parking",
      objective: "Swing wide and pull forward into the top bay.",
      timeLimit: 48,
      spawn: { x: 180, y: 460, angle: deg(0) },
      target: bay(820, 155, -90, "forward", 132, 74),
      obstacles: [
        pCar(660, 155, -90, "#e4572e", "compact"),
        pCar(980, 155, -90, "#32496e", "suv"),
        planter(420, 560, 320, 54)
      ],
      hardExtras: [cone(520, 320), cone(990, 360)],
      markings: [decoBay(660, 155, 132, 74, -90), decoBay(980, 155, 132, 74, -90)],
      arrows: [arrow(440, 460, 0), arrow(820, 360, -90)]
    },
    {
      id: 4, env: 0, name: "Simple Reverse", challenge: "Reverse Parking",
      objective: "Back your car into the highlighted bay.",
      timeLimit: 52,
      spawn: { x: 840, y: 340, angle: deg(0) },
      target: bay(260, 340, 0, "reverse", 136, 76),
      obstacles: [
        pCar(260, 210, 0, "#2f80ed", "sedan"),
        pCar(260, 470, 0, "#e8a317", "suv")
      ],
      hardExtras: [cone(560, 230), cone(560, 450)],
      markings: [decoBay(260, 210, 136, 76, 0), decoBay(260, 470, 136, 76, 0)],
      arrows: [arrow(590, 340, 180)]
    },
    {
      id: 5, env: 0, name: "Gentle Slalom", challenge: "Obstacle Parking",
      objective: "Weave past the cones and park straight ahead.",
      timeLimit: 55,
      spawn: { x: 140, y: 340, angle: deg(0) },
      target: bay(1040, 340, 0, "forward", 134, 74),
      obstacles: [
        cone(360, 270), cone(360, 410),
        planter(560, 340, 74, 150),
        cone(760, 230), cone(760, 450),
        pCar(1040, 200, 0, "#1f9ea8", "compact"),
        pCar(1040, 480, 0, "#e4572e", "sedan")
      ],
      hardExtras: [cone(450, 140), cone(450, 540)],
      markings: [decoBay(1040, 200, 134, 74, 0), decoBay(1040, 480, 134, 74, 0)],
      arrows: [arrow(300, 340, 0), arrow(780, 340, 0)]
    },
    {
      id: 6, env: 0, name: "Curbside Intro", challenge: "Parallel Parking",
      objective: "Parallel park smoothly between the two cars.",
      timeLimit: 60,
      spawn: { x: 240, y: 340, angle: deg(0) },
      target: bay(680, 150, 0, "either", 162, 74),
      obstacles: [
        pCar(470, 150, 0, "#e4572e", "sedan"),
        pCar(890, 150, 0, "#2f80ed", "sedan"),
        planter(680, 70, 700, 36),
        planter(600, 590, 520, 48)
      ],
      hardExtras: [cone(680, 410)],
      markings: [decoBay(470, 150, 144, 74, 0), decoBay(890, 150, 144, 74, 0)],
      arrows: [arrow(480, 340, 0), arrow(830, 340, 0)]
    },

    // ---------- ENVIRONMENT 2: CITY PARKING (7–12) ----------
    {
      id: 7, env: 1, name: "Avenue Bay", challenge: "Straight Parking",
      objective: "Turn past parked traffic into the open avenue bay.",
      timeLimit: 55,
      spawn: { x: 160, y: 540, angle: deg(0) },
      target: bay(860, 175, -90, "forward", 128, 70),
      obstacles: [
        wall(600, 370, 520, 26),
        pCar(730, 175, -90, "#2f80ed", "sedan"),
        pCar(990, 175, -90, "#e4572e", "suv"),
        pCar(260, 175, -90, "#229963", "compact"),
        pCar(420, 175, -90, "#f4b400", "hatchback")
      ],
      hardExtras: [pillar(1060, 370, 20)],
      markings: [decoBay(730, 175, 128, 70, -90), decoBay(990, 175, 128, 70, -90), decoBay(260, 175, 128, 70, -90)],
      arrows: [arrow(560, 540, 0), arrow(1040, 470, -90), arrow(860, 310, -90)]
    },
    {
      id: 8, env: 1, name: "Downtown Reverse", challenge: "Reverse Parking",
      objective: "Reverse cleanly between the two parked SUVs.",
      timeLimit: 58,
      spawn: { x: 240, y: 310, angle: deg(0) },
      target: bay(680, 525, -90, "reverse", 126, 70),
      obstacles: [
        pCar(560, 525, -90, "#32496e", "suv"),
        pCar(800, 525, -90, "#e0473a", "suv"),
        pCar(320, 525, -90, "#1f9ea8", "compact"),
        wall(600, 110, 880, 28),
        pillar(440, 220, 18),
        pillar(900, 220, 18)
      ],
      hardExtras: [cone(960, 420)],
      markings: [decoBay(560, 525, 126, 70, -90), decoBay(800, 525, 126, 70, -90)],
      arrows: [arrow(520, 310, 0), arrow(830, 310, 0)]
    },
    {
      id: 9, env: 1, name: "Parallel Squeeze", challenge: "Parallel Parking",
      objective: "Fit between the parked city cars along the curb.",
      timeLimit: 62,
      spawn: { x: 180, y: 400, angle: deg(0) },
      target: bay(640, 545, 0, "either", 150, 68),
      obstacles: [
        pCar(455, 545, 0, "#e4572e", "sedan"),
        pCar(825, 545, 0, "#2f80ed", "sedan"),
        wall(600, 622, 980, 26),
        pCar(300, 150, 180, "#229963", "sedan"),
        pCar(540, 150, 180, "#f4b400", "suv"),
        pCar(860, 150, 180, "#32496e", "compact"),
        pillar(1060, 310, 20)
      ],
      hardExtras: [barrier(180, 280, 120, 16)],
      markings: [decoBay(455, 545, 140, 68, 0), decoBay(825, 545, 140, 68, 0)],
      arrows: [arrow(420, 390, 0), arrow(780, 390, 0)]
    },
    {
      id: 10, env: 1, name: "Corner Pillar", challenge: "Tight Parking",
      objective: "Clear the concrete pillar and slide into the corner bay.",
      timeLimit: 60,
      spawn: { x: 200, y: 180, angle: deg(0) },
      target: bay(1030, 520, 0, "forward", 124, 68),
      obstacles: [
        pillar(830, 395, 22),
        wall(520, 360, 440, 26),
        pCar(1030, 390, 0, "#e8a317", "sedan"),
        pCar(560, 560, 0, "#2f80ed", "hatchback"),
        pCar(320, 560, 0, "#1f9ea8", "compact")
      ],
      hardExtras: [pillar(830, 200, 20)],
      markings: [decoBay(1030, 390, 124, 68, 0)],
      arrows: [arrow(560, 180, 0), arrow(960, 250, 90), arrow(700, 520, 0)]
    },
    {
      id: 11, env: 1, name: "Diagonal Curb", challenge: "Angle Parking",
      objective: "Pull smoothly into the 45° diagonal city bay.",
      timeLimit: 58,
      spawn: { x: 180, y: 500, angle: deg(0) },
      target: bay(760, 200, -45, "forward", 130, 68),
      obstacles: [
        pCar(615, 200, -45, "#e4572e", "sedan"),
        pCar(905, 200, -45, "#2f80ed", "suv"),
        pCar(470, 200, -45, "#229963", "compact"),
        wall(600, 600, 620, 24)
      ],
      hardExtras: [cone(350, 390), pillar(1050, 360, 18)],
      markings: [decoBay(615, 200, 130, 68, -45), decoBay(905, 200, 130, 68, -45), decoBay(470, 200, 130, 68, -45)],
      arrows: [arrow(450, 440, 0), arrow(680, 320, -45)]
    },
    {
      id: 12, env: 1, name: "Double Maneuver", challenge: "Multi-Step Parking",
      objective: "Drive around the median, then reverse into the inner bay.",
      timeLimit: 68,
      spawn: { x: 170, y: 540, angle: deg(0) },
      target: bay(270, 185, 0, "reverse", 128, 68),
      obstacles: [
        wall(520, 365, 620, 32),
        pCar(270, 82, 0, "#32496e", "sedan"),
        pCar(270, 288, 0, "#f4b400", "compact"),
        pillar(960, 365, 22),
        pCar(800, 560, 180, "#e0473a", "suv"),
        pCar(580, 560, 180, "#1f9ea8", "hatchback")
      ],
      hardExtras: [barrier(660, 160, 16, 120)],
      markings: [decoBay(270, 82, 128, 68, 0), decoBay(270, 288, 128, 68, 0)],
      arrows: [arrow(460, 500, 0), arrow(1040, 360, -90), arrow(620, 185, 180)]
    },

    // ---------- ENVIRONMENT 3: SHOPPING MALL PARKING (13–18) ----------
    {
      id: 13, env: 2, name: "Cart Corral Alley", challenge: "Obstacle Parking",
      objective: "Dodge stray shopping carts on your way to the front bay.",
      timeLimit: 60,
      spawn: { x: 150, y: 340, angle: deg(0) },
      target: bay(1030, 165, -90, "forward", 128, 70),
      obstacles: [
        cart(370, 280, 18), cart(430, 385, -24),
        cart(640, 230, 42), cart(720, 410, 12),
        cart(840, 310, -35),
        pCar(900, 165, -90, "#2f80ed", "suv"),
        pCar(560, 540, 90, "#e4572e", "sedan"),
        pCar(720, 540, 90, "#f4b400", "compact"),
        wall(600, 50, 1080, 22)
      ],
      hardExtras: [cart(530, 340, 75), cart(960, 450, 20)],
      markings: [decoBay(900, 165, 128, 70, -90), decoBay(560, 540, 128, 70, 90)],
      arrows: [arrow(300, 340, 0), arrow(1030, 340, -90)]
    },
    {
      id: 14, env: 2, name: "Row C Diagonal", challenge: "Angle Parking",
      objective: "Slide forward into the angled mall bay between cars.",
      timeLimit: 58,
      spawn: { x: 200, y: 170, angle: deg(0) },
      target: bay(640, 505, 50, "forward", 128, 68),
      obstacles: [
        pCar(500, 505, 50, "#1f9ea8", "sedan"),
        pCar(780, 505, 50, "#e0473a", "suv"),
        pCar(360, 505, 50, "#32496e", "compact"),
        cart(920, 320, 20),
        pillar(420, 270, 18),
        pillar(840, 270, 18)
      ],
      hardExtras: [cart(580, 315, -18)],
      markings: [decoBay(500, 505, 128, 68, 50), decoBay(780, 505, 128, 68, 50)],
      arrows: [arrow(450, 170, 0), arrow(560, 360, 50)]
    },
    {
      id: 15, env: 2, name: "Pillar Weave", challenge: "Obstacle Parking",
      objective: "Thread past the deck pillars to reach the entrance bay.",
      timeLimit: 62,
      spawn: { x: 140, y: 540, angle: deg(0) },
      target: bay(1040, 150, 0, "forward", 128, 68),
      obstacles: [
        pillar(350, 460, 22), pillar(350, 200, 22),
        pillar(600, 340, 22),
        pillar(840, 460, 22), pillar(840, 200, 22),
        cart(510, 530, 10), cart(690, 160, -25),
        pCar(1040, 280, 0, "#229963", "sedan"),
        pCar(1040, 520, 0, "#f4b400", "suv")
      ],
      hardExtras: [pillar(600, 560, 20), pillar(600, 110, 20)],
      markings: [decoBay(1040, 280, 128, 68, 0), decoBay(1040, 520, 128, 68, 0)],
      arrows: [arrow(250, 540, 0), arrow(490, 340, -35), arrow(860, 150, 0)]
    },
    {
      id: 16, env: 2, name: "Loading Reverse", challenge: "Reverse Parking",
      objective: "Reverse into the loading bay beside the stray carts.",
      timeLimit: 62,
      spawn: { x: 960, y: 340, angle: deg(180) },
      target: bay(220, 175, 90, "reverse", 126, 68),
      obstacles: [
        pCar(355, 175, -90, "#e4572e", "van"),
        pCar(110, 175, -90, "#2f80ed", "compact"),
        cart(580, 290, 30), cart(640, 390, -15),
        pillar(520, 520, 20), pillar(820, 520, 20),
        pCar(680, 540, 0, "#32496e", "sedan")
      ],
      hardExtras: [cart(420, 420, 55)],
      markings: [decoBay(355, 175, 126, 68, -90), decoBay(110, 175, 126, 68, -90)],
      arrows: [arrow(740, 340, 180), arrow(220, 360, -90)]
    },
    {
      id: 17, env: 2, name: "Weekend Rush", challenge: "Tight Parking",
      objective: "Squeeze into the last empty slot in Row B.",
      timeLimit: 65,
      spawn: { x: 160, y: 350, angle: deg(0) },
      target: bay(660, 150, -90, "forward", 122, 66),
      obstacles: [
        pCar(260, 150, -90, "#e0473a", "sedan"),
        pCar(400, 150, -90, "#1f9ea8", "suv"),
        pCar(540, 150, -90, "#f4b400", "compact"),
        pCar(780, 150, -90, "#2f80ed", "sedan"),
        pCar(920, 150, -90, "#229963", "hatchback"),
        pCar(380, 535, 90, "#32496e", "suv"),
        pCar(560, 535, 90, "#e4572e", "sedan"),
        pCar(760, 535, 90, "#f4b400", "compact"),
        pCar(940, 535, 90, "#2f80ed", "van"),
        cart(1040, 340, 15)
      ],
      hardExtras: [cart(480, 390, -25), cart(850, 360, 40)],
      markings: [decoBay(540, 150, 122, 66, -90), decoBay(780, 150, 122, 66, -90)],
      arrows: [arrow(420, 350, 0), arrow(660, 290, -90)]
    },
    {
      id: 18, env: 2, name: "Rooftop Loop", challenge: "Multi-Step Parking",
      objective: "Loop around the ramp wall and reverse into the VIP bay.",
      timeLimit: 72,
      spawn: { x: 160, y: 150, angle: deg(0) },
      target: bay(1030, 530, -90, "reverse", 124, 68),
      obstacles: [
        wall(480, 280, 520, 30),
        wall(760, 480, 30, 240),
        pCar(910, 530, 90, "#e0473a", "suv"),
        pCar(560, 550, 0, "#2f80ed", "sedan"),
        pillar(910, 210, 20),
        cart(320, 480, 20),
        cart(240, 550, -30)
      ],
      hardExtras: [cart(980, 330, 60)],
      markings: [decoBay(910, 530, 124, 68, 90)],
      arrows: [arrow(480, 140, 0), arrow(1040, 240, 90), arrow(1030, 380, 90)]
    },

    // ---------- ENVIRONMENT 4: OFFICE PARKING (19–24) ----------
    {
      id: 19, env: 3, name: "Executive Angle", challenge: "Angle Parking",
      objective: "Enter the crisp 35° angled corporate bay.",
      timeLimit: 58,
      spawn: { x: 170, y: 500, angle: deg(0) },
      target: bay(780, 185, -35, "forward", 126, 66),
      obstacles: [
        pCar(620, 185, -35, "#32496e", "sedan"),
        pCar(940, 185, -35, "#229963", "suv"),
        planter(460, 390, 220, 54),
        planter(980, 440, 160, 54)
      ],
      hardExtras: [pillar(730, 390, 18)],
      markings: [decoBay(620, 185, 126, 66, -35), decoBay(940, 185, 126, 66, -35)],
      arrows: [arrow(460, 520, 0), arrow(680, 300, -35)]
    },
    {
      id: 20, env: 3, name: "Courtyard Turn", challenge: "Multi-Step Parking",
      objective: "Circle the landscaped island and pull into the east bay.",
      timeLimit: 66,
      spawn: { x: 160, y: 520, angle: deg(-90) },
      target: bay(1030, 160, 0, "forward", 126, 66),
      obstacles: [
        planter(600, 340, 360, 190),
        pCar(1030, 290, 0, "#e4572e", "sedan"),
        pCar(1030, 500, 0, "#2f80ed", "suv"),
        pCar(260, 150, 180, "#1f9ea8", "compact"),
        pCar(460, 150, 180, "#e8a317", "hatchback")
      ],
      hardExtras: [barrier(860, 470, 120, 16)],
      markings: [decoBay(1030, 290, 126, 66, 0), decoBay(1030, 500, 126, 66, 0)],
      arrows: [arrow(160, 320, -90), arrow(600, 120, 0), arrow(860, 160, 0)]
    },
    {
      id: 21, env: 3, name: "Visitor Reverse", challenge: "Reverse Parking",
      objective: "Reverse past the parked hatchbacks into Visitor Bay 2.",
      timeLimit: 64,
      spawn: { x: 960, y: 540, angle: deg(180) },
      target: bay(480, 165, 90, "reverse", 124, 66),
      obstacles: [
        pCar(355, 165, -90, "#2f80ed", "hatchback"),
        pCar(605, 165, -90, "#e0473a", "hatchback"),
        pCar(745, 165, -90, "#32496e", "sedan"),
        planter(640, 400, 460, 48),
        pillar(240, 400, 20)
      ],
      hardExtras: [pillar(1010, 400, 20)],
      markings: [decoBay(355, 165, 124, 66, -90), decoBay(605, 165, 124, 66, -90)],
      arrows: [arrow(720, 540, 180), arrow(160, 380, -90), arrow(480, 300, -90)]
    },
    {
      id: 22, env: 3, name: "Compact Slot", challenge: "Tight Parking",
      objective: "Navigate the narrow lane and fit into the framed bay.",
      timeLimit: 65,
      spawn: { x: 150, y: 340, angle: deg(0) },
      target: bay(890, 520, 90, "forward", 120, 64),
      obstacles: [
        wall(520, 230, 540, 26),
        pillar(770, 400, 20),
        pillar(1010, 400, 20),
        pCar(650, 520, 90, "#229963", "sedan"),
        pCar(1010, 520, 90, "#e4572e", "compact"),
        pCar(320, 520, 90, "#32496e", "suv")
      ],
      hardExtras: [barrier(480, 430, 16, 120)],
      markings: [decoBay(650, 520, 120, 64, 90), decoBay(1010, 520, 120, 64, 90)],
      arrows: [arrow(480, 340, 0), arrow(890, 360, 90)]
    },
    {
      id: 23, env: 3, name: "East Wing Parallel", challenge: "Parallel Parking",
      objective: "Parallel park beside the east-wing drop-off island.",
      timeLimit: 66,
      spawn: { x: 160, y: 290, angle: deg(0) },
      target: bay(680, 130, 0, "either", 148, 66),
      obstacles: [
        pCar(498, 130, 0, "#32496e", "sedan"),
        pCar(862, 130, 0, "#e4572e", "suv"),
        planter(680, 520, 640, 82),
        barrier(280, 420, 120, 16),
        barrier(1050, 290, 16, 180)
      ],
      hardExtras: [cone(680, 340)],
      markings: [decoBay(498, 130, 138, 66, 0), decoBay(862, 130, 138, 66, 0)],
      arrows: [arrow(420, 290, 0), arrow(830, 290, 0)]
    },
    {
      id: 24, env: 3, name: "Security Checkpoint", challenge: "Obstacle Parking",
      objective: "Pass the security chicane and park in the Director bay.",
      timeLimit: 68,
      spawn: { x: 140, y: 520, angle: deg(0) },
      target: bay(1040, 155, -90, "forward", 124, 66),
      obstacles: [
        barrier(380, 460, 18, 220),
        barrier(380, 130, 18, 140),
        barrier(670, 220, 18, 220),
        barrier(670, 550, 18, 140),
        planter(900, 470, 180, 56),
        pCar(915, 155, -90, "#2f80ed", "suv")
      ],
      hardExtras: [cone(525, 360), cone(820, 300)],
      markings: [decoBay(915, 155, 124, 66, -90)],
      arrows: [arrow(250, 520, -45), arrow(525, 310, 0), arrow(830, 260, -25)]
    },

    // ---------- ENVIRONMENT 5: ADVANCED PARKING AREA (25–30) ----------
    {
      id: 25, env: 4, name: "Needle Thread", challenge: "Tight Parking",
      objective: "Thread the concrete corridor into the recessed pocket.",
      timeLimit: 68,
      spawn: { x: 150, y: 170, angle: deg(0) },
      target: bay(1025, 515, 0, "forward", 118, 62),
      obstacles: [
        wall(640, 285, 680, 28),
        wall(520, 420, 420, 28),
        wall(1025, 430, 170, 24),
        wall(1025, 600, 170, 24),
        pCar(260, 520, 0, "#e4572e", "suv"),
        pillar(835, 455, 18)
      ],
      hardExtras: [pillar(430, 150, 18)],
      markings: [],
      arrows: [arrow(560, 170, 0), arrow(1040, 260, 90), arrow(700, 520, 0)]
    },
    {
      id: 26, env: 4, name: "Back-In Box", challenge: "Reverse Parking",
      objective: "Make the tight turn and reverse deep between the walls.",
      timeLimit: 72,
      spawn: { x: 180, y: 540, angle: deg(0) },
      target: bay(610, 145, 90, "reverse", 120, 64),
      obstacles: [
        wall(525, 152.5, 26, 185),
        wall(695, 152.5, 26, 185),
        wall(610, 48, 196, 24),
        wall(310, 380, 320, 26),
        wall(910, 380, 320, 26),
        pCar(960, 160, 180, "#32496e", "van")
      ],
      hardExtras: [cone(610, 470)],
      markings: [],
      arrows: [arrow(480, 540, 0), arrow(610, 370, -90)]
    },
    {
      id: 27, env: 4, name: "Diagonal Maze", challenge: "Angle Parking",
      objective: "Weave the opposing pillars into the 45° proving bay.",
      timeLimit: 70,
      spawn: { x: 160, y: 340, angle: deg(0) },
      target: bay(980, 190, -45, "forward", 122, 64),
      obstacles: [
        pillar(350, 220, 22), pillar(350, 460, 22),
        barrier(540, 340, 20, 180, 25),
        pillar(710, 190, 22), pillar(710, 490, 22),
        pCar(840, 190, -45, "#e0473a", "sedan"),
        pCar(1010, 480, 135, "#2f80ed", "suv")
      ],
      hardExtras: [cone(540, 140), cone(540, 540)],
      markings: [decoBay(840, 190, 122, 64, -45)],
      arrows: [arrow(250, 340, 0), arrow(780, 340, -45)]
    },
    {
      id: 28, env: 4, name: "Double Parallel", challenge: "Parallel Parking",
      objective: "Clear the S-bend and parallel park between the vans.",
      timeLimit: 76,
      spawn: { x: 140, y: 540, angle: deg(0) },
      target: bay(740, 135, 0, "either", 142, 64),
      obstacles: [
        wall(370, 390, 340, 26),
        wall(840, 390, 340, 26),
        pCar(562, 135, 0, "#e4572e", "van"),
        pCar(918, 135, 0, "#2f80ed", "van"),
        pillar(1060, 540, 20)
      ],
      hardExtras: [cone(540, 540), barrier(260, 220, 160, 18)],
      markings: [decoBay(562, 135, 132, 64, 0), decoBay(918, 135, 132, 64, 0)],
      arrows: [arrow(480, 540, 0), arrow(605, 340, -90), arrow(740, 265, 0)]
    },
    {
      id: 29, env: 4, name: "Gauntlet Run", challenge: "Obstacle Parking",
      objective: "Pass all narrow gates and park neatly at the far end.",
      timeLimit: 78,
      spawn: { x: 130, y: 170, angle: deg(0) },
      target: bay(1045, 510, 90, "forward", 120, 64),
      obstacles: [
        wall(320, 200, 24, 280),
        wall(520, 480, 24, 280),
        wall(720, 200, 24, 280),
        wall(910, 480, 24, 280),
        pillar(420, 350, 16),
        pillar(815, 350, 16),
        pCar(1045, 175, -90, "#f4b400", "suv")
      ],
      hardExtras: [cone(620, 330), cone(620, 520)],
      markings: [decoBay(1045, 175, 120, 64, -90)],
      arrows: [arrow(220, 350, 90), arrow(420, 520, 0), arrow(620, 220, 0), arrow(820, 170, 0), arrow(1045, 340, 90)]
    },
    {
      id: 30, env: 4, name: "Master Certification", challenge: "Multi-Step Parking",
      objective: "Final test: clear the chicane, hairpin turn & reverse park!",
      timeLimit: 88,
      spawn: { x: 140, y: 550, angle: deg(0) },
      target: bay(200, 155, 0, "reverse", 120, 64),
      obstacles: [
        wall(440, 390, 640, 26),
        wall(640, 210, 26, 200),
        wall(200, 82, 180, 22),
        wall(200, 228, 180, 22),
        pillar(960, 470, 20),
        pCar(880, 150, 180, "#e0473a", "suv"),
        pCar(470, 560, 0, "#2f80ed", "sedan"),
        pCar(720, 560, 0, "#229963", "van"),
        cone(460, 250)
      ],
      hardExtras: [cone(810, 280), barrier(1060, 280, 120, 16)],
      markings: [],
      arrows: [arrow(380, 510, 0), arrow(1060, 420, -90), arrow(780, 150, 180), arrow(430, 155, 180)]
    }
  ];

  // Interactive practice tutorial level
  const TUTORIAL_LEVEL = {
    id: 0, env: 0, name: "Interactive Practice", challenge: "Tutorial",
    objective: "Follow each step to master driving & parking.",
    timeLimit: 0,
    spawn: { x: 220, y: 360, angle: deg(0) },
    target: bay(920, 360, 0, "forward", 156, 86),
    obstacles: [
      cone(560, 170), cone(560, 550)
    ],
    hardExtras: [],
    markings: [decoBay(920, 220, 156, 86, 0), decoBay(920, 500, 156, 86, 0)],
    arrows: [arrow(450, 360, 0), arrow(710, 360, 0)]
  };

  // ==================== DEFAULT STATE & STORAGE ====================
  function defaultSave() {
    return {
      selectedVehicle: "compact",
      selectedColor: "blue",
      difficulty: "easy",
      soundOn: true,
      guideOn: true,
      steerMode: "wheel",       // "wheel" | "buttons"
      steerSensitivity: 1.0,    // 0.5 .. 1.5
      showOnScreenControls: true,
      unlockedLevel: 1,
      levelRecords: {}, // { [levelId]: { stars, bestScore, bestTime, completed } }
      stats: {
        totalPlayed: 0,
        totalCompleted: 0,
        totalCollisions: 0
      }
    };
  }

  function isPlainObject(val) {
    return Boolean(val && typeof val === "object" && !Array.isArray(val));
  }

  function toNonNegInt(val, fallback) {
    const n = Number(val);
    if (!Number.isFinite(n) || n < 0) return fallback;
    return Math.floor(n);
  }

  function loadSave() {
    const def = defaultSave();
    try {
      const storage = window.GPG && window.GPG.storage;
      const raw = storage ? storage.getItem(STORAGE_KEY) : localStorage.getItem(STORAGE_KEY);
      if (!raw) return def;
      const parsed = JSON.parse(raw);
      if (!isPlainObject(parsed)) {
        console.warn("[Vehicle Parking] Save data is not a plain object; using defaults.");
        return def;
      }

      const out = defaultSave();

      if (parsed.selectedVehicle !== undefined) {
        if (VEHICLES.some((v) => v.id === parsed.selectedVehicle)) {
          out.selectedVehicle = parsed.selectedVehicle;
        } else {
          console.warn("[Vehicle Parking] Invalid selectedVehicle in save:", parsed.selectedVehicle);
        }
      }

      if (parsed.selectedColor !== undefined) {
        if (COLORS.some((c) => c.id === parsed.selectedColor)) {
          out.selectedColor = parsed.selectedColor;
        } else {
          console.warn("[Vehicle Parking] Invalid selectedColor in save:", parsed.selectedColor);
        }
      }

      if (parsed.difficulty !== undefined) {
        if (Object.prototype.hasOwnProperty.call(DIFFICULTIES, parsed.difficulty)) {
          out.difficulty = parsed.difficulty;
        } else {
          console.warn("[Vehicle Parking] Invalid difficulty in save:", parsed.difficulty);
        }
      }

      if (parsed.soundOn !== undefined) {
        if (typeof parsed.soundOn === "boolean") out.soundOn = parsed.soundOn;
        else console.warn("[Vehicle Parking] Invalid soundOn in save:", parsed.soundOn);
      }

      if (parsed.guideOn !== undefined) {
        if (typeof parsed.guideOn === "boolean") out.guideOn = parsed.guideOn;
        else console.warn("[Vehicle Parking] Invalid guideOn in save:", parsed.guideOn);
      }

      if (parsed.steerMode !== undefined) {
        if (parsed.steerMode === "wheel" || parsed.steerMode === "buttons") out.steerMode = parsed.steerMode;
        else console.warn("[Vehicle Parking] Invalid steerMode in save:", parsed.steerMode);
      }

      if (parsed.steerSensitivity !== undefined) {
        const s = Number(parsed.steerSensitivity);
        if (Number.isFinite(s)) out.steerSensitivity = Math.max(0.5, Math.min(1.5, Math.round(s * 20) / 20));
        else console.warn("[Vehicle Parking] Invalid steerSensitivity in save:", parsed.steerSensitivity);
      }

      if (parsed.showOnScreenControls !== undefined) {
        if (typeof parsed.showOnScreenControls === "boolean") out.showOnScreenControls = parsed.showOnScreenControls;
        else console.warn("[Vehicle Parking] Invalid showOnScreenControls in save:", parsed.showOnScreenControls);
      }

      if (parsed.unlockedLevel !== undefined) {
        const ul = Number(parsed.unlockedLevel);
        if (Number.isFinite(ul)) {
          out.unlockedLevel = Math.max(1, Math.min(LEVELS.length, Math.floor(ul)));
        } else {
          console.warn("[Vehicle Parking] Invalid unlockedLevel in save:", parsed.unlockedLevel);
        }
      }

      if (parsed.stats !== undefined) {
        if (isPlainObject(parsed.stats)) {
          out.stats.totalPlayed = toNonNegInt(parsed.stats.totalPlayed, 0);
          out.stats.totalCompleted = toNonNegInt(parsed.stats.totalCompleted, 0);
          out.stats.totalCollisions = toNonNegInt(parsed.stats.totalCollisions, 0);
        } else {
          console.warn("[Vehicle Parking] Invalid stats object in save:", parsed.stats);
        }
      }

      if (parsed.levelRecords !== undefined) {
        if (isPlainObject(parsed.levelRecords)) {
          for (const [k, r] of Object.entries(parsed.levelRecords)) {
            const lvlId = Number(k);
            if (!Number.isInteger(lvlId) || lvlId < 1 || lvlId > LEVELS.length) {
              console.warn("[Vehicle Parking] Ignoring invalid levelRecord key:", k);
              continue;
            }
            if (!r || typeof r !== "object" || Array.isArray(r)) {
              console.warn("[Vehicle Parking] Ignoring invalid levelRecord entry for level:", k);
              continue;
            }
            const starsNum = Number(r.stars);
            const scoreNum = Number(r.bestScore);
            const timeNum = r.bestTime === null || r.bestTime === undefined ? null : Number(r.bestTime);
            out.levelRecords[lvlId] = {
              stars: Number.isFinite(starsNum) ? Math.max(0, Math.min(3, Math.floor(starsNum))) : 0,
              bestScore: Number.isFinite(scoreNum) && scoreNum >= 0 ? Math.floor(scoreNum) : 0,
              bestTime: timeNum !== null && Number.isFinite(timeNum) && timeNum >= 0 ? timeNum : null,
              completed: Boolean(r.completed)
            };
          }
        } else {
          console.warn("[Vehicle Parking] Invalid levelRecords object in save:", parsed.levelRecords);
        }
      }

      return out;
    } catch (err) {
      console.warn("[Vehicle Parking] Failed to load save; using defaults:", err);
      return def;
    }
  }

  function persistSave() {
    try {
      const storage = window.GPG && window.GPG.storage;
      if (storage) {
        storage.setJSON(STORAGE_KEY, save);
      } else {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
      }
    } catch (err) {
      console.warn("[Vehicle Parking] Storage unavailable or blocked; keeping progress in memory:", err);
    }
  }

  let save = loadSave();

  // ==================== WEB AUDIO ENGINE ====================
  const AudioEngine = (() => {
    let ctx = null;
    let engineOsc = null;
    let engineGain = null;
    let engineFilter = null;
    let reverseBeepTimer = 0;

    function createCtx() {
      if (ctx) return ctx;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        ctx = new AC();
      } catch {
        return null;
      }
      return ctx;
    }

    function unlock() {
      if (!save.soundOn || document.hidden) return null;
      const c = createCtx();
      if (!c) return null;
      if (c.state === "suspended") {
        c.resume().catch(() => {});
      }
      return c;
    }

    function getActiveCtx() {
      if (!save.soundOn || document.hidden || !ctx || ctx.state !== "running") return null;
      return ctx;
    }

    function ensureEngine() {
      const c = getActiveCtx();
      if (!c) return;
      if (engineOsc) return;
      try {
        engineOsc = c.createOscillator();
        engineFilter = c.createBiquadFilter();
        engineGain = c.createGain();
        engineOsc.type = "sawtooth";
        engineOsc.frequency.value = 48;
        engineFilter.type = "lowpass";
        engineFilter.frequency.value = 180;
        engineGain.gain.value = 0.0;
        engineOsc.connect(engineFilter);
        engineFilter.connect(engineGain);
        engineGain.connect(c.destination);
        engineOsc.start();
      } catch {
        engineOsc = null;
      }
    }

    function updateEngine(speedRatio, isDriving, isReversing, isBraking, dt) {
      if (!save.soundOn || document.hidden || !isDriving) {
        stopEngine(!save.soundOn || document.hidden);
        return;
      }
      if (!ctx || ctx.state !== "running") return;
      ensureEngine();
      if (!engineOsc || !engineGain) return;
      const now = ctx.currentTime;
      const targetFreq = 46 + Math.abs(speedRatio) * 86;
      const targetGain = 0.018 + Math.abs(speedRatio) * 0.028;
      engineOsc.frequency.setTargetAtTime(targetFreq, now, 0.06);
      engineFilter.frequency.setTargetAtTime(160 + Math.abs(speedRatio) * 240, now, 0.06);
      engineGain.gain.setTargetAtTime(targetGain, now, 0.06);

      if (isReversing) {
        reverseBeepTimer -= dt;
        if (reverseBeepTimer <= 0) {
          reverseBeepTimer = 0.56;
          tone(920, 0.11, "sine", 0.045);
        }
      } else {
        reverseBeepTimer = 0.1;
      }

      if (isBraking && Math.abs(speedRatio) > 0.35 && Math.random() < dt * 8) {
        noiseBurst(0.06, 0.025, 1900);
      }
    }

    function stopEngine(shouldSuspend = false) {
      if (ctx && engineGain) {
        try {
          const now = ctx.currentTime;
          engineGain.gain.cancelScheduledValues(now);
          if (shouldSuspend) {
            engineGain.gain.setValueAtTime(0.0, now);
          } else {
            engineGain.gain.setTargetAtTime(0.0, now, 0.04);
          }
        } catch {}
      }
      if (shouldSuspend && ctx && ctx.state === "running") {
        ctx.suspend().catch(() => {});
      }
      reverseBeepTimer = 0;
    }

    function toneAt(freq, dur = 0.1, type = "sine", vol = 0.08, endFreq = null, delaySec = 0) {
      const c = getActiveCtx();
      if (!c) return;
      try {
        const osc = c.createOscillator();
        const gain = c.createGain();
        const start = c.currentTime + Math.max(0, delaySec);
        osc.type = type;
        osc.frequency.setValueAtTime(freq, start);
        if (endFreq !== null) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), start + dur);
        }
        gain.gain.setValueAtTime(vol, start);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
        osc.connect(gain);
        gain.connect(c.destination);
        osc.start(start);
        osc.stop(start + dur + 0.02);
      } catch {}
    }

    function tone(freq, dur = 0.1, type = "sine", vol = 0.08, endFreq = null) {
      toneAt(freq, dur, type, vol, endFreq, 0);
    }

    function noiseBurst(dur = 0.12, vol = 0.06, freq = 800) {
      const c = getActiveCtx();
      if (!c) return;
      try {
        const len = Math.max(1, Math.floor(c.sampleRate * dur));
        const buf = c.createBuffer(1, len, c.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        const src = c.createBufferSource();
        src.buffer = buf;
        const filter = c.createBiquadFilter();
        filter.type = "bandpass";
        filter.frequency.value = freq;
        const gain = c.createGain();
        const now = c.currentTime;
        gain.gain.setValueAtTime(vol, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(c.destination);
        src.start(now);
      } catch {}
    }

    return {
      unlock,
      updateEngine,
      stopEngine,
      click() { tone(520, 0.045, "triangle", 0.06, 680); },
      start() {
        toneAt(110, 0.16, "sawtooth", 0.045, 190, 0);
        toneAt(165, 0.18, "triangle", 0.05, 120, 0.09);
      },
      steer() { tone(260, 0.028, "sine", 0.02, 310); },
      collision(intensity = 1) {
        tone(120, 0.18, "square", Math.min(0.11, 0.05 + intensity * 0.05), 38);
        noiseBurst(0.14, Math.min(0.09, 0.04 + intensity * 0.04), 520);
      },
      enterBay() { tone(523.25, 0.11, "sine", 0.06, 659.25); },
      success() {
        [523.25, 659.25, 783.99, 1046.5].forEach((n, i) => {
          toneAt(n, 0.24, "triangle", 0.09, null, i * 0.085);
        });
      },
      fail() {
        [330, 277.18, 220].forEach((n, i) => {
          toneAt(n, 0.2, "sawtooth", 0.055, null, i * 0.11);
        });
      }
    };
  })();

  // ==================== GEOMETRY & OBB COLLISION (SAT) ====================
  function getObbCorners(cx, cy, hw, hh, angle) {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const axX = cos * hw, axY = sin * hw;
    const ayX = -sin * hh, ayY = cos * hh;
    return [
      { x: cx + axX + ayX, y: cy + axY + ayY },
      { x: cx - axX + ayX, y: cy - axY + ayY },
      { x: cx - axX - ayX, y: cy - axY - ayY },
      { x: cx + axX - ayX, y: cy + axY - ayY }
    ];
  }

  function project(corners, ax, ay) {
    let min = corners[0].x * ax + corners[0].y * ay;
    let max = min;
    for (let i = 1; i < corners.length; i++) {
      const p = corners[i].x * ax + corners[i].y * ay;
      if (p < min) min = p;
      if (p > max) max = p;
    }
    return { min, max };
  }

  // Exact SAT OBB vs OBB returning MTV pushing A out of B
  function collideObbObb(a, b) {
    const ca = getObbCorners(a.x, a.y, a.hw, a.hh, a.angle);
    const cb = getObbCorners(b.x, b.y, b.hw, b.hh, b.angle);
    const axes = [
      { x: Math.cos(a.angle), y: Math.sin(a.angle) },
      { x: -Math.sin(a.angle), y: Math.cos(a.angle) },
      { x: Math.cos(b.angle), y: Math.sin(b.angle) },
      { x: -Math.sin(b.angle), y: Math.cos(b.angle) }
    ];
    let minOverlap = Infinity;
    let bestAxis = null;
    for (const axis of axes) {
      const pa = project(ca, axis.x, axis.y);
      const pb = project(cb, axis.x, axis.y);
      const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
      if (overlap <= 0) return null;
      if (overlap < minOverlap) {
        minOverlap = overlap;
        bestAxis = axis;
      }
    }
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    const dot = dx * bestAxis.x + dy * bestAxis.y;
    const sign = dot < 0 ? -1 : 1;
    return { nx: bestAxis.x * sign, ny: bestAxis.y * sign, depth: minOverlap };
  }

  // Exact OBB vs Circle returning MTV pushing OBB out of Circle
  function collideObbCircle(obb, cx, cy, r) {
    const cos = Math.cos(-obb.angle);
    const sin = Math.sin(-obb.angle);
    const relX = cx - obb.x;
    const relY = cy - obb.y;
    const localX = relX * cos - relY * sin;
    const localY = relX * sin + relY * cos;

    const clampedX = Math.max(-obb.hw, Math.min(obb.hw, localX));
    const clampedY = Math.max(-obb.hh, Math.min(obb.hh, localY));

    let dx = localX - clampedX;
    let dy = localY - clampedY;
    const distSq = dx * dx + dy * dy;
    if (distSq >= r * r) return null;

    let nxLocal = 0, nyLocal = 0, depth = 0;
    if (distSq > 0.0001) {
      const dist = Math.sqrt(distSq);
      nxLocal = -dx / dist; // push OBB away from circle
      nyLocal = -dy / dist;
      depth = r - dist;
    } else {
      const penX = obb.hw - Math.abs(localX);
      const penY = obb.hh - Math.abs(localY);
      if (penX < penY) {
        nxLocal = localX > 0 ? -1 : 1;
        depth = penX + r;
      } else {
        nyLocal = localY > 0 ? -1 : 1;
        depth = penY + r;
      }
    }
    const wCos = Math.cos(obb.angle);
    const wSin = Math.sin(obb.angle);
    return {
      nx: nxLocal * wCos - nyLocal * wSin,
      ny: nxLocal * wSin + nyLocal * wCos,
      depth
    };
  }

  function normalizeAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function pointInsideObstacle(px, py, ob, pad = 0) {
    if (ob.type === "pillar" || ob.type === "cone") {
      const dx = px - ob.x, dy = py - ob.y;
      return dx * dx + dy * dy <= (ob.r + pad) * (ob.r + pad);
    }
    const cos = Math.cos(-ob.angle || 0);
    const sin = Math.sin(-ob.angle || 0);
    const rx = px - ob.x, ry = py - ob.y;
    const lx = rx * cos - ry * sin;
    const ly = rx * sin + ry * cos;
    return Math.abs(lx) <= ob.w / 2 + pad && Math.abs(ly) <= ob.h / 2 + pad;
  }

  // ==================== PATHFINDING FOR DRIVING GUIDE ====================
  // Lightweight BFS on coarse grid so the suggested path NEVER cuts through obstacles
  function computeSuggestedPath(level, veh) {
    const cell = 24;
    const cols = Math.floor(WORLD_W / cell);
    const rows = Math.floor(WORLD_H / cell);
    const pad = Math.max(veh.width * 0.52, 22);
    const obstacles = getActiveObstacles(level);

    const blocked = new Uint8Array(cols * rows);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const px = c * cell + cell / 2;
        const py = r * cell + cell / 2;
        if (px < WALL_MARGIN + pad || px > WORLD_W - WALL_MARGIN - pad ||
            py < WALL_MARGIN + pad || py > WORLD_H - WALL_MARGIN - pad) {
          blocked[r * cols + c] = 1;
          continue;
        }
        for (const ob of obstacles) {
          if (pointInsideObstacle(px, py, ob, pad)) {
            blocked[r * cols + c] = 1;
            break;
          }
        }
      }
    }

    const toCell = (x, y) => [
      Math.max(1, Math.min(cols - 2, Math.floor(x / cell))),
      Math.max(1, Math.min(rows - 2, Math.floor(y / cell)))
    ];
    const [sc, sr] = toCell(level.spawn.x, level.spawn.y);
    const [gc, gr] = toCell(level.target.x, level.target.y);
    blocked[sr * cols + sc] = 0;
    blocked[gr * cols + gc] = 0;

    const visited = new Uint8Array(cols * rows);
    const prev = new Int32Array(cols * rows).fill(-1);
    const queue = [sr * cols + sc];
    visited[sr * cols + sc] = 1;
    const dirs = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
    let found = false;
    let head = 0;

    while (head < queue.length) {
      const idx = queue[head++];
      const cr = Math.floor(idx / cols);
      const cc = idx % cols;
      if (cc === gc && cr === gr) { found = true; break; }
      for (const [dc, dr] of dirs) {
        const nc = cc + dc, nr = cr + dr;
        if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
        const ni = nr * cols + nc;
        if (visited[ni] || blocked[ni]) continue;
        if (dc !== 0 && dr !== 0 && (blocked[cr * cols + nc] || blocked[nr * cols + cc])) continue;
        visited[ni] = 1;
        prev[ni] = idx;
        queue.push(ni);
      }
    }

    if (!found) return [];
    const pts = [];
    let cur = gr * cols + gc;
    while (cur !== -1) {
      const r = Math.floor(cur / cols);
      const c = cur % cols;
      pts.push({ x: c * cell + cell / 2, y: r * cell + cell / 2 });
      cur = prev[cur];
    }
    pts.reverse();
    // Thin points slightly for clean dashed curve
    const out = [pts[0]];
    for (let i = 2; i < pts.length - 1; i += 2) out.push(pts[i]);
    if (pts.length > 1) out.push({ x: level.target.x, y: level.target.y });
    return out;
  }

  // ==================== COLOR HELPERS ====================
  function shadeHex(hex, percent) {
    const clean = hex.replace("#", "");
    const num = parseInt(clean, 16);
    let r = (num >> 16) + Math.round(2.55 * percent);
    let g = ((num >> 8) & 0xff) + Math.round(2.55 * percent);
    let b = (num & 0xff) + Math.round(2.55 * percent);
    r = Math.max(0, Math.min(255, r));
    g = Math.max(0, Math.min(255, g));
    b = Math.max(0, Math.min(255, b));
    return `rgb(${r},${g},${b})`;
  }

  function getSelectedVehicle() {
    return VEHICLES.find((v) => v.id === save.selectedVehicle) || VEHICLES[0];
  }

  function getSelectedColor() {
    return COLORS.find((c) => c.id === save.selectedColor) || COLORS[0];
  }

  function getDifficulty() {
    return DIFFICULTIES[save.difficulty] || DIFFICULTIES.easy;
  }

  function getActiveObstacles(level) {
    const diff = getDifficulty();
    if (diff.extraObstacles && level.hardExtras && level.hardExtras.length) {
      return level.obstacles.concat(level.hardExtras);
    }
    return level.obstacles;
  }

  // ==================== ASPHALT PATTERN CACHE ====================
  const patternCache = {};
  function getAsphaltPattern(ctx, env) {
    if (patternCache[env.id]) return patternCache[env.id];
    const off = document.createElement("canvas");
    off.width = 96;
    off.height = 96;
    const octx = off.getContext("2d");
    octx.fillStyle = env.asphalt;
    octx.fillRect(0, 0, 96, 96);
    let seed = env.id.charCodeAt(0) * 131 + env.id.charCodeAt(1) * 17;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 420; i++) {
      const x = Math.floor(rand() * 96);
      const y = Math.floor(rand() * 96);
      const s = rand() > 0.8 ? 2 : 1;
      octx.fillStyle = rand() > 0.5 ? "rgba(255,255,255,0.035)" : "rgba(0,0,0,0.08)";
      octx.fillRect(x, y, s, s);
    }
    const pat = ctx.createPattern(off, "repeat");
    patternCache[env.id] = pat;
    return pat;
  }

  // ==================== ROUND RECT HELPER ====================
  function roundRectPath(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  // ==================== DETAILED TOP-DOWN VEHICLE RENDERER ====================
  function drawVehicle(ctx, opts) {
    const {
      x, y, angle, length, width, color, shape = "sedan",
      steerAngle = 0, braking = false, reversing = false,
      headlights = true, shadow = true, scale = 1
    } = opts;

    const hl = length / 2;
    const hw = width / 2;
    const bodyDark = shadeHex(color, -26);
    const bodyLight = shadeHex(color, 22);
    const bodyEdge = "#162033";

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    if (scale !== 1) ctx.scale(scale, scale);

    // Directional ground shadow
    if (shadow) {
      ctx.save();
      ctx.translate(4, 6);
      roundRectPath(ctx, -hl, -hw, length, width, shape === "van" ? 8 : 11);
      ctx.fillStyle = "rgba(10, 16, 26, 0.34)";
      ctx.fill();
      ctx.restore();
    }

    // Soft headlight glow cones
    if (headlights) {
      const grad = ctx.createLinearGradient(hl, 0, hl + 92, 0);
      grad.addColorStop(0, "rgba(255, 248, 196, 0.32)");
      grad.addColorStop(1, "rgba(255, 248, 196, 0.0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(hl - 2, -hw + 5);
      ctx.lineTo(hl + 92, -hw - 16);
      ctx.lineTo(hl + 92, hw + 16);
      ctx.lineTo(hl - 2, hw - 5);
      ctx.closePath();
      ctx.fill();
    }

    // 4 wheels (front pair pivots with steerAngle!)
    const wheelL = Math.max(12, length * 0.19);
    const wheelW = 6.2;
    const fx = hl * 0.62;
    const rx = -hl * 0.62;
    const wy = hw - 0.5;
    const drawWheel = (wx, wyPos, wAng) => {
      ctx.save();
      ctx.translate(wx, wyPos);
      ctx.rotate(wAng);
      roundRectPath(ctx, -wheelL / 2, -wheelW / 2, wheelL, wheelW, 2);
      ctx.fillStyle = "#141a24";
      ctx.fill();
      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.restore();
    };
    drawWheel(rx, -wy, 0);
    drawWheel(rx, wy, 0);
    drawWheel(fx, -wy, steerAngle);
    drawWheel(fx, wy, steerAngle);

    // Side mirrors
    ctx.fillStyle = bodyDark;
    ctx.strokeStyle = bodyEdge;
    ctx.lineWidth = 1.2;
    roundRectPath(ctx, hl * 0.18, -hw - 3.6, 8, 4.8, 2);
    ctx.fill(); ctx.stroke();
    roundRectPath(ctx, hl * 0.18, hw - 1.2, 8, 4.8, 2);
    ctx.fill(); ctx.stroke();

    // Main body shell
    const radius = shape === "van" ? 7 : shape === "sports" ? 13 : 10;
    roundRectPath(ctx, -hl, -hw, length, width, radius);
    const bodyGrad = ctx.createLinearGradient(0, -hw, 0, hw);
    bodyGrad.addColorStop(0, bodyLight);
    bodyGrad.addColorStop(0.5, color);
    bodyGrad.addColorStop(1, bodyDark);
    ctx.fillStyle = bodyGrad;
    ctx.fill();
    ctx.strokeStyle = bodyEdge;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Shape-specific details (hood lines, windows, roof, spoiler, rails)
    if (shape === "van") {
      // Long cargo roof
      roundRectPath(ctx, -hl + 5, -hw + 5, length * 0.64, width - 10, 4);
      ctx.fillStyle = shadeHex(color, 12);
      ctx.fill();
      ctx.strokeStyle = "rgba(20,30,50,0.35)";
      ctx.lineWidth = 1.2;
      ctx.stroke();
      // Cargo ribs
      ctx.strokeStyle = "rgba(255,255,255,0.22)";
      ctx.lineWidth = 1.6;
      for (let i = -3; i <= 1; i++) {
        const rxPos = i * (length * 0.105) - 6;
        ctx.beginPath();
        ctx.moveTo(rxPos, -hw + 8);
        ctx.lineTo(rxPos, hw - 8);
        ctx.stroke();
      }
      // Front cab windshield
      roundRectPath(ctx, hl * 0.34, -hw + 5, length * 0.2, width - 10, 4);
      ctx.fillStyle = "#b7dcf7";
      ctx.fill();
      ctx.strokeStyle = "#1f2e44";
      ctx.lineWidth = 1.2;
      ctx.stroke();
      // Glare stripe
      ctx.fillStyle = "rgba(255,255,255,0.45)";
      ctx.fillRect(hl * 0.42, -hw + 7, 4, (width - 14) * 0.45);
    } else {
      // Windshield
      const wsX = shape === "sports" ? hl * 0.08 : hl * 0.14;
      const wsW = shape === "sports" ? length * 0.22 : length * 0.2;
      roundRectPath(ctx, wsX, -hw + 5.5, wsW, width - 11, 4);
      ctx.fillStyle = "#a9d6f5";
      ctx.fill();
      ctx.strokeStyle = "#1c2d42";
      ctx.lineWidth = 1.1;
      ctx.stroke();

      // Rear glass
      const rgX = shape === "compact" || shape === "hatchback" ? -hl + 6 : -hl + 10;
      const rgW = shape === "suv" ? length * 0.14 : length * 0.16;
      roundRectPath(ctx, rgX, -hw + 6, rgW, width - 12, 3.5);
      ctx.fillStyle = "#94c6eb";
      ctx.fill();
      ctx.stroke();

      // Side windows sliver
      ctx.fillStyle = "rgba(148,198,235,0.62)";
      roundRectPath(ctx, rgX + rgW + 2, -hw + 3.2, wsX - (rgX + rgW) - 4, 3, 1.5);
      ctx.fill();
      roundRectPath(ctx, rgX + rgW + 2, hw - 6.2, wsX - (rgX + rgW) - 4, 3, 1.5);
      ctx.fill();

      // Roof panel
      const roofX = rgX + rgW - 1;
      const roofW = wsX - roofX + 2;
      roundRectPath(ctx, roofX, -hw + 6.5, roofW, width - 13, 5);
      ctx.fillStyle = bodyLight;
      ctx.fill();
      ctx.strokeStyle = "rgba(22,32,51,0.32)";
      ctx.lineWidth = 1.1;
      ctx.stroke();

      // Windshield glare
      ctx.fillStyle = "rgba(255,255,255,0.45)";
      ctx.beginPath();
      ctx.moveTo(wsX + 4, -hw + 7);
      ctx.lineTo(wsX + 9, -hw + 7);
      ctx.lineTo(wsX + 4, hw * 0.15);
      ctx.lineTo(wsX + 1, hw * 0.15);
      ctx.closePath();
      ctx.fill();

      // Sports stripes + spoiler
      if (shape === "sports") {
        ctx.fillStyle = "rgba(255,255,255,0.65)";
        ctx.fillRect(-hl + 4, -4.5, length - 8, 3);
        ctx.fillRect(-hl + 4, 1.5, length - 8, 3);
        // Rear spoiler wing
        roundRectPath(ctx, -hl + 1.5, -hw + 3, 6.5, width - 6, 2.5);
        ctx.fillStyle = bodyEdge;
        ctx.fill();
      }

      // SUV roof rails
      if (shape === "suv") {
        ctx.strokeStyle = "#cbd5e1";
        ctx.lineWidth = 2.2;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(roofX + 2, -hw + 8.5);
        ctx.lineTo(roofX + roofW - 2, -hw + 8.5);
        ctx.moveTo(roofX + 2, hw - 8.5);
        ctx.lineTo(roofX + roofW - 2, hw - 8.5);
        ctx.stroke();
      }

      // Hatchback rear wiper
      if (shape === "hatchback") {
        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-hl + 6, 0);
        ctx.lineTo(-hl + 11, -7);
        ctx.stroke();
      }
    }

    // Headlights
    ctx.fillStyle = headlights ? "#fff6b0" : "#e2e8f0";
    roundRectPath(ctx, hl - 4.2, -hw + 4.5, 4.4, 8, 2);
    ctx.fill();
    roundRectPath(ctx, hl - 4.2, hw - 12.5, 4.4, 8, 2);
    ctx.fill();

    // Brake / Tail lights
    const tailColor = braking ? "#ff1f38" : "#b91c1c";
    ctx.fillStyle = tailColor;
    if (braking) {
      ctx.shadowColor = "rgba(255,31,56,0.9)";
      ctx.shadowBlur = 10;
    }
    roundRectPath(ctx, -hl - 0.6, -hw + 4, 4, 8.5, 1.5);
    ctx.fill();
    roundRectPath(ctx, -hl - 0.6, hw - 12.5, 4, 8.5, 1.5);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Reverse lights (bright white glow)
    if (reversing) {
      ctx.fillStyle = "#f8fafc";
      ctx.shadowColor = "rgba(255,255,255,0.95)";
      ctx.shadowBlur = 9;
      roundRectPath(ctx, -hl - 0.6, -hw + 13.5, 3.2, 4.5, 1);
      ctx.fill();
      roundRectPath(ctx, -hl - 0.6, hw - 18, 3.2, 4.5, 1);
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    ctx.restore();
  }

  // ==================== UI ELEMENT REFERENCES ====================
  const $ = (id) => document.getElementById(id);
  const el = {
    srAnnouncer: $("sr-announcer"),
    rotateOverlay: $("rotate-overlay"),
    btnTryLandscape: $("btn-try-landscape"),
    canvas: $("game-canvas"),
    hud: $("hud"),
    hudHome: $("hud-home-btn"),
    hudPause: $("hud-pause-btn"),
    hudRestart: $("hud-restart-btn"),
    hudEnv: $("hud-env"),
    hudLevel: $("hud-level"),
    hudChallenge: $("hud-challenge"),
    hudObjective: $("hud-objective"),
    hudVehicle: $("hud-vehicle"),
    hudScore: $("hud-score"),
    hudTimerPill: $("hud-timer-pill"),
    hudTimerLabel: $("hud-timer-label"),
    hudTimer: $("hud-timer"),
    hudHitsPill: $("hud-hits-pill"),
    hudHits: $("hud-hits"),
    hudGuide: $("hud-guide-btn"),
    hudSound: $("hud-sound-btn"),
    hudFs: $("hud-fs-btn"),
    hudStatus: $("hud-status-badge"),
    hudTutBanner: $("hud-tutorial-banner"),
    tutStep: $("tut-step"),
    tutText: $("tut-text"),
    tutSkip: $("tut-skip-btn"),
    gameShell: $("game-shell"),
    teleGear: $("tele-gear"),
    teleGearStrip: $("tele-gear-strip"),
    teleSpeed: $("tele-speed"),
    teleSpeedFill: $("tele-speed-fill"),
    teleHbChip: $("tele-hb-chip"),
    teleDist: $("tele-dist"),
    teleAlign: $("tele-align"),
    driveControls: $("drive-controls"),
    wheelWrap: $("steering-wheel-wrap"),
    steeringWheel: $("steering-wheel"),
    wheelAngleBadge: $("wheel-angle-badge"),
    steerButtonsWrap: $("steer-buttons-wrap"),
    btnToggleSteerMenu: $("btn-toggle-steer-menu"),
    menuSteerVal: $("menu-steer-val"),
    ctrlSensRange: $("ctrl-sens-range"),
    ctrlSensVal: $("ctrl-sens-val"),
    btnPauseSteerMode: $("btn-pause-steer-mode"),
    pauseSteerVal: $("pause-steer-val"),
    btnPauseTouchUi: $("btn-pause-touch-ui"),
    pauseTouchVal: $("pause-touch-val"),
    menuScreen: $("menu-screen"),
    menuHeroCanvas: $("menu-hero-canvas"),
    menuStars: $("menu-total-stars"),
    menuMaxStars: $("menu-max-stars"),
    menuSound: $("menu-sound-btn"),
    menuFs: $("menu-fs-btn"),
    modeOptions: $("mode-options"),
    diffOptions: $("diff-options"),
    freeEnvSection: $("free-env-section"),
    freeEnvPills: $("free-env-pills"),
    btnPlay: $("btn-play"),
    btnPlayLabel: $("btn-play-label"),
    btnOpenVehicles: $("btn-open-vehicles"),
    menuColorDot: $("menu-color-dot"),
    menuVehicleLabel: $("menu-vehicle-label"),
    btnOpenLevels: $("btn-open-levels"),
    btnOpenHowto: $("btn-open-howto"),
    btnOpenStats: $("btn-open-stats"),
    btnToggleGuideMenu: $("btn-toggle-guide-menu"),
    menuGuideVal: $("menu-guide-val"),
    vehiclesModal: $("vehicles-modal"),
    previewCanvas: $("vehicle-preview-canvas"),
    previewVehName: $("preview-veh-name"),
    previewVehDesc: $("preview-veh-desc"),
    previewStatBars: $("preview-stat-bars"),
    colorSwatches: $("color-swatches"),
    vehicleCards: $("vehicle-cards"),
    levelsModal: $("levels-modal"),
    envTabs: $("env-tabs"),
    levelsGrid: $("levels-grid"),
    howtoModal: $("howto-modal"),
    btnStartTutorial: $("btn-start-tutorial"),
    statsModal: $("stats-modal"),
    statsGrid: $("stats-grid"),
    btnResetStats: $("btn-reset-stats"),
    pauseModal: $("pause-modal"),
    pauseSubtitle: $("pause-subtitle"),
    btnResume: $("btn-resume"),
    btnPauseRestart: $("btn-pause-restart"),
    btnPauseGuide: $("btn-pause-guide"),
    pauseGuideVal: $("pause-guide-val"),
    btnPauseSound: $("btn-pause-sound"),
    pauseSoundVal: $("pause-sound-val"),
    btnPauseFs: $("btn-pause-fs"),
    btnPauseMenu: $("btn-pause-menu"),
    resultModal: $("result-modal"),
    resultTitle: $("result-title"),
    resultSubtitle: $("result-subtitle"),
    resultStars: $("result-stars"),
    resScore: $("res-score"),
    resAccuracy: $("res-accuracy"),
    resTime: $("res-time"),
    resHits: $("res-hits"),
    resBest: $("res-best"),
    resBreakdown: $("res-breakdown"),
    btnResNext: $("btn-res-next"),
    btnResRetry: $("btn-res-retry"),
    btnResMenu: $("btn-res-menu")
  };

  const ctx = el.canvas.getContext("2d");

  // ==================== GAME STATE ====================
  let screenState = "menu"; // menu | playing | paused | complete | timeout
  let selectedMode = "career"; // career | free | time | precision
  let freeEnvIdx = 0;
  let activeLevelTabEnv = 0;
  let currentLevel = LEVELS[0];
  let isTutorial = false;
  let tutorialStep = 0;
  let tutorialProgress = { fwd: 0, steer: 0, brake: 0, rev: 0 };

  let player = {
    x: 200, y: 340, angle: 0, speed: 0, lateralVel: 0, steerAngle: 0,
    braking: false, reversing: false, handbrake: false
  };

  const MAX_WHEEL_DEG = 120;
  const input = { left: false, right: false, forward: false, reverse: false, brake: false, brakeRev: false, handbrake: false };
  const kbState = { left: false, right: false, forward: false, brakeRev: false, handbrake: false };
  const activePointers = new Map(); // pointerId -> controlName
  const wheelState = { pointerId: null, active: false, value: 0, visualDeg: 0, lastAngle: 0 };
  let revDelayTimer = 0;
  let wasBrakingForward = false;
  let skidMarks = []; // capped array of { x1, y1, x2, y2, alpha }
  let lastWheelRenderDeg = 999;
  let lastWheelBadgeText = "";
  let cachedGearPips = [];
  let cachedDriveBtns = [];

  let levelTime = 0;
  let remainingTime = 0;
  let collisions = 0;
  let boundaryTouches = 0;
  let gearShifts = 0;
  let lastGearDir = 0; // -1, 0, 1
  let totalDistance = 0;
  let hitCooldown = 0;
  let hitFlash = 0;
  let shakeTime = 0;
  let shakeMag = 0;
  let parkHold = 0;
  let inBayPrev = false;
  let enteredBayReversing = false;
  let lastReverseTime = -999;
  let reverseWarnedThisEntry = false;
  let holdAnnounced = false;
  let parkAccuracy = 0;
  let suggestedPath = [];
  let statusMessageTimer = 0;
  let hitsFlashTimer = null;
  let lastStatusText = "";
  let lastStatusClass = "status-badge hidden";
  let hudCache = { score: "", hits: "", timer: "", warnTime: false, kmh: "", speedPct: -1, gear: "", gearCls: "", hb: false, dist: "", align: "" };
  let worldDirty = true;
  let heroDirty = true;
  let previewDirty = true;
  let activeModalId = null;
  let fallbackModalTrigger = null;
  let bumpPuffs = []; // lightweight dust/impact rings
  let confetti = [];
  let animTime = 0;
  let pausedByPortrait = false;
  let portraitBlocked = false;
  let lastFrameTs = 0;
  let rafId = null;

  const HERO_W = 240;
  const HERO_H = 92;
  const PREVIEW_W = 280;
  const PREVIEW_H = 190;
  let heroCtx = null;
  let previewCtx = null;

  // Render viewport transform cache
  let view = { scale: 1, offX: 0, offY: 0, cw: 1200, ch: 680 };

  function isReducedMotion() {
    if (window.GPG && window.GPG.a11y && typeof window.GPG.a11y.prefersReducedMotion === "function") {
      return window.GPG.a11y.prefersReducedMotion();
    }
    return Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  function sizeAuxCanvas(canvas, logicalW, logicalH) {
    if (!canvas) return null;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.floor(logicalW * dpr);
    const targetH = Math.floor(logicalH * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    const c = canvas.getContext("2d");
    if (c) c.setTransform(dpr, 0, 0, dpr, 0, 0);
    return c;
  }

  // ==================== ANNOUNCE / STATUS ====================
  function announce(msg) {
    if (!el.srAnnouncer) return;
    if (window.GPG && window.GPG.a11y && typeof window.GPG.a11y.announce === "function") {
      window.GPG.a11y.announce(el.srAnnouncer, msg);
    } else {
      el.srAnnouncer.textContent = msg;
    }
  }

  function setHudStatus(text, className) {
    if (text !== lastStatusText) {
      el.hudStatus.textContent = text;
      lastStatusText = text;
    }
    if (className !== lastStatusClass) {
      el.hudStatus.className = className;
      lastStatusClass = className;
    }
  }

  function hideHudStatus() {
    if (!lastStatusClass.includes("hidden")) {
      lastStatusClass = "status-badge hidden";
      el.hudStatus.className = lastStatusClass;
    }
  }

  function showStatus(text, kind = "normal", duration = 1.4) {
    let cls = "status-badge";
    if (kind === "good") cls += " status-good";
    if (kind === "warn") cls += " status-warn";
    if (kind === "hit") cls += " status-hit";
    setHudStatus(text, cls);
    statusMessageTimer = duration;
  }

  // ==================== CANVAS SIZING (HIGH-DPI) ====================
  function resizeCanvas() {
    const rect = el.canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = Math.max(1, Math.floor(rect.width));
    const ch = Math.max(1, Math.floor(rect.height));
    el.canvas.width = Math.floor(cw * dpr);
    el.canvas.height = Math.floor(ch * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Reserve clean vertical margin during gameplay so top HUD & bottom controls stay clear
    const isPortrait = ch > cw;
    const padTop = screenState === "menu" ? 0 : (isPortrait ? 84 : (ch < 500 ? 44 : 58));
    const padBottom = screenState === "menu" ? 0 : (isPortrait ? 172 : (ch < 500 ? 12 : 24));
    const availW = Math.max(100, cw - 8);
    const availH = Math.max(100, ch - padTop - padBottom);
    const scale = Math.min(availW / WORLD_W, availH / WORLD_H);
    view = {
      scale,
      offX: (cw - WORLD_W * scale) / 2,
      offY: padTop + (availH - WORLD_H * scale) / 2,
      cw,
      ch
    };
    heroCtx = sizeAuxCanvas(el.menuHeroCanvas, HERO_W, HERO_H);
    previewCtx = sizeAuxCanvas(el.previewCanvas, PREVIEW_W, PREVIEW_H);
    worldDirty = true;
    heroDirty = true;
    previewDirty = true;
  }

  // ==================== ORIENTATION & FULLSCREEN ====================
  function isLikelyMobileOrNarrow() {
    const coarse = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
    return coarse || Math.min(window.innerWidth, window.innerHeight) <= 680;
  }

  function checkOrientation() {
    // Portrait and landscape are both supported natively — never block gameplay.
    portraitBlocked = false;
    pausedByPortrait = false;
    if (el.rotateOverlay) el.rotateOverlay.classList.add("hidden");
    resizeCanvas();
  }

  function showManualRotateHint() {
    const sub = el.rotateOverlay ? el.rotateOverlay.querySelector(".rotate-sub") : null;
    if (sub) {
      sub.textContent = "Automatic landscape fullscreen is not supported on this device. Please rotate your device sideways manually.";
    }
  }

  async function toggleFullscreen(requestLandscape = false, fromRotateBtn = false) {
    let supported = true;
    try {
      const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
      if (!fsEl) {
        const root = document.documentElement;
        if (root.requestFullscreen) {
          await root.requestFullscreen();
        } else if (root.webkitRequestFullscreen) {
          await root.webkitRequestFullscreen();
        } else {
          supported = false;
        }
        if (requestLandscape || isLikelyMobileOrNarrow()) {
          if (screen.orientation && screen.orientation.lock) {
            await screen.orientation.lock("landscape").catch(() => {
              if (fromRotateBtn) showManualRotateHint();
            });
          } else if (fromRotateBtn) {
            showManualRotateHint();
          }
        }
      } else {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if (document.webkitExitFullscreen) {
          await document.webkitExitFullscreen();
        }
      }
    } catch {
      if (fromRotateBtn) showManualRotateHint();
    }
    if (!supported && fromRotateBtn) {
      showManualRotateHint();
    }
    setTimeout(() => {
      resizeCanvas();
      checkOrientation();
    }, 80);
  }

  // ==================== INPUT HANDLING (ZERO STUCK CONTROLS) ====================
  function updateWheelVisual(degAngle) {
    const clamped = Math.max(-MAX_WHEEL_DEG, Math.min(MAX_WHEEL_DEG, degAngle));
    const rounded = Math.round(clamped * 2) / 2;
    if (el.steeringWheel && Math.abs(rounded - lastWheelRenderDeg) >= 0.25) {
      lastWheelRenderDeg = rounded;
      el.steeringWheel.style.transform = `rotate(${rounded}deg)`;
      el.steeringWheel.setAttribute("aria-valuenow", String(Math.round((clamped / MAX_WHEEL_DEG) * 100)));
    }
    if (el.wheelAngleBadge) {
      const displayDeg = Math.round(clamped);
      const txt = displayDeg === 0 ? "0°" : (displayDeg > 0 ? `+${displayDeg}°` : `${displayDeg}°`);
      if (txt !== lastWheelBadgeText) {
        lastWheelBadgeText = txt;
        el.wheelAngleBadge.textContent = txt;
      }
    }
  }

  function applyControlPreferences() {
    const useWheel = save.steerMode !== "buttons";
    if (el.wheelWrap) el.wheelWrap.classList.toggle("hidden", !useWheel);
    if (el.steerButtonsWrap) el.steerButtonsWrap.classList.toggle("hidden", useWheel);
    if (el.driveControls) {
      el.driveControls.classList.toggle("controls-hidden", !save.showOnScreenControls);
    }
    if (el.menuSteerVal) el.menuSteerVal.textContent = useWheel ? "Wheel" : "Buttons";
    if (el.pauseSteerVal) el.pauseSteerVal.textContent = useWheel ? "Wheel" : "Buttons";
    if (el.pauseTouchVal) el.pauseTouchVal.textContent = save.showOnScreenControls ? "ON" : "OFF";
    if (el.ctrlSensRange) el.ctrlSensRange.value = String(save.steerSensitivity);
    if (el.ctrlSensVal) {
      const s = save.steerSensitivity;
      el.ctrlSensVal.textContent = `${Math.round(s * 20) % 2 === 0 ? s.toFixed(1) : s.toFixed(2)}×`;
    }
  }

  function releaseWheelPointer() {
    wheelState.pointerId = null;
    wheelState.active = false;
    if (el.steeringWheel) el.steeringWheel.classList.remove("active");
  }

  function clearAllInputs() {
    input.left = input.right = input.forward = input.reverse = input.brake = input.brakeRev = input.handbrake = false;
    activePointers.clear();
    releaseWheelPointer();
    wheelState.value = 0;
    wheelState.visualDeg = 0;
    updateWheelVisual(0);
    cachedDriveBtns.forEach((b) => b.classList.remove("pressed"));
  }

  function syncInputVisuals() {
    cachedDriveBtns.forEach((btn) => {
      const name = btn.dataset.control;
      let isPressed = false;
      if (name === "brakeRev") isPressed = Boolean(input.brakeRev);
      else if (name === "handbrake") isPressed = Boolean(input.handbrake);
      else isPressed = Boolean(input[name]);
      btn.classList.toggle("pressed", isPressed);
    });
  }

  function bindSteeringWheel() {
    const wheel = el.steeringWheel;
    if (!wheel) return;

    const getPointerAngle = (e) => {
      const rect = wheel.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      return { dx, dy, dist: Math.hypot(dx, dy), angle: Math.atan2(dy, dx) };
    };

    wheel.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      AudioEngine.unlock();
      if (screenState !== "playing") return;
      if (wheelState.pointerId !== null && wheelState.pointerId !== e.pointerId) return;
      try { wheel.setPointerCapture(e.pointerId); } catch {}
      const info = getPointerAngle(e);
      wheelState.pointerId = e.pointerId;
      wheelState.active = true;
      wheelState.lastAngle = info.angle;
      wheel.classList.add("active");
      AudioEngine.steer();
    });

    wheel.addEventListener("pointermove", (e) => {
      if (wheelState.pointerId !== e.pointerId || !wheelState.active) return;
      if (screenState !== "playing") { releaseWheelPointer(); return; }
      e.preventDefault();
      const info = getPointerAngle(e);
      if (info.dist < 8) return; // avoid angle jitter right at the exact center
      const da = normalizeAngle(info.angle - wheelState.lastAngle);
      wheelState.lastAngle = info.angle;
      const nextDeg = Math.max(-MAX_WHEEL_DEG, Math.min(MAX_WHEEL_DEG, wheelState.visualDeg + (da * 180) / Math.PI));
      wheelState.visualDeg = nextDeg;
      wheelState.value = nextDeg / MAX_WHEEL_DEG;
      updateWheelVisual(nextDeg);
    });

    const release = (e) => {
      if (wheelState.pointerId === e.pointerId) {
        releaseWheelPointer();
      }
    };
    wheel.addEventListener("pointerup", release);
    wheel.addEventListener("pointercancel", release);
    wheel.addEventListener("lostpointercapture", release);
    wheel.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  function bindTouchControls() {
    cachedDriveBtns = Array.from(el.driveControls.querySelectorAll(".drive-btn"));
    cachedGearPips = el.teleGearStrip ? Array.from(el.teleGearStrip.querySelectorAll(".gear-pip")) : [];
    bindSteeringWheel();

    cachedDriveBtns.forEach((btn) => {
      const ctrl = btn.dataset.control;
      btn.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        AudioEngine.unlock();
        if (screenState !== "playing") return;
        try { btn.setPointerCapture(e.pointerId); } catch {}
        if ((ctrl === "left" || ctrl === "right") && !input[ctrl]) {
          AudioEngine.steer();
        }
        activePointers.set(e.pointerId, ctrl);
        recomputePointerInputs();
      });
      const release = (e) => {
        if (activePointers.has(e.pointerId)) {
          activePointers.delete(e.pointerId);
          recomputePointerInputs();
        }
      };
      btn.addEventListener("pointerup", release);
      btn.addEventListener("pointercancel", release);
      btn.addEventListener("lostpointercapture", release);
      btn.addEventListener("contextmenu", (e) => e.preventDefault());
    });
  }

  function recomputePointerInputs() {
    const activeSet = new Set(activePointers.values());
    input.left = activeSet.has("left") || kbState.left;
    input.right = activeSet.has("right") || kbState.right;
    input.forward = activeSet.has("forward") || kbState.forward;
    input.brakeRev = activeSet.has("brakeRev") || activeSet.has("reverse") || kbState.brakeRev;
    input.handbrake = activeSet.has("handbrake") || activeSet.has("brake") || kbState.handbrake;
    input.reverse = input.brakeRev;
    input.brake = input.handbrake;
    syncInputVisuals();
  }

  function handleKey(e, down) {
    const code = e.code;
    const tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : "";
    const inputType = tag === "input" && e.target.type ? e.target.type.toLowerCase() : "";
    const inTextControl = tag === "textarea" || tag === "select" || (tag === "input" && inputType !== "range");

    if (code === "Escape") {
      if (down && !e.repeat) {
        if (e.defaultPrevented) return;
        if (!el.vehiclesModal.classList.contains("hidden")) { closeModal("vehicles-modal"); return; }
        if (!el.levelsModal.classList.contains("hidden")) { closeModal("levels-modal"); return; }
        if (!el.howtoModal.classList.contains("hidden")) { closeModal("howto-modal"); return; }
        if (!el.statsModal.classList.contains("hidden")) { closeModal("stats-modal"); return; }
        if (screenState === "playing") {
          pauseGame();
        } else if (screenState === "paused") {
          resumeGame();
        }
      }
      return;
    }

    if (code === "KeyP" && !inTextControl) {
      if (down && !e.repeat && (screenState === "playing" || screenState === "paused")) {
        e.preventDefault();
        if (screenState === "playing") pauseGame();
        else resumeGame();
      }
      return;
    }

    if (code === "KeyR" && !inTextControl) {
      if (down && !e.repeat && (screenState === "playing" || screenState === "paused")) {
        e.preventDefault();
        restartLevel();
      }
      return;
    }

    let mapped = null;
    if (code === "KeyW" || code === "ArrowUp") mapped = "forward";
    else if (code === "KeyS" || code === "ArrowDown") mapped = "brakeRev";
    else if (code === "KeyA" || code === "ArrowLeft") mapped = "left";
    else if (code === "KeyD" || code === "ArrowRight") mapped = "right";
    else if (code === "Space") mapped = "handbrake";

    if (!mapped) return;
    if (inTextControl) return;

    if (screenState === "playing") {
      e.preventDefault();
      if (down) AudioEngine.unlock();
      if (down && (mapped === "left" || mapped === "right") && !kbState[mapped]) {
        AudioEngine.steer();
      }
      kbState[mapped] = down;
      recomputePointerInputs();
    } else if (!down) {
      kbState[mapped] = false;
      recomputePointerInputs();
    }
  }

  function resetAllControls() {
    for (const k of Object.keys(kbState)) kbState[k] = false;
    clearAllInputs();
  }

  // ==================== LEVEL LOADING & LIFECYCLE ====================
  function startLevel(levelObj, mode = selectedMode, tutorialMode = false) {
    isTutorial = tutorialMode;
    tutorialStep = 0;
    tutorialProgress = { fwd: 0, steer: 0, brake: 0, rev: 0 };
    selectedMode = mode;
    currentLevel = levelObj;

    const veh = getSelectedVehicle();
    const diff = getDifficulty();

    player = {
      x: levelObj.spawn.x,
      y: levelObj.spawn.y,
      angle: levelObj.spawn.angle,
      speed: 0,
      lateralVel: 0,
      steerAngle: 0,
      braking: false,
      reversing: false,
      handbrake: false
    };
    revDelayTimer = 0;
    wasBrakingForward = false;
    skidMarks = [];

    levelTime = 0;
    const baseTime = levelObj.timeLimit || 60;
    remainingTime = selectedMode === "time"
      ? Math.max(22, Math.round(baseTime * 0.85 * diff.timeMult))
      : 0;
    collisions = 0;
    boundaryTouches = 0;
    gearShifts = 0;
    lastGearDir = 0;
    totalDistance = 0;
    hitCooldown = 0;
    hitFlash = 0;
    shakeTime = 0;
    parkHold = 0;
    inBayPrev = false;
    enteredBayReversing = false;
    lastReverseTime = -999;
    reverseWarnedThisEntry = false;
    holdAnnounced = false;
    parkAccuracy = 0;
    bumpPuffs = [];
    confetti = [];
    if (hitsFlashTimer) {
      clearTimeout(hitsFlashTimer);
      hitsFlashTimer = null;
    }
    el.hudHitsPill.classList.remove("danger-flash");
    hudCache = { score: "", hits: "", timer: "", warnTime: false, kmh: "", speedPct: -1, gear: "", gearCls: "", hb: false, dist: "", align: "" };
    worldDirty = true;
    resetAllControls();
    applyControlPreferences();
    if (el.gameShell) el.gameShell.classList.add("is-driving");

    suggestedPath = computeSuggestedPath(levelObj, veh);

    // Count play stats (not tutorial)
    if (!isTutorial && selectedMode !== "free") {
      save.stats.totalPlayed += 1;
      persistSave();
    }

    // Update UI
    el.menuScreen.classList.add("hidden");
    closeAllModals();
    el.hud.classList.remove("hidden");
    updateHudStatic();
    el.hudTutBanner.classList.toggle("hidden", !isTutorial);
    if (isTutorial) updateTutorialText();

    screenState = portraitBlocked ? "paused" : "playing";
    pausedByPortrait = portraitBlocked;
    resizeCanvas();
    AudioEngine.start();
    showStatus(
      isTutorial
        ? "Practice Mode Ready!"
        : `${levelObj.challenge}${levelObj.target.dir === "reverse" ? " — Reverse In" : ""}`,
      "normal",
      2.2
    );
    announce(`Started ${levelObj.name}. ${levelObj.objective}`);
    el.canvas.focus({ preventScroll: true });
    lastFrameTs = performance.now();
  }

  function restartLevel() {
    AudioEngine.click();
    startLevel(currentLevel, selectedMode, isTutorial);
  }

  function pauseGame() {
    if (screenState !== "playing") return;
    screenState = "paused";
    resetAllControls();
    AudioEngine.stopEngine();
    const env = ENVIRONMENTS[currentLevel.env];
    el.pauseSubtitle.textContent = isTutorial
      ? "Interactive Practice"
      : `Level ${currentLevel.id} · ${env.name}`;
    syncSoundAndGuideLabels();
    applyControlPreferences();
    updateHudLive();
    worldDirty = true;
    openModal("pause-modal", { onEscape: () => { if (!portraitBlocked) resumeGame(); }, initialFocus: el.btnResume });
  }

  function resumeGame() {
    if (screenState !== "paused") return;
    if (portraitBlocked) return;
    closeModal("pause-modal");
    screenState = "playing";
    worldDirty = true;
    lastFrameTs = performance.now();
    el.canvas.focus({ preventScroll: true });
  }

  function goToMainMenu() {
    AudioEngine.click();
    AudioEngine.stopEngine();
    if (hitsFlashTimer) {
      clearTimeout(hitsFlashTimer);
      hitsFlashTimer = null;
    }
    el.hudHitsPill.classList.remove("danger-flash");
    if (el.gameShell) el.gameShell.classList.remove("is-driving");
    resetAllControls();
    closeAllModals();
    el.hud.classList.add("hidden");
    el.menuScreen.classList.remove("hidden");
    screenState = "menu";
    heroDirty = true;
    worldDirty = true;
    refreshMenuUI();
    resizeCanvas();
  }

  function updateHudStatic() {
    const env = ENVIRONMENTS[currentLevel.env];
    const veh = getSelectedVehicle();
    el.hudEnv.textContent = isTutorial ? "Practice Lot" : env.shortName;
    el.hudLevel.textContent = isTutorial ? "Guide" : (selectedMode === "free" ? "Free" : `Lv ${currentLevel.id}`);
    el.hudChallenge.textContent = currentLevel.challenge;
    el.hudObjective.textContent = currentLevel.objective;
    el.hudVehicle.textContent = veh.shortName;
    el.hudTimerLabel.textContent = selectedMode === "time" ? "Left" : "Time";
    el.hudGuide.classList.toggle("active", save.guideOn);
    el.hudGuide.setAttribute("aria-pressed", String(save.guideOn));
    syncSoundAndGuideLabels();
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
  }

  // ==================== SCORING ====================
  function computeLiveScore() {
    const diff = getDifficulty();
    const base = 1000;
    const hitPen = collisions * diff.hitPenalty;
    const boundPen = boundaryTouches * 25;
    const extraShifts = Math.max(0, gearShifts - (currentLevel.target.dir === "reverse" ? 3 : 2));
    const shiftPen = extraShifts * (selectedMode === "precision" ? 28 : 12);
    const alignBonus = Math.round(parkAccuracy * (selectedMode === "precision" ? 2.4 : 1.5));
    const timeBonus = selectedMode === "time"
      ? Math.round(remainingTime * 10)
      : Math.max(0, Math.round(((currentLevel.timeLimit || 60) - levelTime) * 4));
    const cleanBonus = collisions === 0 ? 120 : 0;
    const raw = base + alignBonus + timeBonus + cleanBonus - hitPen - boundPen - shiftPen;
    return Math.max(100, raw);
  }

  function completeParking() {
    if (screenState !== "playing") return;
    screenState = "complete";
    resetAllControls();
    AudioEngine.stopEngine();
    AudioEngine.success();

    spawnConfetti();

    const diff = getDifficulty();
    const score = computeLiveScore();
    const acc = Math.round(parkAccuracy);
    let stars = 1;
    if (score >= diff.star3 && collisions === 0) stars = 3;
    else if (score >= diff.star2 && collisions <= 2) stars = 2;
    else if (score >= diff.star3 && collisions <= 1) stars = 2;

    if (isTutorial) {
      el.resultTitle.textContent = "Practice Complete!";
      el.resultSubtitle.textContent = "You're ready for Career Mode!";
      el.resScore.textContent = String(score);
      el.resAccuracy.textContent = `${acc}%`;
      el.resTime.textContent = formatTime(levelTime);
      el.resHits.textContent = String(collisions);
      el.resBest.textContent = String(score);
      el.resBreakdown.textContent = "Great driving! Launch Career Mode to conquer all 30 levels.";
      renderResultStars(3);
      el.btnResNext.textContent = "Play Career";
      el.btnResNext.hidden = false;
      worldDirty = true;
      openModal("result-modal", { initialFocus: el.btnResNext });
      return;
    }

    if (selectedMode === "free") {
      el.resultTitle.textContent = "Smooth Park!";
      el.resultSubtitle.textContent = `Free Parking · ${ENVIRONMENTS[currentLevel.env].name}`;
      el.resScore.textContent = String(score);
      el.resAccuracy.textContent = `${acc}%`;
      el.resTime.textContent = formatTime(levelTime);
      el.resHits.textContent = String(collisions);
      el.resBest.textContent = String(score);
      el.resBreakdown.textContent = `Gear shifts: ${gearShifts} · Accuracy bonus included`;
      renderResultStars(stars);
      el.btnResNext.textContent = "Another Lot";
      el.btnResNext.hidden = false;
      worldDirty = true;
      openModal("result-modal", { initialFocus: el.btnResNext });
      return;
    }

    // Save progress & records
    const prev = save.levelRecords[currentLevel.id] || { stars: 0, bestScore: 0, bestTime: null, completed: false };
    if (!prev.completed) save.stats.totalCompleted += 1;
    const newBest = Math.max(prev.bestScore, score);
    const newStars = Math.max(prev.stars, stars);
    const newBestTime = prev.bestTime === null ? levelTime : Math.min(prev.bestTime, levelTime);
    save.levelRecords[currentLevel.id] = {
      stars: newStars,
      bestScore: newBest,
      bestTime: newBestTime,
      completed: true
    };
    if (currentLevel.id >= save.unlockedLevel && currentLevel.id < LEVELS.length) {
      save.unlockedLevel = currentLevel.id + 1;
    }
    persistSave();

    const isCareerEnd = currentLevel.id === LEVELS.length && selectedMode === "career";
    el.resultTitle.textContent = isCareerEnd ? "Career Complete!" : "Parked Perfectly!";
    el.resultSubtitle.textContent = isCareerEnd
      ? "All 30 parking challenges mastered!"
      : `Level ${currentLevel.id} · ${currentLevel.name}`;
    el.resScore.textContent = String(score);
    el.resAccuracy.textContent = `${acc}%`;
    el.resTime.textContent = formatTime(levelTime);
    el.resHits.textContent = String(collisions);
    el.resBest.textContent = String(newBest);
    const cleanTxt = collisions === 0 ? " +120 Clean Bonus" : ` -${collisions * diff.hitPenalty} Collision Penalty`;
    el.resBreakdown.textContent = `Shifts: ${gearShifts}${cleanTxt} · ${diff.label} Difficulty`;
    renderResultStars(stars);
    el.btnResNext.textContent = isCareerEnd ? "Replay Level 1" : "Next Level";
    el.btnResNext.hidden = false;
    worldDirty = true;
    openModal("result-modal", { initialFocus: el.btnResNext });
    announce(`Parked perfectly! ${stars} stars. Score ${score}.`);
  }

  function triggerTimeUp() {
    screenState = "timeout";
    resetAllControls();
    AudioEngine.stopEngine();
    AudioEngine.fail();
    el.resultTitle.textContent = "Time's Up!";
    el.resultSubtitle.textContent = `Level ${currentLevel.id} · ${currentLevel.name}`;
    renderResultStars(0);
    el.resScore.textContent = "0";
    el.resAccuracy.textContent = "—";
    el.resTime.textContent = formatTime(levelTime);
    el.resHits.textContent = String(collisions);
    const rec = save.levelRecords[currentLevel.id];
    el.resBest.textContent = rec ? String(rec.bestScore) : "0";
    el.resBreakdown.textContent = "Collisions add a 3-second penalty in Time Challenge. Try a cleaner line!";
    el.btnResNext.hidden = true;
    worldDirty = true;
    openModal("result-modal", { initialFocus: el.btnResRetry });
    announce("Time is up! Tap Retry to try again.");
  }

  function renderResultStars(count) {
    el.resultStars.innerHTML = "";
    for (let i = 1; i <= 3; i++) {
      const span = document.createElement("span");
      span.className = "star-icon" + (i <= count ? " earned" : "");
      span.textContent = "★";
      el.resultStars.appendChild(span);
    }
  }

  function spawnConfetti() {
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const palette = ["#2f80ed", "#e4572e", "#229963", "#f4b400", "#ec4899", "#38bdf8"];
    confetti = [];
    for (let i = 0; i < 65; i++) {
      confetti.push({
        x: currentLevel.target.x,
        y: currentLevel.target.y,
        vx: (Math.random() - 0.5) * 420,
        vy: -140 - Math.random() * 260,
        size: 5 + Math.random() * 6,
        color: palette[i % palette.length],
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 9,
        life: 2.2 + Math.random() * 1.1
      });
    }
  }

  // ==================== TUTORIAL PROGRESSION ====================
  function updateTutorialText() {
    const steps = [
      "Hold Accelerate (W / ↑ or GAS pedal) to drive out smoothly.",
      "Steer Left or Right (A/D, ←/→, or the Steering Wheel) while moving.",
      "Hold Handbrake (Space or PARK) to come to a crisp stop.",
      "Hold Brake / Reverse (S / ↓ or BRAKE/REV pedal) to back up briefly.",
      "Now pull smoothly inside the green P bay and stop!"
    ];
    el.tutStep.textContent = `${Math.min(5, tutorialStep + 1)}/5`;
    el.tutText.textContent = steps[Math.min(4, tutorialStep)];
  }

  function updateTutorial(dt) {
    if (!isTutorial || tutorialStep >= 4) return;
    if (tutorialStep === 0 && input.forward && player.speed > 55) {
      tutorialProgress.fwd += dt;
      if (tutorialProgress.fwd > 0.45) { tutorialStep = 1; updateTutorialText(); AudioEngine.enterBay(); }
    } else if (tutorialStep === 1 && (input.left || input.right || Math.abs(wheelState.value) > 0.12) && Math.abs(player.speed) > 35) {
      tutorialProgress.steer += dt;
      if (tutorialProgress.steer > 0.4) { tutorialStep = 2; updateTutorialText(); AudioEngine.enterBay(); }
    } else if (tutorialStep === 2 && (input.handbrake || input.brakeRev) && Math.abs(player.speed) < 18) {
      tutorialProgress.brake += dt;
      if (tutorialProgress.brake > 0.15) { tutorialStep = 3; updateTutorialText(); AudioEngine.enterBay(); }
    } else if (tutorialStep === 3 && input.brakeRev && player.speed < -25) {
      tutorialProgress.rev += dt;
      if (tutorialProgress.rev > 0.4) { tutorialStep = 4; updateTutorialText(); AudioEngine.enterBay(); }
    }
  }

  // ==================== PHYSICS UPDATE ====================
  function updatePhysics(dt) {
    if (screenState !== "playing") return; // Vehicle must never move when paused or inactive

    const veh = getSelectedVehicle();
    const diff = getDifficulty();
    const obstacles = getActiveObstacles(currentLevel);

    levelTime += dt;
    if (selectedMode === "time") {
      remainingTime -= dt;
      if (remainingTime <= 0) {
        remainingTime = 0;
        triggerTimeUp();
        return;
      }
    }

    if (hitCooldown > 0) hitCooldown -= dt;
    if (hitFlash > 0) hitFlash -= dt;
    if (shakeTime > 0) shakeTime -= dt;

    // 1. Smooth speed-sensitive steering + natural self-centering
    const kbSteer = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const maxSpeedF = veh.maxSpeed * diff.speedMult;
    const speedNorm = Math.min(1, Math.abs(player.speed) / maxSpeedF);
    const effectiveMaxSteer = veh.maxSteer * (1 - speedNorm * 0.28); // nimble when parking, steady at speed
    const sens = save.steerSensitivity || 1.0;

    // Natural wheel spring-back when user isn't dragging the virtual wheel
    if (!wheelState.active) {
      if (Math.abs(wheelState.visualDeg) > 0.2) {
        const returnDegPerSec = (240 + speedNorm * 220) * (0.85 + sens * 0.15);
        const stepDeg = returnDegPerSec * dt;
        if (Math.abs(wheelState.visualDeg) <= stepDeg) wheelState.visualDeg = 0;
        else wheelState.visualDeg -= Math.sign(wheelState.visualDeg) * stepDeg;
        wheelState.value = wheelState.visualDeg / MAX_WHEEL_DEG;
      } else {
        wheelState.visualDeg = 0;
        wheelState.value = 0;
      }
    }

    // Blend wheel & keyboard inputs cleanly without conflict
    const rawSteer = wheelState.active ? wheelState.value : (kbSteer !== 0 ? kbSteer : wheelState.value);
    const targetSteer = rawSteer * effectiveMaxSteer;
    const steerRate = Math.abs(rawSteer) > 0.02
      ? veh.steerRate * sens * (wheelState.active ? 2.4 : 1.0)
      : veh.steerRate * (1.25 + speedNorm * 1.15); // stronger self-centering at speed

    if (player.steerAngle < targetSteer) {
      player.steerAngle = Math.min(targetSteer, player.steerAngle + steerRate * dt);
    } else {
      player.steerAngle = Math.max(targetSteer, player.steerAngle - steerRate * dt);
    }

    // Sync virtual steering wheel visually when driven by keyboard or steering buttons
    if (!wheelState.active) {
      const targetVisualDeg = effectiveMaxSteer > 0.01
        ? (player.steerAngle / effectiveMaxSteer) * MAX_WHEEL_DEG
        : 0;
      updateWheelVisual(targetVisualDeg);
    }

    // 2. Longitudinal acceleration / braking / reverse / handbrake
    const handbrakeHeld = input.handbrake;
    const brakeRevHeld = input.brakeRev;
    let accelerating = false;
    let reversing = false;
    let serviceBraking = false;

    if (handbrakeHeld) {
      if (Math.abs(player.speed) <= 8) {
        player.speed = 0;
        player.lateralVel *= Math.max(0, 1 - 14 * dt);
      } else {
        const hbDecel = veh.brakeDecel * 0.88;
        if (Math.abs(player.speed) <= hbDecel * dt) player.speed = 0;
        else player.speed -= Math.sign(player.speed) * hbDecel * dt;
      }
      wasBrakingForward = false;
      revDelayTimer = 0;
    } else if (input.forward && !brakeRevHeld) {
      wasBrakingForward = false;
      revDelayTimer = 0;
      if (player.speed < -2) {
        // Pressing gas while rolling backward applies crisp braking first
        player.speed += veh.brakeDecel * 0.94 * dt;
        serviceBraking = true;
      } else {
        // Progressive throttle curve: punchy launch tapering smoothly near top speed
        const taper = Math.max(0.32, 1 - 0.55 * speedNorm * speedNorm);
        player.speed += veh.accel * diff.speedMult * taper * dt;
        accelerating = true;
      }
    } else if (brakeRevHeld && !input.forward) {
      if (player.speed > 4) {
        // Moving forward: apply strong realistic service braking
        player.speed = Math.max(0, player.speed - veh.brakeDecel * 0.96 * dt);
        serviceBraking = true;
        wasBrakingForward = true;
        revDelayTimer = 0.14;
      } else if (wasBrakingForward && revDelayTimer > 0) {
        // Brief pause after braking to zero so stops don't accidentally shoot backward
        player.speed = 0;
        revDelayTimer -= dt;
        serviceBraking = true;
      } else {
        wasBrakingForward = false;
        const maxRevR = veh.maxRevSpeed * diff.speedMult;
        const revNorm = Math.min(1, Math.abs(Math.min(0, player.speed)) / maxRevR);
        const revTaper = Math.max(0.38, 1 - 0.45 * revNorm * revNorm);
        player.speed -= veh.revAccel * diff.speedMult * revTaper * dt;
        reversing = true;
      }
    } else {
      wasBrakingForward = false;
      revDelayTimer = 0;
      // Natural rolling resistance + mild aerodynamic drag
      const aeroDrag = veh.drag + 0.0022 * player.speed * player.speed;
      if (Math.abs(player.speed) <= aeroDrag * dt) player.speed = 0;
      else player.speed -= Math.sign(player.speed) * aeroDrag * dt;
    }

    const maxSpeedR = veh.maxRevSpeed * diff.speedMult;
    player.speed = Math.max(-maxSpeedR, Math.min(maxSpeedF, player.speed));
    player.handbrake = handbrakeHeld;
    player.braking = handbrakeHeld || serviceBraking;
    player.reversing = player.speed < -4 || (reversing && player.speed <= 0);
    if (player.speed < -5) {
      lastReverseTime = levelTime;
    }

    // Controlled drifting / lateral slip on handbrake at speed (bounded so car never spins wildly)
    const isDrifting = handbrakeHeld && Math.abs(player.speed) > 48 && Math.abs(player.steerAngle) > 0.08;
    if (isDrifting) {
      const targetSlip = -Math.sign(player.steerAngle) * Math.min(72, Math.abs(player.speed) * 0.42 * Math.sin(Math.abs(player.steerAngle)));
      player.lateralVel += (targetSlip - player.lateralVel) * Math.min(1, dt * 6.5);
    } else {
      const gripDecay = handbrakeHeld ? 4.2 : 12.5;
      player.lateralVel *= Math.max(0, 1 - gripDecay * dt);
      if (Math.abs(player.lateralVel) < 0.8) player.lateralVel = 0;
    }
    player.lateralVel = Math.max(-76, Math.min(76, player.lateralVel));

    // Gear shift counter (D <-> R transitions)
    const curDir = player.speed > 8 ? 1 : (player.speed < -8 ? -1 : 0);
    if (curDir !== 0 && lastGearDir !== 0 && curDir !== lastGearDir) {
      gearShifts += 1;
    }
    if (curDir !== 0) lastGearDir = curDir;

    // 3. Sub-stepped kinematic bicycle movement + lateral drift + SAT collision resolution
    const prevX = player.x;
    const prevY = player.y;
    const prevAngle = player.angle;
    const moveDist = Math.hypot(player.speed, player.lateralVel) * dt;
    const steps = Math.max(1, Math.ceil(moveDist / 4));
    const subDt = dt / steps;
    const hw = veh.length / 2;
    const hh = veh.width / 2;
    let collidedThisFrame = false;
    let boundaryHit = false;

    for (let s = 0; s < steps; s++) {
      if (Math.abs(player.speed) > 0.5) {
        const driftYawBoost = isDrifting ? 1.24 : 1.0;
        const angularVel = (player.speed / veh.wheelbase) * Math.tan(player.steerAngle) * driftYawBoost;
        player.angle = normalizeAngle(player.angle + angularVel * subDt);
      }
      const cosA = Math.cos(player.angle);
      const sinA = Math.sin(player.angle);
      const dx = (cosA * player.speed - sinA * player.lateralVel) * subDt;
      const dy = (sinA * player.speed + cosA * player.lateralVel) * subDt;
      player.x += dx;
      player.y += dy;
      totalDistance += Math.hypot(dx, dy);

      const pObb = { x: player.x, y: player.y, hw, hh, angle: player.angle };

      // Check world boundary walls using all 4 rotated corners
      const corners = getObbCorners(pObb.x, pObb.y, pObb.hw, pObb.hh, pObb.angle);
      let pushX = 0, pushY = 0;
      for (const c of corners) {
        if (c.x < WALL_MARGIN) pushX = Math.max(pushX, WALL_MARGIN - c.x);
        if (c.x > WORLD_W - WALL_MARGIN) pushX = Math.min(pushX, WORLD_W - WALL_MARGIN - c.x);
        if (c.y < WALL_MARGIN) pushY = Math.max(pushY, WALL_MARGIN - c.y);
        if (c.y > WORLD_H - WALL_MARGIN) pushY = Math.min(pushY, WORLD_H - WALL_MARGIN - c.y);
      }
      if (pushX !== 0 || pushY !== 0) {
        player.x += pushX;
        player.y += pushY;
        pObb.x = player.x;
        pObb.y = player.y;
        boundaryHit = true;
        collidedThisFrame = true;
      }

      // Check all obstacles (exact SAT OBB vs OBB / Circle)
      for (const ob of obstacles) {
        let mtv = null;
        if (ob.type === "pillar" || ob.type === "cone") {
          mtv = collideObbCircle(pObb, ob.x, ob.y, ob.r);
        } else {
          const obbB = { x: ob.x, y: ob.y, hw: ob.w / 2, hh: ob.h / 2, angle: ob.angle || 0 };
          mtv = collideObbObb(pObb, obbB);
        }
        if (mtv) {
          player.x += mtv.nx * mtv.depth;
          player.y += mtv.ny * mtv.depth;
          pObb.x = player.x;
          pObb.y = player.y;
          collidedThisFrame = true;
          if (hitCooldown <= 0) {
            bumpPuffs.push({
              x: player.x - mtv.nx * hw * 0.65,
              y: player.y - mtv.ny * hh * 0.65,
              r: 6,
              alpha: 0.9
            });
          }
        }
      }

      // Post-obstacle wall clamp so corner collisions never push the car outside WALL_MARGIN
      const clampedCorners = getObbCorners(pObb.x, pObb.y, pObb.hw, pObb.hh, pObb.angle);
      let cPushX = 0, cPushY = 0;
      for (const c of clampedCorners) {
        if (c.x < WALL_MARGIN) cPushX = Math.max(cPushX, WALL_MARGIN - c.x);
        if (c.x > WORLD_W - WALL_MARGIN) cPushX = Math.min(cPushX, WORLD_W - WALL_MARGIN - c.x);
        if (c.y < WALL_MARGIN) cPushY = Math.max(cPushY, WALL_MARGIN - c.y);
        if (c.y > WORLD_H - WALL_MARGIN) cPushY = Math.min(cPushY, WORLD_H - WALL_MARGIN - c.y);
      }
      if (cPushX !== 0 || cPushY !== 0) {
        player.x += cPushX;
        player.y += cPushY;
      }
    }

    // Add rear-wheel skid marks & light tire smoke when handbraking/drifting at speed
    if (handbrakeHeld && Math.abs(player.speed) > 45 && !collidedThisFrame) {
      const rxOff = -hw * 0.62;
      const ryOff = hh - 2.5;
      const c0 = Math.cos(prevAngle), s0 = Math.sin(prevAngle);
      const c1 = Math.cos(player.angle), s1 = Math.sin(player.angle);
      for (const side of [-1, 1]) {
        const x1 = prevX + rxOff * c0 - side * ryOff * s0;
        const y1 = prevY + rxOff * s0 + side * ryOff * c0;
        const x2 = player.x + rxOff * c1 - side * ryOff * s1;
        const y2 = player.y + rxOff * s1 + side * ryOff * c1;
        skidMarks.push({ x1, y1, x2, y2, alpha: isDrifting ? 0.34 : 0.24 });
      }
      if (skidMarks.length > 140) skidMarks.splice(0, skidMarks.length - 140);
      if (isDrifting && bumpPuffs.length < 18 && Math.random() < dt * 16) {
        bumpPuffs.push({
          x: player.x + rxOff * c1 + (Math.random() - 0.5) * 14,
          y: player.y + rxOff * s1 + (Math.random() - 0.5) * 14,
          r: 4,
          alpha: 0.35
        });
      }
    }
    for (let i = skidMarks.length - 1; i >= 0; i--) {
      skidMarks[i].alpha -= dt * 0.04;
      if (skidMarks[i].alpha <= 0.01) skidMarks.splice(i, 1);
    }

    if (collidedThisFrame) {
      const impactSpeed = Math.abs(player.speed);
      player.speed *= -0.18;
      player.lateralVel *= -0.2;
      if (Math.abs(player.speed) < 12) player.speed = 0;

      if (hitCooldown <= 0 && impactSpeed > 10) {
        hitCooldown = HIT_COOLDOWN;
        hitFlash = 0.42;
        shakeTime = 0.22;
        shakeMag = Math.min(8, 2.5 + impactSpeed / 40);
        if (boundaryHit) boundaryTouches += 1;
        collisions += 1;
        if (!isTutorial && selectedMode !== "free") {
          save.stats.totalCollisions += 1;
          persistSave();
        }
        el.hudHitsPill.classList.add("danger-flash");
        if (hitsFlashTimer) clearTimeout(hitsFlashTimer);
        hitsFlashTimer = setTimeout(() => {
          el.hudHitsPill.classList.remove("danger-flash");
          hitsFlashTimer = null;
        }, 420);
        AudioEngine.collision(Math.min(1, impactSpeed / 160));
        if (selectedMode === "time") {
          remainingTime = Math.max(0, remainingTime - 3);
          if (remainingTime <= 0) {
            updateHudLive();
            triggerTimeUp();
            return;
          }
          showStatus("Collision! -3s Penalty", "hit", 1.2);
          announce("Collision! 3 second penalty.");
        } else {
          showStatus(boundaryHit ? "Boundary Hit!" : "Ouch! Collision!", "hit", 1.1);
          announce(boundaryHit ? "Boundary hit." : "Collision.");
        }
      }
    }

    // 4. Update engine audio
    AudioEngine.updateEngine(
      player.speed / maxSpeedF,
      screenState === "playing",
      player.reversing,
      player.braking,
      dt
    );

    // 5. Evaluate parking completion
    evaluateParking(dt, veh, diff, collidedThisFrame);

    // 6. Update tutorial step
    updateTutorial(dt);

    // 7. Update lightweight particles
    for (let i = bumpPuffs.length - 1; i >= 0; i--) {
      bumpPuffs[i].r += 48 * dt;
      bumpPuffs[i].alpha -= 2.2 * dt;
      if (bumpPuffs[i].alpha <= 0) bumpPuffs.splice(i, 1);
    }

    // 8. Transient status timer
    if (statusMessageTimer > 0) {
      statusMessageTimer -= dt;
      if (statusMessageTimer <= 0 && parkHold === 0) {
        hideHudStatus();
      }
    }

    // 9. Update HUD readouts
    updateHudLive();
  }

  function evaluateParking(dt, veh, diff, collidedThisFrame = false) {
    const t = currentLevel.target;
    const hw = veh.length / 2;
    const hh = veh.width / 2;
    const corners = getObbCorners(player.x, player.y, hw, hh, player.angle);
    const cos = Math.cos(-t.angle);
    const sin = Math.sin(-t.angle);

    const isPrecision = selectedMode === "precision";
    const effectiveMargin = isPrecision ? diff.bayMargin * 0.6 : diff.bayMargin;
    const effectiveAngleTol = isPrecision ? diff.angleTolDeg * 0.7 : diff.angleTolDeg;
    const effectiveMaxSpeed = isPrecision ? diff.maxParkSpeed * 0.75 : diff.maxParkSpeed;

    const allowedHalfL = t.w / 2 + effectiveMargin;
    const allowedHalfW = t.h / 2 + effectiveMargin;

    let allInside = true;
    let centerInside = false;
    for (const c of corners) {
      const rx = c.x - t.x;
      const ry = c.y - t.y;
      const lx = rx * cos - ry * sin;
      const ly = rx * sin + ry * cos;
      if (Math.abs(lx) > allowedHalfL || Math.abs(ly) > allowedHalfW) {
        allInside = false;
      }
    }

    const rcx = player.x - t.x, rcy = player.y - t.y;
    const lcx = rcx * cos - rcy * sin;
    const lcy = rcx * sin + rcy * cos;
    centerInside = Math.abs(lcx) < t.w * 0.65 && Math.abs(lcy) < t.h * 0.65;

    // Angle alignment error respecting required direction
    let angDiff = Math.abs(normalizeAngle(player.angle - t.angle));
    if (t.dir === "either") {
      angDiff = Math.min(angDiff, Math.abs(Math.PI - angDiff));
    }
    const angDeg = (angDiff * 180) / Math.PI;
    const angleOk = angDeg <= effectiveAngleTol;
    const speedOk = Math.abs(player.speed) <= effectiveMaxSpeed;

    // Live accuracy score (0–100)
    const posErr = Math.hypot(lcx / Math.max(1, t.w * 0.5), lcy / Math.max(1, t.h * 0.5));
    const angScore = Math.max(0, 1 - angDeg / 45);
    const posScore = Math.max(0, 1 - posErr * 0.75);
    parkAccuracy = Math.max(0, Math.min(100, (posScore * 0.55 + angScore * 0.45) * 100));

    if (centerInside && !inBayPrev) {
      enteredBayReversing = player.speed < -5 || (levelTime - lastReverseTime) < 1.2;
      reverseWarnedThisEntry = false;
      AudioEngine.enterBay();
    } else if (!centerInside && inBayPrev) {
      enteredBayReversing = false;
      reverseWarnedThisEntry = false;
      holdAnnounced = false;
    }
    inBayPrev = centerInside;

    const reverseOk = t.dir !== "reverse" || enteredBayReversing;

    if (collidedThisFrame) {
      parkHold = 0;
      holdAnnounced = false;
      return;
    }

    if (allInside && angleOk && speedOk && reverseOk) {
      parkHold += dt;
      if (!holdAnnounced) {
        holdAnnounced = true;
        announce("Holding position inside the bay.");
      }
      setHudStatus(`Hold Position... ${Math.round((parkHold / PARK_HOLD_REQUIRED) * 100)}%`, "status-badge status-good");
      statusMessageTimer = 0.2;
      if (parkHold >= PARK_HOLD_REQUIRED) {
        completeParking();
      }
    } else {
      parkHold = Math.max(0, parkHold - dt * 1.8);
      if (parkHold === 0) holdAnnounced = false;
      if (centerInside && !reverseOk) {
        setHudStatus("Reverse into the bay!", "status-badge status-warn");
        statusMessageTimer = 0.15;
        if (!reverseWarnedThisEntry) {
          reverseWarnedThisEntry = true;
          announce("Reverse into the bay!");
        }
      } else if (allInside && !angleOk) {
        setHudStatus(`Adjust Angle (${Math.round(angDeg)}° off)`, "status-badge status-warn");
        statusMessageTimer = 0.15;
      } else if (allInside && angleOk && !speedOk) {
        setHudStatus("Slow Down / Brake!", "status-badge status-warn");
        statusMessageTimer = 0.15;
      } else if (centerInside && !allInside) {
        setHudStatus("Move Fully Inside Bay", "status-badge status-warn");
        statusMessageTimer = 0.15;
      }
    }
  }

  function updateHudLive() {
    const scoreStr = String(computeLiveScore());
    if (scoreStr !== hudCache.score) {
      hudCache.score = scoreStr;
      el.hudScore.textContent = scoreStr;
    }

    const hitsStr = String(collisions);
    if (hitsStr !== hudCache.hits) {
      hudCache.hits = hitsStr;
      el.hudHits.textContent = hitsStr;
    }

    const isTime = selectedMode === "time";
    const timerStr = formatTime(isTime ? Math.ceil(remainingTime) : levelTime);
    if (timerStr !== hudCache.timer) {
      hudCache.timer = timerStr;
      el.hudTimer.textContent = timerStr;
    }
    const warnTime = isTime && remainingTime <= 10;
    if (warnTime !== hudCache.warnTime) {
      hudCache.warnTime = warnTime;
      el.hudTimerPill.classList.toggle("warn-time", warnTime);
    }

    const veh = getSelectedVehicle();
    const diff = getDifficulty();
    const maxSpeedF = veh.maxSpeed * diff.speedMult;
    const kmhVal = Math.round(Math.abs(player.speed) * 0.16);
    const kmhStr = `${kmhVal} KM/H`;
    if (kmhStr !== hudCache.kmh) {
      hudCache.kmh = kmhStr;
      el.teleSpeed.textContent = kmhStr;
    }
    const speedPct = Math.round(Math.min(100, (Math.abs(player.speed) / Math.max(1, maxSpeedF)) * 100));
    if (speedPct !== hudCache.speedPct && el.teleSpeedFill) {
      hudCache.speedPct = speedPct;
      el.teleSpeedFill.style.width = `${speedPct}%`;
    }

    // P / R / N / D gear indicator
    let gear = "N";
    if (screenState === "paused" || parkHold > 0.05 || (player.handbrake && Math.abs(player.speed) <= 4)) {
      gear = "P";
    } else if (player.speed < -3 || (player.reversing && player.speed <= 0)) {
      gear = "R";
    } else if (player.speed > 3 || input.forward) {
      gear = "D";
    }
    const gearCls = gear === "P" ? "gear-p" : gear === "R" ? "gear-r" : gear === "D" ? "gear-d" : "";
    if (gear !== hudCache.gear || gearCls !== hudCache.gearCls) {
      hudCache.gear = gear;
      hudCache.gearCls = gearCls;
      el.teleGear.textContent = gear;
      el.teleGear.classList.remove("gear-d", "gear-r", "gear-p", "gear-b");
      if (gearCls) el.teleGear.classList.add(gearCls);
      cachedGearPips.forEach((pip) => {
        pip.classList.toggle("active", pip.dataset.gear === gear);
      });
    }

    if (Boolean(player.handbrake) !== hudCache.hb && el.teleHbChip) {
      hudCache.hb = Boolean(player.handbrake);
      el.teleHbChip.classList.toggle("hidden", !hudCache.hb);
    }

    const t = currentLevel.target;
    const distStr = `${(Math.hypot(player.x - t.x, player.y - t.y) / PX_PER_METER).toFixed(1)} m`;
    if (distStr !== hudCache.dist) {
      hudCache.dist = distStr;
      el.teleDist.textContent = distStr;
    }

    let angDiff = Math.abs(normalizeAngle(player.angle - t.angle));
    if (t.dir === "either") angDiff = Math.min(angDiff, Math.abs(Math.PI - angDiff));
    const alignStr = `${Math.round((angDiff * 180) / Math.PI)}°`;
    if (alignStr !== hudCache.align) {
      hudCache.align = alignStr;
      el.teleAlign.textContent = alignStr;
    }
  }

  // ==================== WORLD RENDERING ====================
  function renderWorld() {
    const env = ENVIRONMENTS[currentLevel.env];
    const cw = view.cw;
    const ch = view.ch;

    // Surround backdrop (environment lawn / deck / sidewalk tone)
    ctx.fillStyle = env.borderBg;
    ctx.fillRect(0, 0, cw, ch);

    ctx.save();
    let sx = 0, sy = 0;
    if (shakeTime > 0) {
      sx = (Math.random() - 0.5) * 2 * shakeMag;
      sy = (Math.random() - 0.5) * 2 * shakeMag;
    }
    ctx.translate(view.offX + sx, view.offY + sy);
    ctx.scale(view.scale, view.scale);

    // Asphalt surface with cached grain pattern
    ctx.fillStyle = getAsphaltPattern(ctx, env);
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // Subtle driving-lane dashed markings
    ctx.strokeStyle = env.laneDash;
    ctx.lineWidth = 3;
    ctx.setLineDash([22, 18]);
    ctx.beginPath();
    ctx.moveTo(40, WORLD_H / 2);
    ctx.lineTo(WORLD_W - 40, WORLD_H / 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Decorative empty bays
    for (const mb of currentLevel.markings || []) {
      ctx.save();
      ctx.translate(mb.x, mb.y);
      ctx.rotate(mb.angle);
      ctx.strokeStyle = env.stripe;
      ctx.globalAlpha = 0.6;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-mb.w / 2, -mb.h / 2);
      ctx.lineTo(mb.w / 2, -mb.h / 2);
      ctx.lineTo(mb.w / 2, mb.h / 2);
      ctx.moveTo(-mb.w / 2, mb.h / 2);
      ctx.lineTo(mb.w / 2, mb.h / 2);
      ctx.stroke();
      ctx.restore();
    }

    // Road painted arrows
    for (const arr of currentLevel.arrows || []) {
      drawRoadArrow(ctx, arr.x, arr.y, arr.angle, env.stripe);
    }

    // Optional Suggested Driving Path (obstacle-avoiding BFS path)
    if (save.guideOn && suggestedPath.length > 1) {
      drawSuggestedPath(ctx, suggestedPath);
    }

    // Target Parking Bay
    drawTargetBay(ctx, currentLevel.target, env);

    // Subtle handbrake drift skid marks
    if (skidMarks.length > 0) {
      ctx.save();
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      for (const sm of skidMarks) {
        ctx.strokeStyle = `rgba(18, 22, 28, ${sm.alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(sm.x1, sm.y1);
        ctx.lineTo(sm.x2, sm.y2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Obstacles
    const obstacles = getActiveObstacles(currentLevel);
    for (const ob of obstacles) {
      drawObstacle(ctx, ob, env);
    }

    // Perimeter curbs & corner posts
    drawPerimeterCurb(ctx, env);

    // Bump puffs
    for (const p of bumpPuffs) {
      ctx.save();
      ctx.strokeStyle = `rgba(255, 220, 120, ${Math.max(0, p.alpha)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Player Vehicle
    const veh = getSelectedVehicle();
    const col = getSelectedColor();
    drawVehicle(ctx, {
      x: player.x,
      y: player.y,
      angle: player.angle,
      length: veh.length,
      width: veh.width,
      color: col.hex,
      shape: veh.shape,
      steerAngle: player.steerAngle,
      braking: player.braking,
      reversing: player.reversing,
      headlights: true
    });

    // Optional subtle direction compass arrow near player pointing to bay
    if (save.guideOn && screenState === "playing") {
      const dist = Math.hypot(currentLevel.target.x - player.x, currentLevel.target.y - player.y);
      if (dist > 110) {
        const dirAngle = Math.atan2(currentLevel.target.y - player.y, currentLevel.target.x - player.x);
        const ax = player.x + Math.cos(dirAngle) * (veh.length * 0.65 + 14);
        const ay = player.y + Math.sin(dirAngle) * (veh.length * 0.65 + 14);
        ctx.save();
        ctx.translate(ax, ay);
        ctx.rotate(dirAngle);
        ctx.fillStyle = "rgba(74, 222, 128, 0.92)";
        ctx.strokeStyle = "#14532d";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(10, 0);
        ctx.lineTo(-7, -7);
        ctx.lineTo(-3, 0);
        ctx.lineTo(-7, 7);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // Confetti on completion
    for (const cf of confetti) {
      ctx.save();
      ctx.translate(cf.x, cf.y);
      ctx.rotate(cf.rot);
      ctx.fillStyle = cf.color;
      ctx.fillRect(-cf.size / 2, -cf.size / 3, cf.size, cf.size * 0.65);
      ctx.restore();
    }

    // Hit flash border
    if (hitFlash > 0) {
      ctx.strokeStyle = `rgba(217, 56, 78, ${hitFlash * 1.4})`;
      ctx.lineWidth = 14;
      ctx.strokeRect(7, 7, WORLD_W - 14, WORLD_H - 14);
    }

    ctx.restore();
  }

  function drawRoadArrow(ctx, x, y, angle, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.28;
    ctx.beginPath();
    ctx.moveTo(24, 0);
    ctx.lineTo(0, -14);
    ctx.lineTo(4, -5);
    ctx.lineTo(-22, -5);
    ctx.lineTo(-22, 5);
    ctx.lineTo(4, 5);
    ctx.lineTo(0, 14);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawSuggestedPath(ctx, pts) {
    ctx.save();
    ctx.strokeStyle = "rgba(74, 222, 128, 0.52)";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.setLineDash([12, 12]);
    ctx.lineDashOffset = isReducedMotion() ? 0 : -animTime * 28;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  function drawTargetBay(ctx, t, env) {
    const pulse = isReducedMotion() ? 0.5 : 0.5 + 0.5 * Math.sin(animTime * 4.2);
    const holding = parkHold > 0.01;
    const fillCol = holding
      ? "rgba(34, 197, 94, 0.42)"
      : `rgba(74, 222, 128, ${0.18 + pulse * 0.1})`;
    const borderCol = holding ? "#86efac" : "#4ade80";

    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.rotate(t.angle);

    // Bay glow fill
    roundRectPath(ctx, -t.w / 2, -t.h / 2, t.w, t.h, 8);
    ctx.fillStyle = fillCol;
    ctx.fill();

    // Crisp dashed/solid bay border
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = holding ? 4.5 : 3.5;
    if (!holding) ctx.setLineDash([14, 8]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Corner brackets
    ctx.strokeStyle = "#dcfce7";
    ctx.lineWidth = 3.5;
    const bl = 14;
    const corners = [
      [-t.w/2, -t.h/2, 1, 1],
      [t.w/2, -t.h/2, -1, 1],
      [t.w/2, t.h/2, -1, -1],
      [-t.w/2, t.h/2, 1, -1]
    ];
    for (const [cx, cy, sx, sy] of corners) {
      ctx.beginPath();
      ctx.moveTo(cx + sx * bl, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + sy * bl);
      ctx.stroke();
    }

    // Subtle rear-end bumper stripe for reverse parking bays
    if (t.dir === "reverse") {
      ctx.fillStyle = "rgba(253, 224, 71, 0.72)";
      ctx.fillRect(-t.w / 2 + 4, -t.h / 2 + 8, 5, t.h - 16);
    }

    // Center "P" emblem
    ctx.fillStyle = "rgba(220, 252, 231, 0.85)";
    ctx.font = "900 30px 'Trebuchet MS', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("P", 0, 0);

    // Direction chevron painted on front side (+x)
    ctx.fillStyle = t.dir === "reverse" ? "#fde047" : "#dcfce7";
    ctx.beginPath();
    ctx.moveTo(t.w / 2 - 8, 0);
    ctx.lineTo(t.w / 2 - 22, -11);
    ctx.lineTo(t.w / 2 - 22, 11);
    ctx.closePath();
    ctx.fill();

    // Small label inside bay for clarity
    ctx.font = "800 10px 'Trebuchet MS', sans-serif";
    ctx.fillStyle = t.dir === "reverse" ? "#fef08a" : "#dcfce7";
    const label = t.dir === "reverse" ? "REV IN" : t.dir === "either" ? "PARALLEL" : "FRONT →";
    ctx.fillText(label, 0, t.h / 2 - 11);

    // Completion radial progress ring when holding position
    if (holding) {
      const pct = Math.min(1, parkHold / PARK_HOLD_REQUIRED);
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, 24, -Math.PI / 2, -Math.PI / 2 + pct * Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawObstacle(ctx, ob, env) {
    if (ob.type === "car") {
      drawVehicle(ctx, {
        x: ob.x, y: ob.y, angle: ob.angle,
        length: ob.w, width: ob.h,
        color: ob.color, shape: ob.kind || "sedan",
        headlights: false, shadow: true
      });
      return;
    }

    ctx.save();
    ctx.translate(ob.x, ob.y);
    if (ob.angle) ctx.rotate(ob.angle);

    if (ob.type === "wall") {
      // Shadow
      ctx.fillStyle = "rgba(8,14,22,0.38)";
      ctx.fillRect(-ob.w / 2 + 4, -ob.h / 2 + 5, ob.w, ob.h);
      // Concrete block
      roundRectPath(ctx, -ob.w / 2, -ob.h / 2, ob.w, ob.h, 5);
      ctx.fillStyle = "#94a3b8";
      ctx.fill();
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 2.2;
      ctx.stroke();
      // Hazard accent edge
      ctx.strokeStyle = env.accent;
      ctx.lineWidth = 3;
      ctx.strokeRect(-ob.w / 2 + 4, -ob.h / 2 + 4, Math.max(0, ob.w - 8), Math.max(0, ob.h - 8));
    } else if (ob.type === "pillar") {
      ctx.fillStyle = "rgba(8,14,22,0.38)";
      ctx.beginPath(); ctx.arc(3, 5, ob.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#e2e8f0";
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 0, ob.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Safety ring
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, Math.max(4, ob.r - 5), 0, Math.PI * 2); ctx.stroke();
    } else if (ob.type === "cone") {
      ctx.fillStyle = "rgba(8,14,22,0.32)";
      ctx.beginPath(); ctx.arc(2, 3, ob.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#f97316";
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(0, 0, ob.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(0, 0, ob.r * 0.45, 0, Math.PI * 2); ctx.fill();
    } else if (ob.type === "cart") {
      // Shopping cart wireframe
      ctx.fillStyle = "rgba(8,14,22,0.28)";
      ctx.fillRect(-ob.w / 2 + 2, -ob.h / 2 + 3, ob.w, ob.h);
      roundRectPath(ctx, -ob.w / 2, -ob.h / 2, ob.w, ob.h, 3);
      ctx.fillStyle = "#cbd5e1";
      ctx.fill();
      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 1.8;
      ctx.stroke();
      // Red handle
      ctx.strokeStyle = "#dc2626";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-ob.w / 2 + 2, -ob.h / 2 + 2);
      ctx.lineTo(-ob.w / 2 + 2, ob.h / 2 - 2);
      ctx.stroke();
      // Grid bars
      ctx.strokeStyle = "rgba(51,65,85,0.45)";
      ctx.lineWidth = 1;
      for (let gx = -8; gx <= 10; gx += 6) {
        ctx.beginPath(); ctx.moveTo(gx, -ob.h / 2 + 2); ctx.lineTo(gx, ob.h / 2 - 2); ctx.stroke();
      }
    } else if (ob.type === "barrier") {
      ctx.fillStyle = "rgba(8,14,22,0.34)";
      ctx.fillRect(-ob.w / 2 + 3, -ob.h / 2 + 4, ob.w, ob.h);
      roundRectPath(ctx, -ob.w / 2, -ob.h / 2, ob.w, ob.h, 4);
      ctx.fillStyle = "#fef08a";
      ctx.fill();
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 1.8;
      ctx.stroke();
      // Diagonal dark stripes
      ctx.save();
      ctx.clip();
      ctx.fillStyle = "#1e293b";
      const span = Math.max(ob.w, ob.h);
      for (let k = -span; k < span; k += 22) {
        ctx.fillRect(k, -span, 9, span * 2);
      }
      ctx.restore();
    } else if (ob.type === "planter") {
      ctx.fillStyle = "rgba(8,14,22,0.32)";
      roundRectPath(ctx, -ob.w / 2 + 4, -ob.h / 2 + 5, ob.w, ob.h, 12);
      ctx.fill();
      roundRectPath(ctx, -ob.w / 2, -ob.h / 2, ob.w, ob.h, 12);
      ctx.fillStyle = "#cbd5e1";
      ctx.fill();
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 2;
      ctx.stroke();
      roundRectPath(ctx, -ob.w / 2 + 7, -ob.h / 2 + 7, ob.w - 14, ob.h - 14, 8);
      ctx.fillStyle = "#4d8b55";
      ctx.fill();
      // Shrub circles
      ctx.fillStyle = "#62ab67";
      const count = Math.max(1, Math.floor(Math.max(ob.w, ob.h) / 68));
      for (let i = 0; i < count; i++) {
        const horiz = ob.w >= ob.h;
        const pos = ((i + 0.5) / count - 0.5) * ((horiz ? ob.w : ob.h) - 26);
        const rad = Math.min(ob.w, ob.h) * 0.3;
        ctx.beginPath();
        ctx.arc(horiz ? pos : 0, horiz ? 0 : pos, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  function drawPerimeterCurb(ctx, env) {
    ctx.save();
    ctx.fillStyle = env.curb;
    ctx.fillRect(0, 0, WORLD_W, WALL_MARGIN);
    ctx.fillRect(0, WORLD_H - WALL_MARGIN, WORLD_W, WALL_MARGIN);
    ctx.fillRect(0, 0, WALL_MARGIN, WORLD_H);
    ctx.fillRect(WORLD_W - WALL_MARGIN, 0, WALL_MARGIN, WORLD_H);

    ctx.strokeStyle = "#1d2b53";
    ctx.lineWidth = 3;
    ctx.strokeRect(WALL_MARGIN, WALL_MARGIN, WORLD_W - WALL_MARGIN * 2, WORLD_H - WALL_MARGIN * 2);
    ctx.restore();
  }

  // ==================== ANIMATED MENU HERO & VEHICLE PREVIEW ====================
  function renderMenuHero() {
    const c = el.menuHeroCanvas;
    if (!c) return;
    const hctx = heroCtx || sizeAuxCanvas(c, HERO_W, HERO_H);
    if (!hctx) return;
    heroCtx = hctx;
    const w = HERO_W, h = HERO_H;
    const reduced = isReducedMotion();
    hctx.clearRect(0, 0, w, h);
    hctx.fillStyle = "#3a4654";
    hctx.fillRect(0, 0, w, h);

    // Subtle dashes
    hctx.strokeStyle = "rgba(255,255,255,0.35)";
    hctx.lineWidth = 2;
    hctx.setLineDash([10, 8]);
    hctx.beginPath(); hctx.moveTo(10, h / 2); hctx.lineTo(w - 10, h / 2); hctx.stroke();
    hctx.setLineDash([]);

    // Target bay
    hctx.fillStyle = "rgba(74, 222, 128, 0.28)";
    hctx.strokeStyle = "#4ade80";
    hctx.lineWidth = 2;
    roundRectPath(hctx, w - 68, 10, 56, 36, 5);
    hctx.fill(); hctx.stroke();
    hctx.fillStyle = "#dcfce7";
    hctx.font = "900 16px 'Trebuchet MS', sans-serif";
    hctx.textAlign = "center";
    hctx.textBaseline = "middle";
    hctx.fillText("P", w - 40, 28);

    // Parked orange car
    drawVehicle(hctx, {
      x: 52, y: 28, angle: 0, length: 42, width: 22,
      color: "#e4572e", shape: "sedan", headlights: false
    });

    // Animated player car gliding smoothly (static nicely aligned pose under reduced motion)
    const t = reduced ? 0.82 : (Math.sin(animTime * 1.1) + 1) / 2;
    const cx = 56 + t * 142;
    const cy = 67 - Math.pow(t, 2.2) * 39;
    const ca = -Math.pow(t, 1.5) * 0.42;
    const col = getSelectedColor();
    const veh = getSelectedVehicle();
    drawVehicle(hctx, {
      x: cx, y: cy, angle: ca, length: 44, width: 23,
      color: col.hex, shape: veh.shape, steerAngle: reduced ? 0 : -0.22 * (1 - t),
      headlights: true
    });
    heroDirty = false;
  }

  function renderVehiclePreview() {
    if (el.vehiclesModal.classList.contains("hidden")) return;
    const c = el.previewCanvas;
    if (!c) return;
    const pctx = previewCtx || sizeAuxCanvas(c, PREVIEW_W, PREVIEW_H);
    if (!pctx) return;
    previewCtx = pctx;
    const w = PREVIEW_W, h = PREVIEW_H;
    const reduced = isReducedMotion();
    pctx.clearRect(0, 0, w, h);
    pctx.fillStyle = "#374250";
    pctx.fillRect(0, 0, w, h);

    // Painted mini bay lines
    pctx.strokeStyle = "rgba(255,255,255,0.28)";
    pctx.lineWidth = 2;
    pctx.strokeRect(42, 34, w - 84, h - 68);

    const veh = getSelectedVehicle();
    const col = getSelectedColor();
    drawVehicle(pctx, {
      x: w / 2,
      y: h / 2,
      angle: reduced ? 0 : Math.sin(animTime * 0.7) * 0.14,
      length: veh.length,
      width: veh.width,
      color: col.hex,
      shape: veh.shape,
      steerAngle: reduced ? 0 : Math.sin(animTime * 1.9) * 0.45,
      braking: reduced ? false : Math.sin(animTime * 1.5) > 0.65,
      reversing: reduced ? false : Math.sin(animTime * 1.5) < -0.7,
      headlights: true,
      scale: 1.55
    });
    previewDirty = false;
  }

  // ==================== MAIN ANIMATION LOOP (SINGLE RAF) ====================
  function loop(ts) {
    rafId = requestAnimationFrame(loop);
    if (!lastFrameTs) lastFrameTs = ts;
    const dt = Math.min(MAX_DT, Math.max(0.001, (ts - lastFrameTs) / 1000));
    lastFrameTs = ts;
    animTime += dt;

    if (screenState === "playing" && !portraitBlocked) {
      updatePhysics(dt);
    }

    // Update confetti physics even on complete overlay
    for (let i = confetti.length - 1; i >= 0; i--) {
      const cf = confetti[i];
      cf.x += cf.vx * dt;
      cf.y += cf.vy * dt;
      cf.vy += 420 * dt;
      cf.rot += cf.vrot * dt;
      cf.life -= dt;
      if (cf.life <= 0) confetti.splice(i, 1);
    }

    // Render active canvas only when needed
    const shouldRenderWorld =
      (screenState === "playing" && !portraitBlocked) ||
      confetti.length > 0 ||
      worldDirty;
    if (shouldRenderWorld) {
      renderWorld();
      worldDirty = false;
    }

    const reduced = isReducedMotion();
    if (screenState === "menu" && (!reduced || heroDirty)) {
      renderMenuHero();
    }
    if (!el.vehiclesModal.classList.contains("hidden") && (!reduced || previewDirty)) {
      renderVehiclePreview();
    }
  }

  // ==================== MENUS & MODALS ====================
  function getFocusableIn(container) {
    return Array.from(
      container.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')
    ).filter((node) => !node.hidden && node.offsetParent !== null && node.getAttribute("aria-hidden") !== "true");
  }

  function openModal(id, opts = {}) {
    const modalEl = $(id);
    if (!modalEl) return;
    const prevActive = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!activeModalId) fallbackModalTrigger = prevActive;
    activeModalId = id;
    modalEl.classList.remove("hidden");
    const onEscape = typeof opts.onEscape === "function" ? opts.onEscape : () => closeModal(id);
    if (window.GPG && window.GPG.a11y && typeof window.GPG.a11y.trapFocus === "function") {
      window.GPG.a11y.trapFocus(modalEl, {
        initialFocus: opts.initialFocus || null,
        restoreFocus: prevActive || fallbackModalTrigger,
        onEscape
      });
    } else {
      const target = opts.initialFocus || getFocusableIn(modalEl)[0] || modalEl;
      if (target && typeof target.focus === "function") {
        try { target.focus({ preventScroll: true }); } catch { target.focus(); }
      }
    }
  }

  function closeModal(id) {
    const modalEl = $(id);
    if (!modalEl) return;
    modalEl.classList.add("hidden");
    const wasActive = activeModalId === id;
    if (wasActive) activeModalId = null;
    if (window.GPG && window.GPG.a11y && typeof window.GPG.a11y.releaseFocus === "function") {
      if (wasActive) window.GPG.a11y.releaseFocus();
    } else if (wasActive && fallbackModalTrigger && fallbackModalTrigger.isConnected) {
      try { fallbackModalTrigger.focus({ preventScroll: true }); } catch { fallbackModalTrigger.focus(); }
      fallbackModalTrigger = null;
    }
  }

  function closeAllModals() {
    el.vehiclesModal.classList.add("hidden");
    el.levelsModal.classList.add("hidden");
    el.howtoModal.classList.add("hidden");
    el.statsModal.classList.add("hidden");
    el.pauseModal.classList.add("hidden");
    el.resultModal.classList.add("hidden");
    activeModalId = null;
    if (window.GPG && window.GPG.a11y && typeof window.GPG.a11y.releaseFocus === "function") {
      window.GPG.a11y.releaseFocus();
    }
    fallbackModalTrigger = null;
  }

  function getTotalStars() {
    return Object.values(save.levelRecords).reduce((sum, r) => sum + (r.stars || 0), 0);
  }

  function refreshMenuUI() {
    const veh = getSelectedVehicle();
    const col = getSelectedColor();
    el.menuStars.textContent = String(getTotalStars());
    el.menuMaxStars.textContent = String(LEVELS.length * 3);
    el.menuVehicleLabel.textContent = veh.name;
    el.menuColorDot.style.background = col.hex;
    el.menuGuideVal.textContent = save.guideOn ? "ON" : "OFF";

    el.modeOptions.querySelectorAll(".select-chip").forEach((chip) => {
      chip.setAttribute("aria-checked", String(chip.dataset.mode === selectedMode));
    });
    el.diffOptions.querySelectorAll(".select-chip").forEach((chip) => {
      chip.setAttribute("aria-checked", String(chip.dataset.diff === save.difficulty));
    });

    el.freeEnvSection.classList.toggle("hidden", selectedMode !== "free");
    renderFreeEnvPills();

    const labels = {
      career: "Play Career Mode",
      free: "Drive Free Parking",
      time: "Start Time Challenge",
      precision: "Start Precision Mode"
    };
    el.btnPlayLabel.textContent = labels[selectedMode] || "Play";
    syncSoundAndGuideLabels();
    applyControlPreferences();
  }

  function syncSoundAndGuideLabels() {
    document.querySelectorAll(".icon-sound-on").forEach((s) => s.classList.toggle("hidden", !save.soundOn));
    document.querySelectorAll(".icon-sound-off").forEach((s) => s.classList.toggle("hidden", save.soundOn));
    el.hudSound.setAttribute("aria-pressed", String(save.soundOn));
    el.menuSound.setAttribute("aria-pressed", String(save.soundOn));
    el.pauseSoundVal.textContent = save.soundOn ? "ON" : "OFF";
    el.pauseGuideVal.textContent = save.guideOn ? "ON" : "OFF";
    el.menuGuideVal.textContent = save.guideOn ? "ON" : "OFF";
    el.hudGuide.classList.toggle("active", save.guideOn);
    el.hudGuide.setAttribute("aria-pressed", String(save.guideOn));
  }

  function renderFreeEnvPills() {
    el.freeEnvPills.innerHTML = "";
    ENVIRONMENTS.forEach((env, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "env-pill" + (idx === freeEnvIdx ? " active" : "");
      btn.textContent = env.shortName;
      btn.addEventListener("click", () => {
        AudioEngine.click();
        freeEnvIdx = idx;
        renderFreeEnvPills();
      });
      el.freeEnvPills.appendChild(btn);
    });
  }

  function renderGarage() {
    const veh = getSelectedVehicle();
    el.previewVehName.textContent = veh.name;
    el.previewVehDesc.textContent = veh.desc;

    el.previewStatBars.innerHTML = [
      ["Speed", veh.stats.speed],
      ["Handling", veh.stats.handling],
      ["Compact", veh.stats.size],
      ["Braking", veh.stats.braking]
    ].map(([label, val]) => `
      <div class="stat-bar-row">
        <span>${label}</span>
        <div class="stat-track"><div class="stat-fill" style="width:${val}%"></div></div>
      </div>
    `).join("");

    el.colorSwatches.innerHTML = "";
    COLORS.forEach((c) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "color-swatch" + (c.id === save.selectedColor ? " selected" : "");
      b.style.background = c.hex;
      b.title = c.name;
      b.setAttribute("aria-label", c.name);
      b.setAttribute("aria-pressed", String(c.id === save.selectedColor));
      b.addEventListener("click", () => {
        AudioEngine.click();
        save.selectedColor = c.id;
        heroDirty = true;
        previewDirty = true;
        worldDirty = true;
        persistSave();
        renderGarage();
        refreshMenuUI();
      });
      el.colorSwatches.appendChild(b);
    });

    el.vehicleCards.innerHTML = "";
    VEHICLES.forEach((v) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "veh-card" + (v.id === save.selectedVehicle ? " selected" : "");
      card.setAttribute("aria-pressed", String(v.id === save.selectedVehicle));
      card.innerHTML = `<strong>${v.name}</strong><span>${v.length}×${v.width} · ${v.desc}</span>`;
      card.addEventListener("click", () => {
        AudioEngine.click();
        save.selectedVehicle = v.id;
        heroDirty = true;
        previewDirty = true;
        worldDirty = true;
        persistSave();
        renderGarage();
        refreshMenuUI();
      });
      el.vehicleCards.appendChild(card);
    });
  }

  function renderLevelsModal() {
    el.envTabs.innerHTML = "";
    ENVIRONMENTS.forEach((env, idx) => {
      const firstId = idx * 6 + 1;
      const unlocked = selectedMode === "free" || save.unlockedLevel >= firstId;
      const tab = document.createElement("button");
      tab.type = "button";
      tab.setAttribute("role", "tab");
      tab.setAttribute("aria-selected", String(idx === activeLevelTabEnv));
      tab.className = "env-tab" + (idx === activeLevelTabEnv ? " active" : "") + (unlocked ? "" : " locked");
      tab.textContent = env.shortName;
      tab.addEventListener("click", () => {
        AudioEngine.click();
        activeLevelTabEnv = idx;
        renderLevelsModal();
      });
      el.envTabs.appendChild(tab);
    });

    el.levelsGrid.innerHTML = "";
    const envLevels = LEVELS.filter((l) => l.env === activeLevelTabEnv);
    envLevels.forEach((lvl) => {
      const rec = save.levelRecords[lvl.id];
      const unlocked = selectedMode === "free" || lvl.id <= save.unlockedLevel;
      const card = document.createElement("button");
      card.type = "button";
      card.className = "level-card" + (unlocked ? "" : " locked");
      card.disabled = !unlocked;
      const stars = rec ? rec.stars : 0;
      const starStr = unlocked
        ? `${"★".repeat(stars)}${"☆".repeat(3 - stars)}`
        : "🔒";
      card.innerHTML = `
        <div class="level-card-top">
          <span class="level-num">Lv ${lvl.id}</span>
          <span class="level-stars" style="color:${stars > 0 ? "#d97706" : "#94a3b8"}">${starStr}</span>
        </div>
        <div class="level-name">${lvl.name}</div>
        <span class="level-type-tag">${lvl.challenge}</span>
        <span class="level-best">${rec ? `Best: ${rec.bestScore} · ${formatTime(rec.bestTime)}` : (unlocked ? "Not played" : "Complete previous")}</span>
      `;
      if (unlocked) {
        card.addEventListener("click", () => {
          AudioEngine.click();
          startLevel(lvl, selectedMode);
        });
      }
      el.levelsGrid.appendChild(card);
    });
  }

  function renderStatsModal() {
    const completed = Object.values(save.levelRecords).filter((r) => r.completed).length;
    const totalStars = getTotalStars();
    const bestOverall = Object.values(save.levelRecords).reduce((m, r) => Math.max(m, r.bestScore || 0), 0);
    const fastest = Object.values(save.levelRecords).reduce((m, r) => (r.bestTime !== null && r.bestTime < m ? r.bestTime : m), Infinity);
    const unlockedEnvs = Math.min(ENVIRONMENTS.length, Math.ceil(save.unlockedLevel / 6));

    el.statsGrid.innerHTML = [
      ["Levels Completed", `${completed} / ${LEVELS.length}`],
      ["Total Stars", `${totalStars} / ${LEVELS.length * 3}`],
      ["Best Score", String(bestOverall)],
      ["Fastest Park", fastest === Infinity ? "—" : formatTime(fastest)],
      ["Levels Played", String(save.stats.totalPlayed)],
      ["Total Collisions", String(save.stats.totalCollisions)],
      ["Unlocked Lots", `${unlockedEnvs} / ${ENVIRONMENTS.length}`],
      ["Selected Vehicle", getSelectedVehicle().name]
    ].map(([k, v]) => `<div class="stat-tile"><span>${k}</span><strong>${v}</strong></div>`).join("");
  }

  // ==================== EVENT WIRING ====================
  function bindUI() {
    bindTouchControls();

    // Keyboard
    window.addEventListener("keydown", (e) => handleKey(e, true), { passive: false });
    window.addEventListener("keyup", (e) => handleKey(e, false));

    // Prevent stuck controls on blur / visibility / orientation changes
    window.addEventListener("blur", () => {
      resetAllControls();
      AudioEngine.stopEngine();
    });
    document.addEventListener("visibilitychange", () => {
      resetAllControls();
      AudioEngine.stopEngine(document.hidden);
      if (document.hidden && screenState === "playing") {
        pauseGame();
      }
    });
    const onFullscreenChange = () => {
      resizeCanvas();
      checkOrientation();
      worldDirty = true;
    };
    document.addEventListener("fullscreenchange", onFullscreenChange);
    document.addEventListener("webkitfullscreenchange", onFullscreenChange);
    window.addEventListener("resize", () => {
      resizeCanvas();
      checkOrientation();
    });
    window.addEventListener("orientationchange", () => {
      resetAllControls();
      setTimeout(checkOrientation, 120);
      setTimeout(resizeCanvas, 260);
    });

    // Mode & difficulty selectors
    el.modeOptions.addEventListener("click", (e) => {
      const btn = e.target.closest(".select-chip");
      if (!btn) return;
      AudioEngine.click();
      selectedMode = btn.dataset.mode;
      refreshMenuUI();
    });

    el.diffOptions.addEventListener("click", (e) => {
      const btn = e.target.closest(".select-chip");
      if (!btn) return;
      AudioEngine.click();
      save.difficulty = btn.dataset.diff;
      persistSave();
      refreshMenuUI();
    });

    // Play button
    el.btnPlay.addEventListener("click", () => {
      AudioEngine.unlock();
      AudioEngine.click();
      if (isLikelyMobileOrNarrow() && !(document.fullscreenElement || document.webkitFullscreenElement)) {
        toggleFullscreen(true);
      }
      if (selectedMode === "free") {
        const pool = LEVELS.filter((l) => l.env === freeEnvIdx);
        startLevel(pool[0], "free");
      } else {
        const targetId = Math.min(LEVELS.length, Math.max(1, save.unlockedLevel));
        const lvl = LEVELS.find((l) => l.id === targetId) || LEVELS[0];
        startLevel(lvl, selectedMode);
      }
    });

    // Modals
    el.btnOpenVehicles.addEventListener("click", () => {
      AudioEngine.click();
      previewDirty = true;
      renderGarage();
      openModal("vehicles-modal");
    });

    el.btnOpenLevels.addEventListener("click", () => {
      AudioEngine.click();
      activeLevelTabEnv = Math.min(ENVIRONMENTS.length - 1, Math.floor((save.unlockedLevel - 1) / 6));
      renderLevelsModal();
      openModal("levels-modal");
    });

    el.btnOpenHowto.addEventListener("click", () => {
      AudioEngine.click();
      openModal("howto-modal");
    });

    el.btnStartTutorial.addEventListener("click", () => {
      AudioEngine.unlock();
      AudioEngine.click();
      startLevel(TUTORIAL_LEVEL, "free", true);
    });

    el.btnOpenStats.addEventListener("click", () => {
      AudioEngine.click();
      renderStatsModal();
      openModal("stats-modal");
    });

    el.btnResetStats.addEventListener("click", () => {
      if (confirm("Reset all saved progress, stars, and statistics?")) {
        save = defaultSave();
        persistSave();
        renderStatsModal();
        refreshMenuUI();
      }
    });

    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        AudioEngine.click();
        closeModal(btn.dataset.closeModal);
      });
    });

    // Guide toggle
    const toggleGuide = () => {
      AudioEngine.click();
      save.guideOn = !save.guideOn;
      worldDirty = true;
      persistSave();
      syncSoundAndGuideLabels();
    };
    el.hudGuide.addEventListener("click", toggleGuide);
    el.btnToggleGuideMenu.addEventListener("click", toggleGuide);
    el.btnPauseGuide.addEventListener("click", toggleGuide);

    // Steering style & on-screen control settings
    const toggleSteerMode = () => {
      AudioEngine.click();
      save.steerMode = save.steerMode === "buttons" ? "wheel" : "buttons";
      resetAllControls();
      persistSave();
      applyControlPreferences();
    };
    if (el.btnToggleSteerMenu) el.btnToggleSteerMenu.addEventListener("click", toggleSteerMode);
    if (el.btnPauseSteerMode) el.btnPauseSteerMode.addEventListener("click", toggleSteerMode);

    if (el.btnPauseTouchUi) {
      el.btnPauseTouchUi.addEventListener("click", () => {
        AudioEngine.click();
        save.showOnScreenControls = !save.showOnScreenControls;
        resetAllControls();
        persistSave();
        applyControlPreferences();
      });
    }

    if (el.ctrlSensRange) {
      el.ctrlSensRange.addEventListener("input", () => {
        const val = Math.max(0.5, Math.min(1.5, Number(el.ctrlSensRange.value) || 1.0));
        save.steerSensitivity = Math.round(val * 20) / 20;
        applyControlPreferences();
        persistSave();
      });
    }

    // Prevent accidental context menu / pinch-zoom / drag selection on driving surface
    if (el.gameShell) {
      el.gameShell.addEventListener("contextmenu", (e) => {
        if (screenState === "playing") e.preventDefault();
      });
    }

    // Sound toggle
    const toggleSound = () => {
      save.soundOn = !save.soundOn;
      persistSave();
      if (!save.soundOn) AudioEngine.stopEngine(true);
      else {
        AudioEngine.unlock();
        AudioEngine.click();
      }
      syncSoundAndGuideLabels();
    };
    el.hudSound.addEventListener("click", toggleSound);
    el.menuSound.addEventListener("click", toggleSound);
    el.btnPauseSound.addEventListener("click", toggleSound);

    // Fullscreen buttons
    el.hudFs.addEventListener("click", () => toggleFullscreen(false));
    el.menuFs.addEventListener("click", () => toggleFullscreen(false));
    el.btnPauseFs.addEventListener("click", () => toggleFullscreen(false));
    el.btnTryLandscape.addEventListener("click", () => toggleFullscreen(true, true));

    // HUD buttons
    el.hudHome.addEventListener("click", goToMainMenu);
    el.hudPause.addEventListener("click", pauseGame);
    el.hudRestart.addEventListener("click", restartLevel);
    el.tutSkip.addEventListener("click", goToMainMenu);

    // Pause modal
    el.btnResume.addEventListener("click", () => { AudioEngine.click(); resumeGame(); });
    el.btnPauseRestart.addEventListener("click", restartLevel);
    el.btnPauseMenu.addEventListener("click", goToMainMenu);

    // Result modal
    el.btnResNext.addEventListener("click", () => {
      AudioEngine.click();
      if (isTutorial) {
        startLevel(LEVELS[0], "career", false);
      } else if (selectedMode === "free") {
        const pool = LEVELS.filter((l) => l.env === currentLevel.env);
        const curIdx = pool.findIndex((l) => l.id === currentLevel.id);
        startLevel(pool[(curIdx + 1) % pool.length], "free");
      } else if (currentLevel.id < LEVELS.length) {
        startLevel(LEVELS[currentLevel.id], selectedMode);
      } else {
        startLevel(LEVELS[0], selectedMode);
      }
    });
    el.btnResRetry.addEventListener("click", restartLevel);
    el.btnResMenu.addEventListener("click", goToMainMenu);
  }

  // ==================== BOOTSTRAP ====================
  function init() {
    currentLevel = LEVELS[0];
    player = { x: currentLevel.spawn.x, y: currentLevel.spawn.y, angle: currentLevel.spawn.angle, speed: 0, lateralVel: 0, steerAngle: 0, braking: false, reversing: false, handbrake: false };
    suggestedPath = computeSuggestedPath(currentLevel, getSelectedVehicle());
    bindUI();
    refreshMenuUI();
    resizeCanvas();
    checkOrientation();
    lastFrameTs = performance.now();
    rafId = requestAnimationFrame(loop);
  }

  // Expose tiny read-only debug/validation hook for verification tests
  window.__GPVP__ = {
    getLevels: () => LEVELS,
    getVehicles: () => VEHICLES,
    getState: () => ({
      screenState,
      selectedMode,
      levelId: currentLevel.id,
      player: { ...player },
      gear: hudCache.gear || "N",
      kmh: Math.round(Math.abs(player.speed) * 0.16),
      input: { ...input },
      wheelValue: wheelState.value,
      wheelDeg: wheelState.visualDeg,
      steerMode: save.steerMode,
      steerSensitivity: save.steerSensitivity,
      showOnScreenControls: save.showOnScreenControls,
      collisions,
      parkHold,
      parkAccuracy
    }),
    collideObbObb,
    collideObbCircle,
    getObbCorners
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
