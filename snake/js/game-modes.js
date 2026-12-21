/* ============================================================================
   Graph Paper Snake — Game Modes, Difficulties & Fair Obstacle Generation
   ============================================================================ */
(function (root) {
  'use strict';

  var SG = (root.SnakeGame = root.SnakeGame || {});

  var DIFFICULTIES = {
    easy: {
      id: 'easy',
      label: 'Easy',
      baseDelay: 210,
      minDelay: 125,
      boostDelay: 110,
      comboWindow: 5.5,
      speedStepMs: 8,
      obstacleBase: 4,
      obstacleWaveStep: 2,
      obstacleCap: 14,
      desc: 'Relaxed pace with wide combo timing'
    },
    normal: {
      id: 'normal',
      label: 'Normal',
      baseDelay: 150,
      minDelay: 88,
      boostDelay: 80,
      comboWindow: 4.5,
      speedStepMs: 7,
      obstacleBase: 6,
      obstacleWaveStep: 3,
      obstacleCap: 20,
      desc: 'Balanced classic feel'
    },
    hard: {
      id: 'hard',
      label: 'Hard',
      baseDelay: 112,
      minDelay: 68,
      boostDelay: 62,
      comboWindow: 4.0,
      speedStepMs: 6,
      obstacleBase: 10,
      obstacleWaveStep: 3,
      obstacleCap: 26,
      desc: 'Quick reflexes & tighter rhythm'
    },
    expert: {
      id: 'expert',
      label: 'Expert',
      baseDelay: 84,
      minDelay: 54,
      boostDelay: 48,
      comboWindow: 3.5,
      speedStepMs: 5,
      obstacleBase: 12,
      obstacleWaveStep: 4,
      obstacleCap: 32,
      desc: 'Fast, demanding precision'
    }
  };

  var DIFFICULTY_ORDER = ['easy', 'normal', 'hard', 'expert'];

  var MODES = {
    classic: {
      id: 'classic',
      name: 'Classic',
      shortName: 'Classic',
      icon: '🐍',
      wrap: false,
      hasObstacles: false,
      timeLimitSec: 0,
      speedRamp: false,
      allowPowerups: false,
      summary: 'Walls & self-collision. Pure competitive scoring (power-ups off).'
    },
    endless: {
      id: 'endless',
      name: 'Endless',
      shortName: 'Endless',
      icon: '∞',
      wrap: true,
      hasObstacles: false,
      timeLimitSec: 0,
      speedRamp: true,
      speedRampEvery: 10,
      allowPowerups: true,
      summary: 'Wrap through edges! Gradual speed-up with power-ups enabled.'
    },
    time: {
      id: 'time',
      name: 'Time Challenge',
      shortName: 'Time 60s',
      icon: '⏱',
      wrap: false,
      hasObstacles: false,
      timeLimitSec: 60,
      speedRamp: false,
      allowPowerups: false,
      summary: '60-second rush! Collect the most points before time expires.'
    },
    obstacle: {
      id: 'obstacle',
      name: 'Obstacle Challenge',
      shortName: 'Obstacles',
      icon: '▦',
      wrap: false,
      hasObstacles: true,
      timeLimitSec: 0,
      speedRamp: true,
      speedRampEvery: 12,
      allowPowerups: true,
      obstacleWaveEvery: 6,
      summary: 'Navigate graph-paper blocks that grow more complex each wave.'
    },
    survival: {
      id: 'survival',
      name: 'Survival',
      shortName: 'Survival',
      icon: '⚡',
      wrap: false,
      hasObstacles: false,
      timeLimitSec: 0,
      speedRamp: true,
      speedRampEvery: 6,
      timeSpeedRampSec: 15,
      allowPowerups: true,
      summary: 'Speed climbs over time and food. Chase your longest survival record!'
    }
  };

  var MODE_ORDER = ['classic', 'endless', 'time', 'obstacle', 'survival'];

  function getMode(id) {
    return MODES[id] || MODES.classic;
  }

  function getDifficulty(id) {
    return DIFFICULTIES[id] || DIFFICULTIES.normal;
  }

  // BFS global connectivity check: guarantees every non-blocked cell reachable
  // from snake head stays connected & food is reachable (no closed-off pockets).
  function isBoardConnected(cols, rows, blockedSet, startX, startY, targetFood, extraIdx) {
    var total = cols * rows;
    var visited = new Uint8Array(total);
    var queue = new Int32Array(total);

    var openTotal = 0;
    for (var i = 0; i < total; i++) {
      if (i === extraIdx || blockedSet[i] === 2) continue;
      openTotal++;
    }
    var sIdx = startY * cols + startX;
    if (sIdx === extraIdx || blockedSet[sIdx] === 2) return false;

    var qH = 0, qT = 0;
    queue[qT++] = sIdx;
    visited[sIdx] = 1;
    var reached = 1;
    var targetIdx = targetFood ? (targetFood[1] * cols + targetFood[0]) : -1;
    var reachedTarget = targetIdx === -1;
    if (sIdx === targetIdx) reachedTarget = true;

    while (qH < qT) {
      var cur = queue[qH++];
      var cx = cur % cols;
      var cy = (cur / cols) | 0;
      var neighbors = [];
      if (cx > 0) neighbors.push(cur - 1);
      if (cx + 1 < cols) neighbors.push(cur + 1);
      if (cy > 0) neighbors.push(cur - cols);
      if (cy + 1 < rows) neighbors.push(cur + cols);

      for (var n = 0; n < neighbors.length; n++) {
        var ni = neighbors[n];
        if (visited[ni] || ni === extraIdx || blockedSet[ni] === 2) continue;
        visited[ni] = 1;
        queue[qT++] = ni;
        reached++;
        if (ni === targetIdx) reachedTarget = true;
      }
    }

    // All non-obstacle cells must remain in a single connected component
    return reachedTarget && reached === openTotal;
  }

  // Generate fair initial obstacle patterns scaled to grid size & difficulty
  function generateInitialObstacles(cols, rows, snake, difficultyId, food) {
    var diff = getDifficulty(difficultyId);
    var maxCap = Math.min(diff.obstacleCap, Math.floor((cols * rows) * 0.1));
    var targetCount = Math.min(diff.obstacleBase, maxCap);
    var blocks = [];
    var occ = new Uint8Array(cols * rows);
    var hx = snake[0][0], hy = snake[0][1];

    function isSafeZone(x, y) {
      // Keep spawn corridor clear (4 cells ahead, 2 around head/body)
      if (y === hy && x >= hx && x <= hx + 5) return true;
      for (var i = 0; i < snake.length; i++) {
        if (Math.abs(x - snake[i][0]) <= 1 && Math.abs(y - snake[i][1]) <= 1) return true;
      }
      if (food && x === food[0] && y === food[1]) return true;
      // Keep outer ring clear so player always has a highway
      if (x <= 1 || y <= 1 || x >= cols - 2 || y >= rows - 2) return true;
      return false;
    }

    function tryAdd(x, y) {
      if (blocks.length >= targetCount) return false;
      if (x < 0 || y < 0 || x >= cols || y >= rows) return false;
      var i = y * cols + x;
      if (occ[i] === 2 || isSafeZone(x, y)) return false;
      if (!isBoardConnected(cols, rows, occ, hx, hy, food, i)) return false;
      occ[i] = 2;
      blocks.push([x, y]);
      return true;
    }

    // Symmetric corner pillars first for pleasing graph-paper aesthetics
    var px1 = Math.max(3, Math.floor(cols * 0.25));
    var px2 = Math.min(cols - 4, Math.ceil(cols * 0.75) - 1);
    var py1 = Math.max(3, Math.floor(rows * 0.25));
    var py2 = Math.min(rows - 4, Math.ceil(rows * 0.75) - 1);

    var seeds = [
      [px1, py1], [px2, py1], [px1, py2], [px2, py2],
      [px1 + 1, py1], [px2 - 1, py1], [px1 + 1, py2], [px2 - 1, py2],
      [px1, py1 + 1], [px2, py1 + 1], [px1, py2 - 1], [px2, py2 - 1]
    ];
    for (var s = 0; s < seeds.length; s++) {
      tryAdd(seeds[s][0], seeds[s][1]);
    }

    // Fill remaining up to targetCount with verified random placements
    var tries = 0;
    while (blocks.length < targetCount && tries < 80) {
      tries++;
      var rx = 2 + Math.floor(Math.random() * Math.max(1, cols - 4));
      var ry = 2 + Math.floor(Math.random() * Math.max(1, rows - 4));
      tryAdd(rx, ry);
    }

    return blocks;
  }

  function addObstacleBlock(cols, rows, snake, blocks, food, difficultyId, maxCapOverride) {
    var diff = getDifficulty(difficultyId);
    var cap = maxCapOverride || Math.min(diff.obstacleCap, Math.floor((cols * rows) * 0.14));
    if (blocks.length >= cap) return null;

    var occ = new Uint8Array(cols * rows);
    for (var b = 0; b < blocks.length; b++) {
      var bl = blocks[b];
      if (bl[0] >= 0 && bl[0] < cols && bl[1] >= 0 && bl[1] < rows) occ[bl[1] * cols + bl[0]] = 2;
    }
    var hx = snake[0][0], hy = snake[0][1];
    var candidates = [];
    for (var y = 1; y < rows - 1; y++) {
      for (var x = 1; x < cols - 1; x++) {
        var i = y * cols + x;
        if (occ[i] === 2) continue;
        if (Math.abs(x - hx) <= 3 && Math.abs(y - hy) <= 3) continue;
        var bad = false;
        if (food && x === food[0] && y === food[1]) bad = true;
        if (!bad) {
          for (var s = 0; s < snake.length; s++) {
            if (snake[s][0] === x && snake[s][1] === y) { bad = true; break; }
          }
        }
        if (!bad) candidates.push(i);
      }
    }

    // Fisher-Yates subset sampling
    var attempts = Math.min(18, candidates.length);
    for (var a = 0; a < attempts; a++) {
      var pick = a + Math.floor(Math.random() * (candidates.length - a));
      var cand = candidates[pick];
      candidates[pick] = candidates[a];
      if (isBoardConnected(cols, rows, occ, hx, hy, food, cand)) {
        var pt = [cand % cols, (cand / cols) | 0];
        blocks.push(pt);
        return pt;
      }
    }
    return null;
  }

  SG.modes = {
    DIFFICULTIES: DIFFICULTIES,
    DIFFICULTY_ORDER: DIFFICULTY_ORDER,
    MODES: MODES,
    MODE_ORDER: MODE_ORDER,
    getMode: getMode,
    getDifficulty: getDifficulty,
    isBoardConnected: isBoardConnected,
    generateInitialObstacles: generateInitialObstacles,
    addObstacleBlock: addObstacleBlock
  };
})(window);
