/* ============================================================================
   Connect Four — Local JavaScript AI Engine
   Config-driven strategy supporting Easy, Normal, Smart, and all 100
   campaign levels with alpha-beta minimax, heuristic window evaluation,
   fork/double-threat detection, center bias, and strict node/time guards.
   Exposed on window.ConnectFourAI.
   ============================================================================ */
(function (root) {
  "use strict";

  const E = root.ConnectFourEngine;
  const ROWS = E.ROWS;
  const COLS = E.COLS;
  const EMPTY = E.EMPTY;
  const WIN_SCORE = 100000;

  // Prefer central columns first for strong move ordering and alpha-beta cutoffs
  const COLUMN_ORDER = [3, 2, 4, 1, 5, 0, 6];

  function orderValidColumns(board) {
    const ordered = [];
    for (let i = 0; i < COLUMN_ORDER.length; i++) {
      const c = COLUMN_ORDER[i];
      if (board[0][c] === EMPTY) ordered.push(c);
    }
    return ordered;
  }

  function pickRandom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function evaluateWindow(c0, c1, c2, c3, aiPlayer, humanPlayer, cfg) {
    let aiCount = 0;
    let humanCount = 0;
    let emptyCount = 0;

    if (c0 === aiPlayer) aiCount++;
    else if (c0 === humanPlayer) humanCount++;
    else emptyCount++;

    if (c1 === aiPlayer) aiCount++;
    else if (c1 === humanPlayer) humanCount++;
    else emptyCount++;

    if (c2 === aiPlayer) aiCount++;
    else if (c2 === humanPlayer) humanCount++;
    else emptyCount++;

    if (c3 === aiPlayer) aiCount++;
    else if (c3 === humanPlayer) humanCount++;
    else emptyCount++;

    if (aiCount === 4) return 10000;
    if (humanCount === 4) return -10000;
    if (aiCount === 3 && emptyCount === 1) return 38;
    if (aiCount === 2 && emptyCount === 2) return 9;
    if (humanCount === 3 && emptyCount === 1) return -(cfg.oppThreeWeight || 46);
    if (humanCount === 2 && emptyCount === 2) return -10;
    return 0;
  }

  function evaluateBoard(board, aiPlayer, cfg) {
    const humanPlayer = E.getOpponent(aiPlayer);
    let score = 0;

    // 1. Center column preference (columns 2, 3, 4; strongest at 3)
    const cw = cfg.centerWeight != null ? cfg.centerWeight : 3.2;
    for (let r = 0; r < ROWS; r++) {
      if (board[r][3] === aiPlayer) score += cw * 1.4;
      else if (board[r][3] === humanPlayer) score -= cw * 1.1;
      if (board[r][2] === aiPlayer) score += cw * 0.55;
      else if (board[r][2] === humanPlayer) score -= cw * 0.45;
      if (board[r][4] === aiPlayer) score += cw * 0.55;
      else if (board[r][4] === humanPlayer) score -= cw * 0.45;
    }

    // 2. Horizontal windows
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c <= COLS - 4; c++) {
        score += evaluateWindow(
          board[r][c], board[r][c + 1], board[r][c + 2], board[r][c + 3],
          aiPlayer, humanPlayer, cfg
        );
      }
    }

    // 3. Vertical windows
    for (let c = 0; c < COLS; c++) {
      for (let r = 0; r <= ROWS - 4; r++) {
        score += evaluateWindow(
          board[r][c], board[r + 1][c], board[r + 2][c], board[r + 3][c],
          aiPlayer, humanPlayer, cfg
        );
      }
    }

    // 4. Diagonal descending (\) windows
    for (let r = 0; r <= ROWS - 4; r++) {
      for (let c = 0; c <= COLS - 4; c++) {
        score += evaluateWindow(
          board[r][c], board[r + 1][c + 1], board[r + 2][c + 2], board[r + 3][c + 3],
          aiPlayer, humanPlayer, cfg
        );
      }
    }

    // 5. Diagonal ascending (/) windows
    for (let r = 3; r < ROWS; r++) {
      for (let c = 0; c <= COLS - 4; c++) {
        score += evaluateWindow(
          board[r][c], board[r - 1][c + 1], board[r - 2][c + 2], board[r - 3][c + 3],
          aiPlayer, humanPlayer, cfg
        );
      }
    }

    // 6. Mild bonus for immediate playable threats when fork detection is enabled
    if (cfg.detectForks) {
      const aiThreats = E.findImmediateWinningCols(board, aiPlayer).length;
      const huThreats = E.findImmediateWinningCols(board, humanPlayer).length;
      if (aiThreats >= 2) score += 260;
      else if (aiThreats === 1) score += 28;
      if (huThreats >= 2) score -= 320;
      else if (huThreats === 1) score -= 32;
    }

    return score;
  }

  /**
   * Returns true if dropping at (row, col) lets the opponent win immediately
   * directly on top at (row - 1, col).
   */
  function giftsImmediateWin(board, row, col, player) {
    if (row <= 0) return false;
    const opp = E.getOpponent(player);
    board[row][col] = player;
    board[row - 1][col] = opp;
    const oppWins = E.checkWinAt(board, row - 1, col) !== null;
    board[row - 1][col] = EMPTY;
    board[row][col] = EMPTY;
    return oppWins;
  }

  function countForkThreatsAfterMove(board, row, col, player) {
    board[row][col] = player;
    const threats = E.findImmediateWinningCols(board, player).length;
    board[row][col] = EMPTY;
    return threats;
  }

  function alphaBeta(board, depth, alpha, beta, maximizing, aiPlayer, cfg, budget) {
    budget.nodes++;
    if (budget.nodes >= budget.nodeLimit || (budget.nodes & 255) === 0 && performance.now() >= budget.deadline) {
      budget.aborted = true;
      return evaluateBoard(board, aiPlayer, cfg);
    }

    const validCols = orderValidColumns(board);
    if (validCols.length === 0) return 0;

    if (depth === 0) {
      return evaluateBoard(board, aiPlayer, cfg);
    }

    const humanPlayer = E.getOpponent(aiPlayer);
    const activePlayer = maximizing ? aiPlayer : humanPlayer;

    // Fast terminal check for immediate winning move before recursing deeper
    for (let i = 0; i < validCols.length; i++) {
      const c = validCols[i];
      const r = E.getDropRow(board, c);
      board[r][c] = activePlayer;
      const won = E.checkWinAt(board, r, c) !== null;
      board[r][c] = EMPTY;
      if (won) {
        return maximizing ? WIN_SCORE + depth * 100 : -(WIN_SCORE + depth * 100);
      }
    }

    if (maximizing) {
      let best = -Infinity;
      for (let i = 0; i < validCols.length; i++) {
        const c = validCols[i];
        const r = E.getDropRow(board, c);
        board[r][c] = aiPlayer;
        const val = alphaBeta(board, depth - 1, alpha, beta, false, aiPlayer, cfg, budget);
        board[r][c] = EMPTY;
        if (val > best) best = val;
        if (val > alpha) alpha = val;
        if (alpha >= beta || budget.aborted) break;
      }
      return best;
    } else {
      let best = Infinity;
      for (let i = 0; i < validCols.length; i++) {
        const c = validCols[i];
        const r = E.getDropRow(board, c);
        board[r][c] = humanPlayer;
        const val = alphaBeta(board, depth - 1, alpha, beta, true, aiPlayer, cfg, budget);
        board[r][c] = EMPTY;
        if (val < best) best = val;
        if (val < beta) beta = val;
        if (alpha >= beta || budget.aborted) break;
      }
      return best;
    }
  }

  /**
   * Computes a guaranteed-valid column choice for aiPlayer using config object.
   * Safe against full columns, invalid state, and excessive runtime.
   */
  function chooseMove(boardInput, aiPlayer, config) {
    const board = E.cloneBoard(boardInput);
    const cfg = config || {};
    const validCols = orderValidColumns(board);
    if (validCols.length === 0) return -1;
    if (validCols.length === 1) return validCols[0];

    const humanPlayer = E.getOpponent(aiPlayer);
    const takeWinProb = cfg.takeWinProb != null ? cfg.takeWinProb : 1;
    const blockWinProb = cfg.blockWinProb != null ? cfg.blockWinProb : 1;
    const randomMoveProb = cfg.randomMoveProb != null ? cfg.randomMoveProb : 0;
    const avoidGiftProb = cfg.avoidGiftProb != null ? cfg.avoidGiftProb : 0.8;
    const noiseScale = cfg.noiseScale != null ? cfg.noiseScale : 0;

    // 1. Always take immediate win (subject to tier probability on beginner levels)
    const immediateWins = E.findImmediateWinningCols(board, aiPlayer);
    if (immediateWins.length > 0 && Math.random() < takeWinProb) {
      return immediateWins[0];
    }

    // 2. Block opponent's immediate winning move (subject to tier probability)
    const immediateBlocks = E.findImmediateWinningCols(board, humanPlayer);
    if (immediateBlocks.length > 0 && Math.random() < blockWinProb) {
      return immediateBlocks[0];
    }

    // 3. Pure/mostly random move chance for beginner & very easy levels
    if (randomMoveProb > 0 && Math.random() < randomMoveProb) {
      return pickRandom(validCols);
    }

    // Filter out obvious blunder columns that hand opponent an immediate win directly above
    let candidateCols = validCols;
    if (Math.random() < avoidGiftProb) {
      const safeCols = validCols.filter((c) => {
        const r = E.getDropRow(board, c);
        return !giftsImmediateWin(board, r, c, aiPlayer);
      });
      if (safeCols.length > 0) candidateCols = safeCols;
    }

    // 4. Heuristic-only evaluation (for Easy / Easy levels 1–20)
    if (!cfg.useMinimax || !cfg.depth || cfg.depth <= 0) {
      const scored = candidateCols.map((c) => {
        const r = E.getDropRow(board, c);
        board[r][c] = aiPlayer;
        let s = evaluateBoard(board, aiPlayer, cfg);
        board[r][c] = EMPTY;

        if (cfg.detectForks) {
          const myFork = countForkThreatsAfterMove(board, r, c, aiPlayer);
          if (myFork >= 2) s += 180;
          const oppFork = countForkThreatsAfterMove(board, r, c, humanPlayer);
          if (oppFork >= 2) s += 120;
        }
        if (noiseScale > 0) {
          s += (Math.random() - 0.5) * 2 * noiseScale;
        }
        return { col: c, score: s };
      });
      scored.sort((a, b) => b.score - a.score);
      const k = Math.max(1, Math.min(scored.length, cfg.topK || 1));
      if (k > 1 && Math.random() < 0.35) {
        return scored[Math.floor(Math.random() * k)].col;
      }
      return scored[0].col;
    }

    // 5. Alpha-Beta Minimax Search with strict node & time limits
    const budget = {
      nodes: 0,
      nodeLimit: cfg.nodeLimit || 22000,
      deadline: performance.now() + (cfg.timeLimitMs || 100),
      aborted: false
    };

    const scoredMoves = [];
    for (let i = 0; i < candidateCols.length; i++) {
      const c = candidateCols[i];
      const r = E.getDropRow(board, c);
      let s = 0;

      // Check fork creation / fork blocking bonuses at root
      if (cfg.detectForks) {
        const myFork = countForkThreatsAfterMove(board, r, c, aiPlayer);
        if (myFork >= 2) s += 420;
        const oppFork = countForkThreatsAfterMove(board, r, c, humanPlayer);
        if (oppFork >= 2) s += 280;
      }

      board[r][c] = aiPlayer;
      const val = alphaBeta(board, cfg.depth - 1, -Infinity, Infinity, false, aiPlayer, cfg, budget);
      board[r][c] = EMPTY;

      s += val;
      if (noiseScale > 0 && Math.abs(val) < WIN_SCORE * 0.5) {
        s += (Math.random() - 0.5) * 2 * noiseScale;
      }
      scoredMoves.push({ col: c, score: s });

      if (budget.aborted) {
        // Fill remaining unevaluated columns safely with static heuristic
        for (let j = i + 1; j < candidateCols.length; j++) {
          const rc = candidateCols[j];
          const rr = E.getDropRow(board, rc);
          board[rr][rc] = aiPlayer;
          const hs = evaluateBoard(board, aiPlayer, cfg);
          board[rr][rc] = EMPTY;
          scoredMoves.push({ col: rc, score: hs });
        }
        break;
      }
    }

    scoredMoves.sort((a, b) => b.score - a.score);

    // Optional mild variety among very close top-K moves to keep even Smart approachable
    const k = Math.max(1, Math.min(scoredMoves.length, cfg.topK || 1));
    if (k > 1) {
      const best = scoredMoves[0].score;
      const close = scoredMoves.slice(0, k).filter((m) => best - m.score <= Math.max(14, noiseScale * 2.5));
      if (close.length > 1 && Math.random() < 0.28) {
        return pickRandom(close).col;
      }
    }

    const chosen = scoredMoves[0] ? scoredMoves[0].col : validCols[0];
    return E.isValidCol(boardInput, chosen) ? chosen : validCols[0];
  }

  root.ConnectFourAI = {
    chooseMove,
    evaluateBoard,
    COLUMN_ORDER
  };
})(window);
