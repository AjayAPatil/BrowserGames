/* ============================================================================
   Graph Paper Snake — Snake Entity & Direction Queue
   Smooth previous-position tracking for interpolation, safe turn buffering,
   wrap-around handling, and shield safe-turn recovery.
   ============================================================================ */
(function (root) {
  'use strict';

  var SG = (root.SnakeGame = root.SnakeGame || {});

  var DIRS = {
    up: [0, -1],
    down: [0, 1],
    left: [-1, 0],
    right: [1, 0]
  };

  function create(cols, rows, startLen) {
    var len = startLen || 3;
    var cx = Math.floor(cols / 2);
    var cy = Math.floor(rows / 2);
    var body = [];
    var prev = [];
    for (var i = 0; i < len; i++) {
      var x = cx - i;
      body.push([x, cy]);
      prev.push([x, cy]);
    }
    return {
      body: body,
      prevBody: prev,
      dir: DIRS.right.slice(),
      queue: [],
      pendingGrowth: 0,
      turnLocked: false,
      eatFlash: 0
    };
  }

  function snapshotPrev(sn) {
    sn.prevBody = sn.body.map(function (seg) { return [seg[0], seg[1]]; });
  }

  function queueDirection(sn, name) {
    var d = DIRS[name];
    if (!d) return false;
    var last = sn.queue.length ? sn.queue[sn.queue.length - 1] : sn.dir;
    // Prevent opposite-direction reversal and duplicate turns
    if (d[0] === -last[0] && d[1] === -last[1]) return false;
    if (d[0] === last[0] && d[1] === last[1]) return false;
    // Buffer up to 2 crisp turns for responsive rapid cornering
    if (sn.queue.length < 2) {
      sn.queue.push([d[0], d[1]]);
      return true;
    }
    return false;
  }

  function nextHead(sn, cols, rows, wrap) {
    if (sn.queue.length) {
      var cand = sn.queue.shift();
      // Final safety check: never reverse into current dir
      if (!(cand[0] === -sn.dir[0] && cand[1] === -sn.dir[1])) {
        sn.dir = cand;
      }
    }
    var hx = sn.body[0][0] + sn.dir[0];
    var hy = sn.body[0][1] + sn.dir[1];
    var outOfBounds = false;
    if (hx < 0 || hy < 0 || hx >= cols || hy >= rows) {
      if (wrap) {
        hx = (hx + cols) % cols;
        hy = (hy + rows) % rows;
      } else {
        outOfBounds = true;
      }
    }
    return { x: hx, y: hy, outOfBounds: outOfBounds };
  }

  function hitsSelf(sn, x, y, includeTail) {
    var limit = includeTail ? sn.body.length : sn.body.length - 1;
    for (var i = 0; i < limit; i++) {
      if (sn.body[i][0] === x && sn.body[i][1] === y) return true;
    }
    return false;
  }

  function hitsBlock(blocks, x, y) {
    for (var i = 0; i < blocks.length; i++) {
      if (blocks[i][0] === x && blocks[i][1] === y) return i;
    }
    return -1;
  }

  // Pick a safe perpendicular direction when shield saves the snake from a wall
  function safeWallRedirect(sn, cols, rows, blocks) {
    var hx = sn.body[0][0];
    var hy = sn.body[0][1];
    var options = sn.dir[0] !== 0
      ? [DIRS.up, DIRS.down]
      : [DIRS.left, DIRS.right];

    // Prefer direction with more space & no immediate collision
    var best = null;
    var bestScore = -1;
    for (var i = 0; i < options.length; i++) {
      var d = options[i];
      var nx = hx + d[0];
      var ny = hy + d[1];
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (hitsSelf(sn, nx, ny, false)) continue;
      if (hitsBlock(blocks, nx, ny) !== -1) continue;
      var space = d[0] === 1 ? cols - nx : (d[0] === -1 ? nx : (d[1] === 1 ? rows - ny : ny));
      if (space > bestScore) {
        bestScore = space;
        best = d;
      }
    }
    if (best) {
      sn.dir = best.slice();
      sn.queue = [];
      return true;
    }
    // Fallback: pick any in-bounds perpendicular direction rather than staying aimed at wall
    for (var j = 0; j < options.length; j++) {
      var fd = options[j];
      var fx = hx + fd[0];
      var fy = hy + fd[1];
      if (fx >= 0 && fy >= 0 && fx < cols && fy < rows) {
        sn.dir = fd.slice();
        sn.queue = [];
        return true;
      }
    }
    return false;
  }

  function adaptToBounds(sn, cols, rows) {
    var outOfBounds = sn.body.some(function (s) {
      return s[0] < 0 || s[1] < 0 || s[0] >= cols || s[1] >= rows;
    });
    if (!outOfBounds) return;
    var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (var i = 0; i < sn.body.length; i++) {
      if (sn.body[i][0] < minX) minX = sn.body[i][0];
      if (sn.body[i][0] > maxX) maxX = sn.body[i][0];
      if (sn.body[i][1] < minY) minY = sn.body[i][1];
      if (sn.body[i][1] > maxY) maxY = sn.body[i][1];
    }
    var shiftX = maxX >= cols ? cols - 1 - maxX : (minX < 0 ? -minX : 0);
    var shiftY = maxY >= rows ? rows - 1 - maxY : (minY < 0 ? -minY : 0);
    var stillBad = false;
    for (var j = 0; j < sn.body.length; j++) {
      sn.body[j][0] += shiftX;
      sn.body[j][1] += shiftY;
      if (sn.body[j][0] < 0 || sn.body[j][0] >= cols || sn.body[j][1] < 0 || sn.body[j][1] >= rows) {
        stillBad = true;
      }
    }
    if (stillBad) {
      var fresh = create(cols, rows, 3);
      sn.body = fresh.body;
      sn.prevBody = fresh.prevBody;
      sn.dir = fresh.dir;
      sn.queue = [];
      return;
    }
    snapshotPrev(sn);
  }

  function getDirName(vec) {
    if (!vec) return '';
    if (vec[0] === 1 && vec[1] === 0) return 'right';
    if (vec[0] === -1 && vec[1] === 0) return 'left';
    if (vec[0] === 0 && vec[1] === -1) return 'up';
    if (vec[0] === 0 && vec[1] === 1) return 'down';
    return '';
  }

  function effectiveDirName(sn) {
    var v = (sn.queue && sn.queue.length) ? sn.queue[sn.queue.length - 1] : sn.dir;
    return getDirName(v);
  }

  SG.snake = {
    DIRS: DIRS,
    create: create,
    snapshotPrev: snapshotPrev,
    queueDirection: queueDirection,
    nextHead: nextHead,
    hitsSelf: hitsSelf,
    hitsBlock: hitsBlock,
    safeWallRedirect: safeWallRedirect,
    adaptToBounds: adaptToBounds,
    getDirName: getDirName,
    effectiveDirName: effectiveDirName
  };
})(window);
