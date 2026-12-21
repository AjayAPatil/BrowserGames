/* ============================================================================
   Graph Paper Snake — Food Manager
   Normal (+10), Bonus (+25, timed), Golden (+50, timed), Special Power-up (timed).
   Guarantees food never spawns inside the snake, obstacles, or another food.
   ============================================================================ */
(function (root) {
  'use strict';

  var SG = (root.SnakeGame = root.SnakeGame || {});

  var POINTS = {
    normal: 10,
    bonus: 25,
    golden: 50
  };

  var LIFETIMES = {
    bonus: 9.0,
    golden: 7.0,
    powerup: 10.0
  };

  function findFreeCell(cols, rows, snake, blocks, extras) {
    var occ = new Uint8Array(cols * rows);
    for (var i = 0; i < snake.length; i++) {
      var s = snake[i];
      if (s[0] >= 0 && s[1] >= 0 && s[0] < cols && s[1] < rows) occ[s[1] * cols + s[0]] = 1;
    }
    for (var b = 0; b < blocks.length; b++) {
      var bl = blocks[b];
      if (bl[0] >= 0 && bl[1] >= 0 && bl[0] < cols && bl[1] < rows) occ[bl[1] * cols + bl[0]] = 2;
    }
    if (extras) {
      for (var e = 0; e < extras.length; e++) {
        var ex = extras[e];
        if (ex && ex[0] >= 0 && ex[1] >= 0 && ex[0] < cols && ex[1] < rows) occ[ex[1] * cols + ex[0]] = 3;
      }
    }
    var freeCount = 0;
    for (var k = 0; k < occ.length; k++) if (occ[k] === 0) freeCount++;
    if (!freeCount) return null;
    var pick = Math.floor(Math.random() * freeCount);
    for (var j = 0; j < occ.length; j++) {
      if (occ[j] === 0) {
        if (pick === 0) return [j % cols, (j / cols) | 0];
        pick--;
      }
    }
    return null;
  }

  function createState() {
    return {
      normal: null,   // [x, y]
      bonus: null,    // { x, y, life, maxLife }
      golden: null,   // { x, y, life, maxLife }
      powerup: null   // { x, y, type, life, maxLife }
    };
  }

  function listOccupiedExtras(state) {
    var out = [];
    if (state.normal) out.push(state.normal);
    if (state.bonus) out.push([state.bonus.x, state.bonus.y]);
    if (state.golden) out.push([state.golden.x, state.golden.y]);
    if (state.powerup) out.push([state.powerup.x, state.powerup.y]);
    return out;
  }

  function spawnNormal(state, cols, rows, snake, blocks) {
    state.normal = findFreeCell(cols, rows, snake, blocks, listOccupiedExtras(state));
    return state.normal;
  }

  function spawnBonus(state, cols, rows, snake, blocks) {
    if (state.bonus) return null;
    var pos = findFreeCell(cols, rows, snake, blocks, listOccupiedExtras(state));
    if (!pos) return null;
    state.bonus = { x: pos[0], y: pos[1], life: LIFETIMES.bonus, maxLife: LIFETIMES.bonus };
    return state.bonus;
  }

  function spawnGolden(state, cols, rows, snake, blocks) {
    if (state.golden) return null;
    var pos = findFreeCell(cols, rows, snake, blocks, listOccupiedExtras(state));
    if (!pos) return null;
    state.golden = { x: pos[0], y: pos[1], life: LIFETIMES.golden, maxLife: LIFETIMES.golden };
    return state.golden;
  }

  function spawnPowerup(state, cols, rows, snake, blocks, activePowerups) {
    if (state.powerup) return null;
    var pos = findFreeCell(cols, rows, snake, blocks, listOccupiedExtras(state));
    if (!pos) return null;
    var type = SG.powerups.pickRandomType(activePowerups);
    state.powerup = { x: pos[0], y: pos[1], type: type, life: LIFETIMES.powerup, maxLife: LIFETIMES.powerup };
    return state.powerup;
  }

  function updateTimers(state, dtSec) {
    if (state.bonus) {
      state.bonus.life -= dtSec;
      if (state.bonus.life <= 0) state.bonus = null;
    }
    if (state.golden) {
      state.golden.life -= dtSec;
      if (state.golden.life <= 0) state.golden = null;
    }
    if (state.powerup) {
      state.powerup.life -= dtSec;
      if (state.powerup.life <= 0) state.powerup = null;
    }
  }

  function clampToBounds(state, cols, rows, snake, blocks) {
    function valid(x, y) {
      if (x < 0 || y < 0 || x >= cols || y >= rows) return false;
      for (var i = 0; i < snake.length; i++) if (snake[i][0] === x && snake[i][1] === y) return false;
      for (var b = 0; b < blocks.length; b++) if (blocks[b][0] === x && blocks[b][1] === y) return false;
      return true;
    }
    if (state.bonus && !valid(state.bonus.x, state.bonus.y)) state.bonus = null;
    if (state.golden && !valid(state.golden.x, state.golden.y)) state.golden = null;
    if (state.powerup && !valid(state.powerup.x, state.powerup.y)) state.powerup = null;
    if (!state.normal || !valid(state.normal[0], state.normal[1])) {
      state.normal = null;
      spawnNormal(state, cols, rows, snake, blocks);
    }
  }

  SG.food = {
    POINTS: POINTS,
    LIFETIMES: LIFETIMES,
    createState: createState,
    findFreeCell: findFreeCell,
    spawnNormal: spawnNormal,
    spawnBonus: spawnBonus,
    spawnGolden: spawnGolden,
    spawnPowerup: spawnPowerup,
    updateTimers: updateTimers,
    clampToBounds: clampToBounds
  };
})(window);
