/* ============================================================================
   Graph Paper Snake — Power-ups System
   Slow Motion, Score Multiplier (2x), Shield (1 hit), Bonus Growth (+3).
   ============================================================================ */
(function (root) {
  'use strict';

  var SG = (root.SnakeGame = root.SnakeGame || {});

  var TYPES = {
    slow: {
      id: 'slow',
      label: 'Slow Mo',
      short: 'SLOW',
      duration: 7,
      color: '#0891b2',
      edge: '#0e7490',
      desc: 'Slows snake speed by 35% for 7s'
    },
    double: {
      id: 'double',
      label: '2× Score',
      short: '2×',
      duration: 8,
      color: '#9333ea',
      edge: '#6b21a8',
      desc: 'Doubles all points for 8s'
    },
    shield: {
      id: 'shield',
      label: 'Shield',
      short: 'SHLD',
      duration: 0, // lasts until 1 collision absorbed
      color: '#2563eb',
      edge: '#1d4ed8',
      desc: 'Protects against 1 collision'
    },
    growth: {
      id: 'growth',
      label: 'Bonus +3',
      short: '+3',
      duration: 0, // instant effect
      bonusLen: 3,
      bonusPoints: 20,
      color: '#16a34a',
      edge: '#15803d',
      desc: 'Instant +3 length and +20 points'
    }
  };

  var ORDER = ['slow', 'double', 'shield', 'growth'];

  function createState() {
    return {
      slow: 0,
      double: 0,
      shield: 0,
      shieldGrace: 0
    };
  }

  function pickRandomType(active) {
    // Avoid spawning shield when player already holds one
    var pool = [];
    for (var i = 0; i < ORDER.length; i++) {
      var id = ORDER[i];
      if (id === 'shield' && active && active.shield > 0) continue;
      pool.push(id);
    }
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function activate(active, typeId) {
    var def = TYPES[typeId];
    if (!def) return null;
    if (typeId === 'slow') active.slow = def.duration;
    else if (typeId === 'double') active.double = def.duration;
    else if (typeId === 'shield') active.shield = 1;
    return def;
  }

  function update(active, dtSec) {
    if (active.slow > 0) active.slow = Math.max(0, active.slow - dtSec);
    if (active.double > 0) active.double = Math.max(0, active.double - dtSec);
    if (active.shieldGrace > 0) active.shieldGrace = Math.max(0, active.shieldGrace - dtSec);
  }

  function speedFactor(active) {
    return active.slow > 0 ? 1.54 : 1; // ~35% slower
  }

  function scoreMultiplier(active) {
    return active.double > 0 ? 2 : 1;
  }

  SG.powerups = {
    TYPES: TYPES,
    ORDER: ORDER,
    createState: createState,
    pickRandomType: pickRandomType,
    activate: activate,
    update: update,
    speedFactor: speedFactor,
    scoreMultiplier: scoreMultiplier
  };
})(window);
