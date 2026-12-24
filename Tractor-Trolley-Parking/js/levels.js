/* ============================================================================
   Tractor Trolley Parking — 10 Progressive Hand-Crafted Farmyard Levels
   Rig footprint: 183px long (60 front of rear axle, 123 behind) x 42px wide
   Every spawn & parking bay verified clear of obstacles with realistic turning room.
   ============================================================================ */
(function (root) {
  "use strict";

  // Helper factories
  const bay = (x, y, angleDeg, length, width, mode = "forward", margin = 8, angleTolDeg = 14, hitchTolDeg = 16) => ({
    x, y, angleDeg, length, width, mode, margin, angleTolDeg, hitchTolDeg
  });
  const fence = (x, y, w, h, angleDeg = 0) => ({ type: "fence", x, y, w, h, angleDeg });
  const wall = (x, y, w, h, angleDeg = 0) => ({ type: "wall", x, y, w, h, angleDeg });
  const barn = (x, y, w, h, angleDeg = 0, label = "BARN") => ({ type: "barn", x, y, w, h, angleDeg, label });
  const hay = (x, y, w, h, angleDeg = 0) => ({ type: "hay", x, y, w, h, angleDeg });
  const roundBale = (x, y, r = 20) => ({ type: "roundBale", x, y, r });
  const tree = (x, y, r = 26) => ({ type: "tree", x, y, r });
  const silo = (x, y, r = 38) => ({ type: "silo", x, y, r });
  const cone = (x, y) => ({ type: "cone", x, y, r: 10 });
  const barrier = (x, y, w, h = 16, angleDeg = 0) => ({ type: "barrier", x, y, w, h, angleDeg });
  const parkedTractor = (x, y, angleDeg = 0, color = "#c8431e") => ({
    type: "parkedTractor", x, y, w: 74, h: 40, angleDeg, color
  });
  const parkedTruck = (x, y, angleDeg = 0, color = "#3b82f6") => ({
    type: "parkedTruck", x, y, w: 112, h: 46, angleDeg, color
  });
  const road = (x, y, w, h, angleDeg = 0) => ({ x, y, w, h, angleDeg });
  const arrow = (x, y, angleDeg = 0, kind = "fwd") => ({ x, y, angleDeg, kind });

  const LEVELS = [
    // ==================== LEVEL 1: BASIC PARKING ====================
    {
      id: 1,
      name: "Basic Parking",
      subtitle: "Drive straight forward and park both tractor & trolley.",
      mode: "forward",
      parTime: 24,
      worldW: 1320,
      worldH: 760,
      wallMargin: 24,
      theme: "meadow",
      cargo: "hay",
      spawn: { x: 260, y: 380, angleDeg: 0 },
      bay: bay(980, 380, 0, 246, 86, "forward", 12, 16, 18),
      roads: [
        road(660, 380, 1180, 160, 0)
      ],
      arrows: [
        arrow(480, 380, 0, "fwd"),
        arrow(710, 380, 0, "fwd")
      ],
      obstacles: [
        fence(980, 240, 280, 16, 0),
        fence(980, 520, 280, 16, 0),
        hay(640, 180, 88, 42, 0),
        hay(640, 580, 88, 42, 0),
        tree(180, 130, 32),
        tree(360, 110, 28),
        tree(200, 630, 34),
        tree(1180, 120, 30),
        tree(1190, 640, 32),
        roundBale(460, 610, 22),
        roundBale(820, 130, 20),
        barn(1180, 380, 96, 190, 0, "SHED")
      ]
    },

    // ==================== LEVEL 2: REVERSE PARKING ====================
    {
      id: 2,
      name: "Reverse Parking",
      subtitle: "Reverse the full tractor-trolley back into the loading bay.",
      mode: "reverse",
      parTime: 32,
      worldW: 1320,
      worldH: 760,
      wallMargin: 24,
      theme: "farmyard",
      cargo: "crates",
      // Spawn on right facing RIGHT (+X); target bay is on LEFT facing RIGHT (+X) -> pure reverse in!
      spawn: { x: 960, y: 380, angleDeg: 0 },
      bay: bay(320, 380, 0, 240, 82, "reverse", 10, 14, 16),
      roads: [
        road(660, 380, 1160, 155, 0)
      ],
      arrows: [
        arrow(710, 380, 180, "rev"),
        arrow(530, 380, 180, "rev")
      ],
      obstacles: [
        fence(320, 245, 290, 16, 0),
        fence(320, 515, 290, 16, 0),
        barn(110, 380, 96, 230, 0, "LOADING"),
        cone(480, 290),
        cone(480, 470),
        hay(760, 190, 100, 46, 0),
        hay(760, 570, 100, 46, 0),
        parkedTractor(1060, 165, 180, "#2563eb"),
        tree(1180, 620, 32),
        tree(520, 110, 30),
        roundBale(940, 610, 22)
      ]
    },

    // ==================== LEVEL 3: LEFT TURN PARKING ====================
    {
      id: 3,
      name: "Left Turn Parking",
      subtitle: "Swing wide before turning left so the trolley clears the corner.",
      mode: "forward",
      parTime: 34,
      worldW: 1360,
      worldH: 820,
      wallMargin: 24,
      theme: "meadow",
      cargo: "hay",
      spawn: { x: 250, y: 610, angleDeg: 0 },
      bay: bay(980, 220, -90, 232, 80, "forward", 9, 14, 16),
      roads: [
        road(600, 610, 940, 148, 0),
        road(980, 420, 170, 540, 0)
      ],
      arrows: [
        arrow(520, 610, 0, "fwd"),
        arrow(810, 610, -25, "fwd"),
        arrow(980, 440, -90, "fwd")
      ],
      obstacles: [
        // Inside corner hay/fence block
        hay(560, 340, 160, 110, 0),
        fence(730, 390, 16, 170, 0),
        cone(830, 480),
        // Outside flanking bay props
        parkedTractor(845, 220, -90, "#c8431e"),
        parkedTruck(1135, 220, -90, "#475569"),
        tree(220, 200, 36),
        tree(360, 140, 30),
        tree(1210, 660, 34),
        silo(190, 400, 42),
        roundBale(1180, 470, 22)
      ]
    },

    // ==================== LEVEL 4: RIGHT TURN PARKING ====================
    {
      id: 4,
      name: "Right Turn Parking",
      subtitle: "Guide the trolley around the right bend without clipping bales.",
      mode: "forward",
      parTime: 36,
      worldW: 1360,
      worldH: 820,
      wallMargin: 24,
      theme: "harvest",
      cargo: "grain",
      spawn: { x: 250, y: 200, angleDeg: 0 },
      bay: bay(980, 585, 90, 232, 80, "forward", 9, 14, 16),
      roads: [
        road(600, 200, 940, 148, 0),
        road(980, 400, 170, 540, 0)
      ],
      arrows: [
        arrow(530, 200, 0, "fwd"),
        arrow(810, 200, 25, "fwd"),
        arrow(980, 375, 90, "fwd")
      ],
      obstacles: [
        wall(560, 460, 320, 36, 0),
        fence(730, 390, 16, 150, 0),
        hay(450, 590, 140, 60, 0),
        cone(830, 325),
        parkedTruck(845, 585, 90, "#0284c7"),
        parkedTractor(1125, 585, 90, "#ca8a04"),
        barn(210, 580, 150, 120, 0, "SILO SHED"),
        tree(1210, 150, 34),
        tree(1180, 320, 28),
        roundBale(280, 390, 24)
      ]
    },

    // ==================== LEVEL 5: NARROW PARKING ====================
    {
      id: 5,
      name: "Narrow Parking",
      subtitle: "Thread the needle into a tight bay flanked by parked vehicles.",
      mode: "forward",
      parTime: 40,
      worldW: 1380,
      worldH: 780,
      wallMargin: 24,
      theme: "farmyard",
      cargo: "crates",
      spawn: { x: 240, y: 500, angleDeg: 0 },
      bay: bay(1030, 390, 0, 222, 68, "forward", 6, 10, 12),
      roads: [
        road(680, 390, 1220, 240, 0)
      ],
      arrows: [
        arrow(480, 450, -10, "fwd"),
        arrow(740, 390, 0, "fwd")
      ],
      obstacles: [
        // Tight bay walls formed by parked vehicles + barriers
        parkedTruck(1030, 295, 0, "#dc2626"),
        parkedTruck(1030, 485, 0, "#2563eb"),
        barrier(1185, 390, 18, 170, 0),
        // Mid-lane chicane forcing a gentle alignment shift
        barrier(600, 255, 160, 18, 0),
        hay(620, 585, 140, 50, 0),
        cone(860, 330),
        cone(860, 450),
        tree(190, 160, 34),
        tree(400, 130, 28),
        tree(1260, 140, 32),
        tree(1260, 640, 32),
        roundBale(360, 665, 22)
      ]
    },

    // ==================== LEVEL 6: S-SHAPED PATH ====================
    {
      id: 6,
      name: "S-Shaped Path",
      subtitle: "Keep your speed smooth through the S-curve to tame trolley swing.",
      mode: "forward",
      parTime: 46,
      worldW: 1480,
      worldH: 860,
      wallMargin: 24,
      theme: "meadow",
      cargo: "hay",
      spawn: { x: 220, y: 660, angleDeg: 0 },
      bay: bay(1220, 210, 0, 234, 78, "forward", 8, 12, 14),
      roads: [
        road(360, 660, 560, 132, 0),
        road(730, 435, 620, 132, -40),
        road(1120, 210, 560, 132, 0)
      ],
      arrows: [
        arrow(430, 660, 0, "fwd"),
        arrow(640, 535, -38, "fwd"),
        arrow(860, 330, -36, "fwd"),
        arrow(1030, 210, 0, "fwd")
      ],
      obstacles: [
        // Lower-left upper barrier
        fence(320, 495, 340, 16, 0),
        hay(330, 380, 140, 54, 0),
        // Upper-right lower barrier
        fence(1140, 365, 360, 16, 0),
        hay(1160, 475, 140, 54, 0),
        // Diagonal corridor guardrails
        barrier(580, 370, 220, 16, -42),
        barrier(900, 505, 220, 16, -42),
        // Outer farm props
        silo(190, 220, 42),
        barn(1270, 670, 150, 110, 0, "DEPOT"),
        tree(520, 140, 32),
        tree(740, 130, 28),
        tree(880, 740, 34),
        tree(1040, 710, 28),
        cone(560, 600),
        cone(940, 270)
      ]
    },

    // ==================== LEVEL 7: REVERSE CORNER PARKING ====================
    {
      id: 7,
      name: "Reverse Corner Parking",
      subtitle: "Back around the corner! Steer opposite to swing the trolley tail in.",
      mode: "reverse",
      parTime: 55,
      worldW: 1420,
      worldH: 860,
      wallMargin: 24,
      theme: "harvest",
      cargo: "grain",
      // Tractor starts along bottom horizontal lane facing RIGHT (+X);
      // target bay is vertical along the left-top side facing UP (-90) OR bottom-right facing DOWN (90).
      // Best intuitive corner reverse: spawn at (920, 640) facing RIGHT (0), reverse left and pivot trailer UP into bay at (410, 290) facing DOWN (90)!
      // Wait: if tractor faces RIGHT (0), reversing goes LEFT (-X). Steering LEFT pushes trailer tail UP? No:
      // Steer LEFT while reversing -> tractor rear goes UP, trailer tail goes DOWN.
      // Steer RIGHT while reversing -> tractor rear goes DOWN, trailer tail goes UP (into top bay at x=420, y=280)!
      // Wait let's make bay orientation 90 (front of tractor pointing DOWN toward the exit lane, trolley rear pointing UP toward the barn wall!).
      spawn: { x: 960, y: 635, angleDeg: 0 },
      bay: bay(430, 265, 90, 228, 80, "reverse", 9, 13, 15),
      roads: [
        road(740, 635, 1180, 165, 0),
        road(430, 410, 185, 580, 0)
      ],
      arrows: [
        arrow(740, 635, 180, "rev"),
        arrow(565, 595, -135, "rev"),
        arrow(430, 440, -90, "rev")
      ],
      obstacles: [
        // Inside corner obstacle forcing proper reverse corner pivot
        hay(690, 390, 140, 74, 0),
        fence(585, 390, 16, 175, 0),
        // Barn backing the bay
        barn(430, 88, 220, 86, 0, "GRAIN BAY"),
        // Side barriers flanking the vertical bay
        fence(285, 270, 16, 220, 0),
        cone(530, 515),
        cone(325, 515),
        // Yard scenery
        parkedTractor(1090, 280, 90, "#059669"),
        silo(1220, 220, 44),
        tree(180, 160, 34),
        tree(160, 420, 30),
        roundBale(1180, 450, 22),
        roundBale(1040, 420, 20)
      ]
    },

    // ==================== LEVEL 8: ADVANCED PARKING ====================
    {
      id: 8,
      name: "Advanced Parking",
      subtitle: "Tight obstacle yard requiring pull-forward & reverse maneuvers.",
      mode: "reverse",
      parTime: 65,
      worldW: 1460,
      worldH: 880,
      wallMargin: 24,
      theme: "farmyard",
      cargo: "crates",
      spawn: { x: 250, y: 220, angleDeg: 0 },
      bay: bay(1160, 665, 180, 224, 72, "reverse", 7, 11, 13),
      roads: [
        road(730, 220, 1220, 150, 0),
        road(730, 665, 1220, 150, 0),
        road(730, 440, 220, 520, 0)
      ],
      arrows: [
        arrow(500, 220, 0, "fwd"),
        arrow(730, 440, 90, "fwd"),
        arrow(950, 665, 0, "rev")
      ],
      obstacles: [
        // Central divider buildings/walls
        wall(370, 440, 330, 56, 0),
        wall(1090, 440, 320, 56, 0),
        // Tight approach obstacles on lower lane
        parkedTruck(1160, 575, 0, "#d97706"),
        barrier(1315, 665, 18, 175, 0),
        fence(920, 795, 240, 16, 0),
        // Obstacles in center passage
        cone(620, 360),
        cone(840, 520),
        hay(240, 680, 120, 52, 0),
        parkedTractor(1140, 150, 180, "#2563eb"),
        tree(1280, 160, 32),
        roundBale(520, 780, 24),
        barn(210, 440, 120, 100, 0, "TOOL")
      ]
    },

    // ==================== LEVEL 9: SILO COURTYARD ====================
    {
      id: 9,
      name: "Silo Courtyard",
      subtitle: "Loop around the central grain silos and line up on the angled bay.",
      mode: "forward",
      parTime: 58,
      worldW: 1480,
      worldH: 880,
      wallMargin: 24,
      theme: "harvest",
      cargo: "grain",
      spawn: { x: 250, y: 690, angleDeg: 0 },
      bay: bay(1165, 250, -30, 226, 74, "forward", 8, 12, 14),
      roads: [
        road(550, 690, 820, 130, 0),
        road(950, 500, 150, 460, 0),
        road(730, 240, 820, 130, 0)
      ],
      arrows: [
        arrow(560, 690, 0, "fwd"),
        arrow(950, 500, -90, "fwd"),
        arrow(1035, 315, -30, "fwd")
      ],
      obstacles: [
        // Central twin silos
        silo(610, 440, 48),
        silo(735, 440, 44),
        hay(430, 440, 110, 50, 90),
        // Angled bay flankers
        fence(1070, 135, 210, 16, -30),
        fence(1245, 350, 210, 16, -30),
        cone(970, 195),
        cone(1090, 390),
        parkedTruck(1230, 660, 180, "#0f766e"),
        tree(210, 200, 36),
        tree(360, 160, 30),
        roundBale(210, 440, 26),
        roundBale(1340, 470, 24)
      ]
    },

    // ==================== LEVEL 10: HARVEST MASTER ====================
    {
      id: 10,
      name: "Harvest Master",
      subtitle: "The ultimate challenge: reverse the rig into the tight harvest dock!",
      mode: "reverse",
      parTime: 78,
      worldW: 1540,
      worldH: 900,
      wallMargin: 24,
      theme: "farmyard",
      cargo: "crates",
      spawn: { x: 260, y: 205, angleDeg: 0 },
      bay: bay(1240, 705, 180, 220, 68, "reverse", 6, 10, 12),
      roads: [
        road(770, 205, 1280, 145, 0),
        road(1240, 455, 175, 580, 0),
        road(770, 705, 1220, 145, 0)
      ],
      arrows: [
        arrow(560, 205, 0, "fwd"),
        arrow(1240, 420, 90, "fwd"),
        arrow(950, 705, 0, "fwd")
      ],
      obstacles: [
        // Central farm complex
        barn(690, 455, 290, 130, 0, "HARVEST"),
        silo(420, 455, 44),
        silo(980, 455, 44),
        // Tight reverse bay guards
        fence(1240, 610, 230, 16, 0),
        fence(1240, 800, 230, 16, 0),
        parkedTruck(1260, 520, 0, "#b91c1c"),
        // Chicane cones along bottom lane
        cone(560, 650),
        cone(860, 755),
        cone(1090, 635),
        // Side props
        parkedTractor(210, 695, 0, "#ca8a04"),
        hay(1090, 115, 110, 40, 0),
        tree(1410, 170, 34),
        tree(1420, 440, 30),
        roundBale(210, 455, 24)
      ]
    }
  ];

  const THEMES = {
    meadow: {
      paper: "#eef5ec",
      gridMinor: "rgba(92, 134, 98, 0.14)",
      gridMajor: "rgba(62, 102, 70, 0.24)",
      road: "#576270",
      roadEdge: "#cbd5e1",
      laneDash: "rgba(255, 255, 255, 0.48)",
      grassPatch: "rgba(130, 180, 120, 0.18)"
    },
    farmyard: {
      paper: "#f4f2ea",
      gridMinor: "rgba(145, 125, 92, 0.15)",
      gridMajor: "rgba(110, 92, 62, 0.25)",
      road: "#525864",
      roadEdge: "#d6d3c4",
      laneDash: "rgba(250, 204, 21, 0.50)",
      grassPatch: "rgba(182, 160, 110, 0.16)"
    },
    harvest: {
      paper: "#f7f3e8",
      gridMinor: "rgba(180, 130, 60, 0.14)",
      gridMajor: "rgba(148, 102, 42, 0.24)",
      road: "#4d5662",
      roadEdge: "#e7dec8",
      laneDash: "rgba(251, 191, 36, 0.52)",
      grassPatch: "rgba(234, 179, 8, 0.12)"
    }
  };

  root.TTPLevels = {
    LEVELS,
    THEMES
  };
})(typeof window !== "undefined" ? window : globalThis);
