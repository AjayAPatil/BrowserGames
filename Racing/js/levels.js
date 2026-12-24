/* ============================================================================
   Racing – Ultimate Vehicle Adventure — 50 Level Configuration System
   Exactly 50 progressively challenging levels across 10 themed stages.
   ============================================================================ */
(function (global) {
  "use strict";

  const STAGES = [
    { id: 1, name: "Beginner Driving", range: "1–5", color: "#22c55e" },
    { id: 2, name: "Basic Road Challenges", range: "6–10", color: "#10b981" },
    { id: 3, name: "Slopes and Hills", range: "11–15", color: "#eab308" },
    { id: 4, name: "Highway Racing", range: "16–20", color: "#3b82f6" },
    { id: 5, name: "Mountain Driving", range: "21–25", color: "#64748b" },
    { id: 6, name: "Advanced Road Challenges", range: "26–30", color: "#f97316" },
    { id: 7, name: "Special Racing Tracks", range: "31–35", color: "#a855f7" },
    { id: 8, name: "Extreme Driving", range: "36–40", color: "#06b6d4" },
    { id: 9, name: "Expert Challenges", range: "41–45", color: "#ef4444" },
    { id: 10, name: "Ultimate Racing", range: "46–50", color: "#facc15" }
  ];

  // Helper to estimate fair star time targets based on total distance & difficulty
  function makeLevel(def) {
    const stageIdx = Math.ceil(def.id / 5);
    let estLen = 0;
    let hasLoop = false;
    def.sections.forEach((s) => {
      if (s.type === "loop") {
        hasLoop = true;
        estLen += Math.PI * 2 * (s.radius || 22) + 40;
      } else {
        estLen += s.len || 120;
      }
    });
    estLen += 50; // start + finish runout

    // Fair baseline targets tuned for standard Car (~32 m/s avg)
    const diffMult = 1 + (stageIdx - 1) * 0.05;
    const goldTime = def.goldTime || Math.round((estLen / 30) * diffMult);
    const silverTime = def.silverTime || Math.round(goldTime * 1.45);
    const bronzeTime = def.bronzeTime || Math.round(goldTime * 2.25);

    return Object.assign({
      stage: stageIdx,
      stageName: STAGES[stageIdx - 1].name,
      weather: "clear",
      env: "countryside",
      surface: "asphalt",
      defaultWidth: 12,
      defaultLanes: 2,
      trafficCount: 0,
      obstacleDensity: 0,
      obstacleTypes: [],
      hasLoop,
      estLengthM: Math.round(estLen),
      starTimes: {
        three: goldTime,
        two: silverTime,
        one: bronzeTime
      }
    }, def);
  }

  const LEVELS = [
    // ── STAGE 1: Beginner Driving (1–5) ──────────────────────────────────────
    makeLevel({
      id: 1, name: "Straight Road", desc: "Flat and wide road. Learn acceleration and braking!",
      env: "countryside", surface: "asphalt", defaultWidth: 14, defaultLanes: 3,
      sections: [{ len: 420, curve: 0, slope: 0 }]
    }),
    makeLevel({
      id: 2, name: "Long Straight Road", desc: "Slightly longer flat stretch to test top speed.",
      env: "village", surface: "asphalt", defaultWidth: 13.5, defaultLanes: 2,
      sections: [{ len: 640, curve: 0, slope: 0 }]
    }),
    makeLevel({
      id: 3, name: "Gentle Left Turn", desc: "Ease smoothly through a sweeping left corner.",
      env: "countryside", surface: "asphalt", defaultWidth: 13, defaultLanes: 2,
      sections: [
        { len: 180, curve: 0 },
        { len: 220, curve: -0.0055 },
        { len: 180, curve: 0 }
      ]
    }),
    makeLevel({
      id: 4, name: "Gentle Right Turn", desc: "Guide your vehicle cleanly around a right bend.",
      env: "forest", surface: "asphalt", defaultWidth: 13, defaultLanes: 2,
      sections: [
        { len: 180, curve: 0 },
        { len: 220, curve: 0.0055 },
        { len: 180, curve: 0 }
      ]
    }),
    makeLevel({
      id: 5, name: "Small Speed Bumps", desc: "Straight road with gentle speed breakers. Watch your suspension!",
      env: "village", surface: "asphalt", defaultWidth: 13, defaultLanes: 2,
      sections: [
        { len: 160, curve: 0 },
        { len: 300, curve: 0, speedBumps: 4 },
        { len: 160, curve: 0 }
      ]
    }),

    // ── STAGE 2: Basic Road Challenges (6–10) ────────────────────────────────
    makeLevel({
      id: 6, name: "Sharp Left Corner", desc: "Brake early before entering the tight left bend.",
      env: "countryside", surface: "asphalt", defaultWidth: 12, defaultLanes: 2,
      sections: [
        { len: 200, curve: 0 },
        { len: 150, curve: -0.0115 },
        { len: 200, curve: 0 }
      ]
    }),
    makeLevel({
      id: 7, name: "Sharp Right Corner", desc: "Hold a smooth racing line through the sharp right turn.",
      env: "village", surface: "asphalt", defaultWidth: 12, defaultLanes: 2,
      sections: [
        { len: 200, curve: 0 },
        { len: 150, curve: 0.0115 },
        { len: 200, curve: 0 }
      ]
    }),
    makeLevel({
      id: 8, name: "Multiple Gentle Corners", desc: "Flow rhythmically through back-to-back curves.",
      env: "forest", surface: "asphalt", defaultWidth: 12, defaultLanes: 2,
      sections: [
        { len: 120, curve: 0 },
        { len: 160, curve: 0.0065 },
        { len: 160, curve: -0.0068 },
        { len: 160, curve: 0.0062 },
        { len: 140, curve: 0 }
      ]
    }),
    makeLevel({
      id: 9, name: "Narrow Road", desc: "Stay centered between the edges on this tight lane.",
      env: "forest", surface: "dirt", defaultWidth: 8.2, defaultLanes: 1,
      obstacleDensity: 0.15, obstacleTypes: ["cone"],
      sections: [
        { len: 180, curve: 0 },
        { len: 180, curve: -0.005 },
        { len: 180, curve: 0.0055 },
        { len: 140, curve: 0 }
      ]
    }),
    makeLevel({
      id: 10, name: "Multiple Speed Bumps", desc: "Control speed over speed breakers and road cones.",
      env: "village", surface: "asphalt", defaultWidth: 11.5, defaultLanes: 2,
      obstacleDensity: 0.25, obstacleTypes: ["cone", "pothole"],
      sections: [
        { len: 200, curve: 0, speedBumps: 4 },
        { len: 160, curve: 0.0065, speedBumps: 2 },
        { len: 220, curve: -0.004, speedBumps: 4 },
        { len: 120, curve: 0 }
      ]
    }),

    // ── STAGE 3: Slopes and Hills (11–15) ────────────────────────────────────
    makeLevel({
      id: 11, name: "Small Uphill Road", desc: "First hill climb! Heavy vehicles need steady throttle.",
      env: "countryside", surface: "asphalt", defaultWidth: 12, defaultLanes: 2,
      sections: [
        { len: 140, slope: 0 },
        { len: 260, slope: 0.10 },
        { len: 180, slope: 0.02 },
        { len: 120, slope: 0 }
      ]
    }),
    makeLevel({
      id: 12, name: "Small Downhill Road", desc: "Gravity boosts your speed downhill — use the brake!",
      env: "forest", surface: "asphalt", defaultWidth: 12, defaultLanes: 2,
      sections: [
        { len: 120, slope: 0 },
        { len: 300, slope: -0.11, curve: 0.003 },
        { len: 200, slope: -0.04, curve: -0.004 },
        { len: 140, slope: 0 }
      ]
    }),
    makeLevel({
      id: 13, name: "Continuous Uphill Road", desc: "A long steady ascent where climbing torque shines.",
      env: "mountain", surface: "asphalt", defaultWidth: 11.5, defaultLanes: 2,
      sections: [
        { len: 100, slope: 0 },
        { len: 240, slope: 0.12, curve: 0.003 },
        { len: 240, slope: 0.15, curve: -0.003 },
        { len: 160, slope: 0.08 }
      ]
    }),
    makeLevel({
      id: 14, name: "Steep Mountain Climb", desc: "Conquer a steep mountain ridge! Tractor excels here.",
      env: "mountain", surface: "rocky", defaultWidth: 11, defaultLanes: 2,
      obstacleDensity: 0.2, obstacleTypes: ["rock"],
      sections: [
        { len: 100, slope: 0.04 },
        { len: 220, slope: 0.20, curve: -0.004 },
        { len: 220, slope: 0.22, curve: 0.004 },
        { len: 140, slope: 0.06 }
      ]
    }),
    makeLevel({
      id: 15, name: "Uphill & Downhill Pass", desc: "Rollercoaster mountain road with climbs and plunges.",
      env: "mountain", surface: "asphalt", defaultWidth: 11.5, defaultLanes: 2,
      sections: [
        { len: 160, slope: 0.14, curve: 0.004 },
        { len: 180, slope: -0.15, curve: -0.005 },
        { len: 200, slope: 0.18, curve: 0.005 },
        { len: 180, slope: -0.12, curve: 0 },
        { len: 120, slope: 0 }
      ]
    }),

    // ── STAGE 4: Highway Racing (16–20) ──────────────────────────────────────
    makeLevel({
      id: 16, name: "Straight Highway", desc: "Wide open 4-lane expressway. Floor the accelerator!",
      env: "highway", surface: "highway", defaultWidth: 16.5, defaultLanes: 4,
      sections: [{ len: 900, curve: 0, slope: 0 }]
    }),
    makeLevel({
      id: 17, name: "Highway with Gentle Curves", desc: "High-speed sweeping bends across the open valley.",
      env: "highway", surface: "highway", defaultWidth: 16, defaultLanes: 4,
      sections: [
        { len: 200, curve: 0 },
        { len: 240, curve: 0.0045 },
        { len: 240, curve: -0.0048 },
        { len: 220, curve: 0.0038 },
        { len: 180, curve: 0 }
      ]
    }),
    makeLevel({
      id: 18, name: "Highway with Traffic", desc: "Weave safely past slower moving vehicles.",
      env: "highway", surface: "highway", defaultWidth: 15.5, defaultLanes: 3,
      trafficCount: 10,
      sections: [
        { len: 250, curve: 0 },
        { len: 250, curve: -0.003 },
        { len: 250, curve: 0.003 },
        { len: 220, curve: 0 }
      ]
    }),
    makeLevel({
      id: 19, name: "Multi-Lane Highway", desc: "Fast 4-lane overtake sprint through busy traffic.",
      env: "highway", surface: "highway", defaultWidth: 17, defaultLanes: 4,
      trafficCount: 16,
      sections: [
        { len: 260, curve: 0, slope: 0.03 },
        { len: 260, curve: 0.004, slope: -0.03 },
        { len: 260, curve: -0.0035, slope: 0.02 },
        { len: 220, curve: 0 }
      ]
    }),
    makeLevel({
      id: 20, name: "Highway Turns & Traffic", desc: "Sharp highway interchanges packed with moving cars.",
      env: "highway", surface: "highway", defaultWidth: 15, defaultLanes: 3,
      trafficCount: 18,
      sections: [
        { len: 200, curve: 0 },
        { len: 190, curve: 0.009 },
        { len: 190, curve: -0.009 },
        { len: 220, curve: 0.006, slope: 0.05 },
        { len: 180, curve: 0 }
      ]
    }),

    // ── STAGE 5: Mountain Driving (21–25) ────────────────────────────────────
    makeLevel({
      id: 21, name: "Mountain Sharp Turns", desc: "Crisp high-altitude corners overlooking deep valleys.",
      env: "mountain", surface: "asphalt", defaultWidth: 11, defaultLanes: 2,
      obstacleDensity: 0.15, obstacleTypes: ["rock"],
      sections: [
        { len: 150, slope: 0.08, curve: 0 },
        { len: 160, slope: 0.06, curve: 0.011 },
        { len: 160, slope: -0.05, curve: -0.011 },
        { len: 160, slope: 0.07, curve: 0.009 },
        { len: 150, slope: 0 }
      ]
    }),
    makeLevel({
      id: 22, name: "Narrow Mountain Road", desc: "Tight cliffside lane — keep smooth steering input.",
      env: "mountain", surface: "rocky", defaultWidth: 7.8, defaultLanes: 1,
      obstacleDensity: 0.25, obstacleTypes: ["rock", "cone"],
      sections: [
        { len: 180, slope: 0.09, curve: -0.006 },
        { len: 180, slope: 0.04, curve: 0.008 },
        { len: 180, slope: -0.08, curve: -0.007 },
        { len: 180, slope: 0.06, curve: 0.006 }
      ]
    }),
    makeLevel({
      id: 23, name: "Hairpin Bends", desc: "Sweeping U-turn hairpins demand braking before each apex.",
      env: "mountain", surface: "asphalt", defaultWidth: 10.5, defaultLanes: 2,
      sections: [
        { len: 130, slope: 0.05 },
        { len: 190, curve: 0.016, slope: 0.06 },
        { len: 130, curve: 0, slope: 0.04 },
        { len: 190, curve: -0.016, slope: -0.05 },
        { len: 140, curve: 0, slope: 0 }
      ]
    }),
    makeLevel({
      id: 24, name: "Steep Mountain Climb", desc: "Long brutal climb with winding tunnel section.",
      env: "mountain", surface: "asphalt", defaultWidth: 10.5, defaultLanes: 2,
      obstacleDensity: 0.22, obstacleTypes: ["rock", "pothole"],
      sections: [
        { len: 180, slope: 0.16, curve: 0.006 },
        { len: 220, slope: 0.10, curve: -0.004, structure: "tunnel", env: "tunnel" },
        { len: 220, slope: 0.19, curve: 0.007 },
        { len: 150, slope: 0.05 }
      ]
    }),
    makeLevel({
      id: 25, name: "Difficult Mountain Pass", desc: "Combine hairpins, narrow ledges, rocks, and steep drops.",
      env: "mountain", surface: "rocky", defaultWidth: 9.4, defaultLanes: 2,
      obstacleDensity: 0.35, obstacleTypes: ["rock", "barrier", "pothole"],
      sections: [
        { len: 140, slope: 0.12, curve: -0.008 },
        { len: 170, slope: 0.15, curve: 0.015 },
        { len: 160, slope: -0.14, curve: -0.013, env: "tunnel", structure: "tunnel" },
        { len: 180, slope: 0.14, curve: 0.012 },
        { len: 140, slope: -0.06, curve: 0 }
      ]
    }),

    // ── STAGE 6: Advanced Road Challenges (26–30) ────────────────────────────
    makeLevel({
      id: 26, name: "Zigzag Road", desc: "Rapid left-right-left slalom! Stay light on the wheel.",
      env: "countryside", surface: "asphalt", defaultWidth: 11, defaultLanes: 2,
      sections: [
        { len: 120, curve: 0.012 },
        { len: 120, curve: -0.012 },
        { len: 120, curve: 0.012 },
        { len: 120, curve: -0.012 },
        { len: 120, curve: 0.012 },
        { len: 120, curve: -0.010 },
        { len: 120, curve: 0 }
      ]
    }),
    makeLevel({
      id: 27, name: "S-Curve Road", desc: "Long, fast flowing S-curves designed for smooth rhythm.",
      env: "track", surface: "track", defaultWidth: 12.5, defaultLanes: 2,
      sections: [
        { len: 220, curve: 0.0095 },
        { len: 220, curve: -0.0095 },
        { len: 220, curve: 0.0095 },
        { len: 220, curve: -0.0095 }
      ]
    }),
    makeLevel({
      id: 28, name: "Multiple Elevations", desc: "Crest, dip, climb, and dive over rolling hills.",
      env: "forest", surface: "asphalt", defaultWidth: 11.5, defaultLanes: 2,
      sections: [
        { len: 140, slope: 0.16 },
        { len: 140, slope: -0.17 },
        { len: 140, slope: 0.19, curve: 0.005 },
        { len: 140, slope: -0.18, curve: -0.005 },
        { len: 140, slope: 0.14 },
        { len: 140, slope: -0.10 }
      ]
    }),
    makeLevel({
      id: 29, name: "Narrow Bridge", desc: "Cross a soaring narrow suspension bridge over water!",
      env: "bridge", surface: "asphalt", defaultWidth: 7.4, defaultLanes: 1,
      sections: [
        { len: 140, slope: 0.08, env: "countryside", width: 11 },
        { len: 460, slope: 0.0, curve: 0, structure: "bridge", env: "bridge", width: 7.4 },
        { len: 160, slope: -0.06, env: "countryside", width: 11 }
      ]
    }),
    makeLevel({
      id: 30, name: "Bridge with Sharp Turns", desc: "Keep steady precision on curving elevated bridge spans.",
      env: "bridge", surface: "asphalt", defaultWidth: 8.6, defaultLanes: 2,
      obstacleDensity: 0.18, obstacleTypes: ["cone", "barrier"],
      sections: [
        { len: 150, slope: 0.10, curve: 0.005, env: "countryside", width: 11 },
        { len: 200, slope: 0, curve: 0.011, structure: "bridge", env: "bridge", width: 8.6 },
        { len: 200, slope: 0, curve: -0.011, structure: "bridge", env: "bridge", width: 8.6 },
        { len: 180, slope: -0.08, curve: 0.004, structure: "bridge", env: "bridge", width: 9.2 }
      ]
    }),

    // ── STAGE 7: Special Racing Tracks (31–35) ───────────────────────────────
    makeLevel({
      id: 31, name: "Circular Racing Track", desc: "Full 360-degree oval circuit! Lean into the curve.",
      env: "track", surface: "track", defaultWidth: 14, defaultLanes: 3,
      sections: [
        { len: 100, curve: 0 },
        { len: 760, curve: 0.00826 }, // ~2π radians full circle
        { len: 100, curve: 0 }
      ]
    }),
    makeLevel({
      id: 32, name: "Figure-Eight Track", desc: "Iconic figure-8 circuit with an elevated overpass crossing!",
      env: "track", surface: "track", defaultWidth: 13.5, defaultLanes: 3,
      sections: [
        { len: 120, slope: 0.08, curve: 0.003 },
        { len: 380, curve: 0.0115, slope: -0.02 },
        { len: 130, slope: 0.09, structure: "bridge", env: "bridge" },
        { len: 380, curve: -0.0115, slope: -0.02 },
        { len: 120, slope: 0 }
      ]
    }),
    makeLevel({
      id: 33, name: "Looped Road", desc: "Dramatic corkscrew loop road soaring over the valley!",
      env: "track", surface: "track", defaultWidth: 13, defaultLanes: 2,
      sections: [
        { len: 160, curve: 0, boostPad: true },
        { type: "loop", radius: 20, width: 13, lanes: 2, env: "track", side: 1 },
        { len: 220, curve: 0.006, slope: 0.05 },
        { len: 180, curve: -0.005, slope: -0.04 }
      ]
    }),
    makeLevel({
      id: 34, name: "Full 360-Degree Loop", desc: "Hit full throttle and ride completely upside down!",
      env: "track", surface: "track", defaultWidth: 13.5, defaultLanes: 2,
      sections: [
        { len: 200, curve: 0, boostPad: true },
        { type: "loop", radius: 24, width: 13.5, lanes: 2, env: "track", side: 1 },
        { len: 240, curve: 0.004 }
      ]
    }),
    makeLevel({
      id: 35, name: "Multiple Loop Racing Track", desc: "Two towering back-to-back 360° loops with speed pads!",
      env: "track", surface: "track", defaultWidth: 13, defaultLanes: 2,
      sections: [
        { len: 180, curve: 0, boostPad: true },
        { type: "loop", radius: 22, width: 13, lanes: 2, env: "track", side: 1 },
        { len: 180, curve: 0.004, boostPad: true },
        { type: "loop", radius: 23, width: 13, lanes: 2, env: "track", side: -1 },
        { len: 180, curve: 0 }
      ]
    }),

    // ── STAGE 8: Extreme Driving (36–40) ─────────────────────────────────────
    makeLevel({
      id: 36, name: "Desert Highway", desc: "Blazing sun, drifting sand haze, and long desert straights.",
      env: "desert", surface: "sand", weather: "sandstorm", defaultWidth: 13.5, defaultLanes: 2,
      obstacleDensity: 0.25, obstacleTypes: ["rock", "cone"],
      trafficCount: 6,
      sections: [
        { len: 240, curve: 0.002 },
        { len: 240, curve: -0.005, slope: 0.06 },
        { len: 240, curve: 0.006, slope: -0.05 },
        { len: 200, curve: 0 }
      ]
    }),
    makeLevel({
      id: 37, name: "Snow Mountain Road", desc: "Falling snow and slippery ice! Gentle steering saves time.",
      env: "snow", surface: "snow", weather: "snow", defaultWidth: 11.5, defaultLanes: 2,
      obstacleDensity: 0.22, obstacleTypes: ["rock", "tree"],
      sections: [
        { len: 180, slope: 0.09, curve: 0.006 },
        { len: 200, slope: 0.04, curve: -0.009 },
        { len: 200, slope: -0.08, curve: 0.008 },
        { len: 180, slope: 0.05, curve: -0.004 }
      ]
    }),
    makeLevel({
      id: 38, name: "Rainy Highway", desc: "Heavy rain cuts visibility and road grip. Watch traffic!",
      env: "highway", surface: "asphalt", weather: "rain", defaultWidth: 15, defaultLanes: 3,
      trafficCount: 14, obstacleDensity: 0.2, obstacleTypes: ["pothole", "barrier"],
      sections: [
        { len: 220, curve: 0 },
        { len: 220, curve: 0.0065 },
        { len: 220, curve: -0.0068 },
        { len: 220, curve: 0.004 }
      ]
    }),
    makeLevel({
      id: 39, name: "Rocky Mountain Road", desc: "Boulders, uneven dirt, potholes, and steep rocky ridges.",
      env: "rocky", surface: "rocky", weather: "dust", defaultWidth: 10.5, defaultLanes: 2,
      obstacleDensity: 0.40, obstacleTypes: ["rock", "pothole", "tree"],
      sections: [
        { len: 180, slope: 0.14, curve: -0.006, speedBumps: 3 },
        { len: 200, slope: 0.08, curve: 0.011, speedBumps: 2 },
        { len: 200, slope: -0.10, curve: -0.010 },
        { len: 160, slope: 0.06 }
      ]
    }),
    makeLevel({
      id: 40, name: "Steep Mountain Sharp Turns", desc: "Snowy summit climb with tight hairpins and sudden gusts.",
      env: "snow", surface: "snow", weather: "snow", defaultWidth: 10, defaultLanes: 2,
      obstacleDensity: 0.30, obstacleTypes: ["rock", "barrier"],
      sections: [
        { len: 160, slope: 0.18, curve: 0.010 },
        { len: 180, slope: 0.15, curve: -0.014 },
        { len: 180, slope: -0.12, curve: 0.014 },
        { len: 160, slope: 0.14, curve: -0.009 }
      ]
    }),

    // ── STAGE 9: Expert Challenges (41–45) ───────────────────────────────────
    makeLevel({
      id: 41, name: "Mountain Highway Traffic", desc: "Fast mountain expressway crowded with overtaking traffic.",
      env: "mountain", surface: "highway", defaultWidth: 14, defaultLanes: 3,
      trafficCount: 18,
      sections: [
        { len: 220, slope: 0.11, curve: 0.005 },
        { len: 220, slope: -0.09, curve: -0.009, structure: "tunnel", env: "tunnel" },
        { len: 220, slope: 0.12, curve: 0.009 },
        { len: 200, slope: -0.06, curve: -0.006 }
      ]
    }),
    makeLevel({
      id: 42, name: "Narrow Road Obstacles", desc: "Construction zone slalom through barriers, cones & trees!",
      env: "construction", surface: "dirt", defaultWidth: 8.8, defaultLanes: 2,
      obstacleDensity: 0.52, obstacleTypes: ["barrier", "cone", "construction", "tree"],
      sections: [
        { len: 180, curve: 0.005, speedBumps: 3 },
        { len: 180, curve: -0.007 },
        { len: 180, curve: 0.008, speedBumps: 2 },
        { len: 180, curve: -0.005 }
      ]
    }),
    makeLevel({
      id: 43, name: "Multiple Hairpin Bends", desc: "Four consecutive hairpins climbing high through the clouds.",
      env: "mountain", surface: "asphalt", weather: "rain", defaultWidth: 10.2, defaultLanes: 2,
      obstacleDensity: 0.25, obstacleTypes: ["rock", "cone"],
      sections: [
        { len: 110, slope: 0.08 },
        { len: 170, curve: 0.017, slope: 0.09 },
        { len: 170, curve: -0.017, slope: 0.08 },
        { len: 170, curve: 0.016, slope: -0.07 },
        { len: 170, curve: -0.016, slope: -0.05 },
        { len: 110, curve: 0 }
      ]
    }),
    makeLevel({
      id: 44, name: "Loops and Elevations", desc: "Rollercoaster highway combining climbs, drops, and a loop!",
      env: "track", surface: "track", defaultWidth: 13.5, defaultLanes: 3,
      trafficCount: 10,
      sections: [
        { len: 180, slope: 0.14, curve: 0.005 },
        { len: 180, slope: -0.15, boostPad: true },
        { type: "loop", radius: 23, width: 13.5, lanes: 2, env: "track", side: 1 },
        { len: 180, slope: 0.12, curve: -0.008 },
        { len: 160, slope: -0.08, structure: "bridge", env: "bridge" }
      ]
    }),
    makeLevel({
      id: 45, name: "Mixed Terrain Racing", desc: "Race across asphalt, desert sand, snow, rocky dirt, and forest!",
      env: "countryside", surface: "asphalt", defaultWidth: 11.5, defaultLanes: 2,
      obstacleDensity: 0.35, obstacleTypes: ["rock", "pothole", "tree", "cone"],
      sections: [
        { len: 170, env: "countryside", surface: "asphalt", curve: 0.005 },
        { len: 180, env: "desert", surface: "sand", curve: -0.007 },
        { len: 180, env: "snow", surface: "snow", curve: 0.008 },
        { len: 180, env: "rocky", surface: "rocky", slope: 0.12, curve: -0.008 },
        { len: 170, env: "forest", surface: "dirt", slope: -0.07 }
      ]
    }),

    // ── STAGE 10: Ultimate Racing (46–50) ────────────────────────────────────
    makeLevel({
      id: 46, name: "Extreme Mountain Climbing", desc: "Relentless summit expedition with ice, boulders, and cliffs.",
      env: "snow", surface: "rocky", weather: "snow", defaultWidth: 10.5, defaultLanes: 2,
      obstacleDensity: 0.38, obstacleTypes: ["rock", "barrier", "pothole"],
      sections: [
        { len: 200, slope: 0.21, curve: 0.008 },
        { len: 200, slope: 0.22, curve: -0.011 },
        { len: 180, slope: 0.12, curve: 0.012, structure: "tunnel", env: "tunnel" },
        { len: 200, slope: 0.20, curve: -0.009 },
        { len: 160, slope: -0.10, curve: 0.004 }
      ]
    }),
    makeLevel({
      id: 47, name: "Advanced Highway Racing", desc: "High-speed rainy night-sky expressway packed with traffic.",
      env: "highway", surface: "highway", weather: "rain", defaultWidth: 15.5, defaultLanes: 4,
      trafficCount: 22, obstacleDensity: 0.25, obstacleTypes: ["barrier", "construction", "cone"],
      sections: [
        { len: 240, curve: 0.006, slope: 0.04 },
        { len: 240, curve: -0.009, slope: -0.05 },
        { len: 240, curve: 0.009, structure: "bridge", env: "bridge" },
        { len: 240, curve: -0.007, slope: 0.06 },
        { len: 200, curve: 0 }
      ]
    }),
    makeLevel({
      id: 48, name: "Multiple Loop Adventure", desc: "Three thrilling 360° loops linking sky bridges and tunnels!",
      env: "track", surface: "track", defaultWidth: 13.5, defaultLanes: 2,
      sections: [
        { len: 150, boostPad: true },
        { type: "loop", radius: 22, width: 13.5, lanes: 2, env: "track", side: 1 },
        { len: 160, structure: "bridge", env: "bridge", boostPad: true },
        { type: "loop", radius: 24, width: 13.5, lanes: 2, env: "track", side: -1 },
        { len: 160, structure: "tunnel", env: "tunnel", boostPad: true },
        { type: "loop", radius: 21, width: 13.5, lanes: 2, env: "track", side: 1 },
        { len: 160, curve: 0 }
      ]
    }),
    makeLevel({
      id: 49, name: "Extreme Mixed Terrain", desc: "Sand, snow, rocks, construction cones, traffic, and hairpins!",
      env: "desert", surface: "sand", weather: "dust", defaultWidth: 11.5, defaultLanes: 2,
      trafficCount: 12, obstacleDensity: 0.42, obstacleTypes: ["rock", "barrier", "construction", "pothole", "tree"],
      sections: [
        { len: 180, env: "desert", surface: "sand", curve: 0.007 },
        { len: 180, env: "construction", surface: "dirt", curve: -0.010, speedBumps: 3 },
        { len: 180, env: "snow", surface: "snow", slope: 0.14, curve: 0.012 },
        { len: 180, env: "rocky", surface: "rocky", slope: -0.11, curve: -0.012 },
        { len: 180, env: "bridge", surface: "asphalt", structure: "bridge", width: 9.5 }
      ]
    }),
    makeLevel({
      id: 50, name: "Ultimate Vehicle Challenge", desc: "Grand finale combining every road, terrain, weather, traffic, and 360° loop!",
      env: "countryside", surface: "asphalt", weather: "rain", defaultWidth: 13, defaultLanes: 3,
      trafficCount: 16, obstacleDensity: 0.35, obstacleTypes: ["cone", "rock", "barrier", "pothole", "construction"],
      sections: [
        { len: 160, env: "village", surface: "asphalt", curve: 0.005, speedBumps: 2 },
        { len: 180, env: "mountain", surface: "rocky", slope: 0.16, curve: -0.011 },
        { len: 170, env: "bridge", surface: "asphalt", structure: "bridge", curve: 0.008, width: 10.5 },
        { len: 160, env: "tunnel", surface: "asphalt", structure: "tunnel", boostPad: true },
        { type: "loop", radius: 24, width: 13.5, lanes: 2, env: "track", side: 1 },
        { len: 180, env: "snow", surface: "snow", slope: -0.10, curve: -0.010 },
        { len: 180, env: "desert", surface: "sand", curve: 0.009 },
        { len: 200, env: "highway", surface: "highway", width: 15, lanes: 3 }
      ]
    })
  ];

  function getLevelById(id) {
    const idx = Math.max(0, Math.min(LEVELS.length - 1, (parseInt(id, 10) || 1) - 1));
    return LEVELS[idx];
  }

  function getLevelsByStage(stageId) {
    return LEVELS.filter((l) => l.stage === stageId);
  }

  global.LevelSystem = {
    STAGES,
    LEVELS,
    TOTAL_LEVELS: LEVELS.length,
    getLevelById,
    getLevelsByStage
  };
})(window);
