/* ============================================================================
   Graph Paper Snake — Achievements System
   Award-once persistent achievements with progress tracking.
   ============================================================================ */
(function (root) {
  'use strict';

  var SG = (root.SnakeGame = root.SnakeGame || {});

  var LIST = [
    {
      id: 'first_food',
      icon: '🍎',
      title: 'First Bite',
      desc: 'Collect your first food item.',
      target: 1,
      progress: function (stats) { return Math.min(1, stats.totalFood || 0); },
      check: function (run, stats) { return (stats.totalFood || 0) >= 1; }
    },
    {
      id: 'beginner',
      icon: '⭐',
      title: 'Snake Beginner',
      desc: 'Reach 100 points in a single run.',
      target: 100,
      progress: function (stats, run) { return Math.min(100, Math.max(stats.bestScore || 0, run ? run.score : 0)); },
      check: function (run) { return run && run.score >= 100; }
    },
    {
      id: 'master',
      icon: '👑',
      title: 'Snake Master',
      desc: 'Reach 500 points in a single run.',
      target: 500,
      progress: function (stats, run) { return Math.min(500, Math.max(stats.bestScore || 0, run ? run.score : 0)); },
      check: function (run) { return run && run.score >= 500; }
    },
    {
      id: 'long_snake',
      icon: '📏',
      title: 'Long Snake',
      desc: 'Grow your snake to length 20.',
      target: 20,
      progress: function (stats, run) { return Math.min(20, Math.max(stats.longestSnake || 3, run ? run.length : 3)); },
      check: function (run) { return run && run.length >= 20; }
    },
    {
      id: 'survival_expert',
      icon: '⏱️',
      title: 'Survival Expert',
      desc: 'Survive for 90 seconds in a single run.',
      target: 90,
      progress: function (stats, run) { return Math.min(90, Math.floor(Math.max(stats.bestSurvivalSec || 0, run ? run.elapsedSec : 0))); },
      check: function (run) { return run && run.elapsedSec >= 90; }
    },
    {
      id: 'perfect_run',
      icon: '🛡️',
      title: 'Perfect Run',
      desc: 'Finish a Time Challenge without colliding.',
      target: 1,
      progress: function (stats, run, unlocked) { return unlocked ? 1 : 0; },
      check: function (run) { return run && run.completedChallengeNoHit === true; }
    },
    {
      id: 'golden_collector',
      icon: '💎',
      title: 'Golden Collector',
      desc: 'Collect 5 Golden Foods in total.',
      target: 5,
      progress: function (stats) { return Math.min(5, stats.totalGolden || 0); },
      check: function (run, stats) { return (stats.totalGolden || 0) >= 5; }
    },
    {
      id: 'combo_king',
      icon: '🔥',
      title: 'Combo Streak',
      desc: 'Reach a 3× combo multiplier (5 consecutive foods).',
      target: 5,
      progress: function (stats, run, unlocked) { return unlocked ? 5 : Math.min(5, run ? run.maxCombo : 0); },
      check: function (run) { return run && run.maxCombo >= 5; }
    },
    {
      id: 'power_player',
      icon: '⚡',
      title: 'Powered Up',
      desc: 'Collect 5 special power-ups in total.',
      target: 5,
      progress: function (stats) { return Math.min(5, stats.totalPowerups || 0); },
      check: function (run, stats) { return (stats.totalPowerups || 0) >= 5; }
    },
    {
      id: 'mode_explorer',
      icon: '🧭',
      title: 'Mode Explorer',
      desc: 'Play all 5 game modes.',
      target: 5,
      progress: function (stats) { return Math.min(5, (stats.modesPlayed || []).length); },
      check: function (run, stats) { return (stats.modesPlayed || []).length >= 5; }
    }
  ];

  function evaluate(unlockedMap, run, stats) {
    var newlyUnlocked = [];
    var now = Date.now();
    for (var i = 0; i < LIST.length; i++) {
      var a = LIST[i];
      if (unlockedMap[a.id]) continue;
      if (a.check(run, stats)) {
        unlockedMap[a.id] = now;
        newlyUnlocked.push(a);
      }
    }
    return newlyUnlocked;
  }

  function getById(id) {
    for (var i = 0; i < LIST.length; i++) {
      if (LIST[i].id === id) return LIST[i];
    }
    return null;
  }

  SG.achievements = {
    LIST: LIST,
    evaluate: evaluate,
    getById: getById
  };
})(window);
