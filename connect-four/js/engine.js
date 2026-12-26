/* ============================================================================
   Connect Four — Pure Game Logic Engine
   Zero-dependency board model: 6 rows × 7 columns, drop mechanics,
   exact 4-direction win detection, draw detection, and undo snapshots.
   Exposed on window.ConnectFourEngine.
   ============================================================================ */
(function (root) {
  "use strict";

  const ROWS = 6;
  const COLS = 7;
  const EMPTY = 0;
  const PLAYER_RED = 1;    // Human / Player 1
  const PLAYER_YELLOW = 2; // Computer / Player 2
  const CONNECT_N = 4;

  const DIRECTIONS = [
    [0, 1],   // Horizontal
    [1, 0],   // Vertical
    [1, 1],   // Diagonal descending (\)
    [-1, 1]   // Diagonal ascending (/)
  ];

  function createBoard() {
    const board = [];
    for (let r = 0; r < ROWS; r++) {
      board.push(new Array(COLS).fill(EMPTY));
    }
    return board;
  }

  function cloneBoard(board) {
    return board.map((row) => row.slice());
  }

  function isValidCol(board, col) {
    return (
      Number.isInteger(col) &&
      col >= 0 &&
      col < COLS &&
      board[0][col] === EMPTY
    );
  }

  function getValidColumns(board) {
    const valid = [];
    for (let c = 0; c < COLS; c++) {
      if (board[0][c] === EMPTY) valid.push(c);
    }
    return valid;
  }

  function getDropRow(board, col) {
    if (!Number.isInteger(col) || col < 0 || col >= COLS) return -1;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (board[r][col] === EMPTY) return r;
    }
    return -1;
  }

  function applyMove(board, col, player) {
    const row = getDropRow(board, col);
    if (row === -1) return null;
    board[row][col] = player;
    return { row, col, player };
  }

  function undoMove(board, row, col) {
    if (row >= 0 && row < ROWS && col >= 0 && col < COLS) {
      board[row][col] = EMPTY;
    }
  }

  /**
   * Checks the entire board for a winning sequence of 4 discs.
   * Returns { winner: 1|2, cells: [{row,col}, ...], direction } or null.
   */
  function checkWin(board) {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const p = board[r][c];
        if (p === EMPTY) continue;
        for (let d = 0; d < DIRECTIONS.length; d++) {
          const dr = DIRECTIONS[d][0];
          const dc = DIRECTIONS[d][1];
          const endR = r + dr * (CONNECT_N - 1);
          const endC = c + dc * (CONNECT_N - 1);
          if (endR < 0 || endR >= ROWS || endC < 0 || endC >= COLS) continue;

          let matched = true;
          for (let k = 1; k < CONNECT_N; k++) {
            if (board[r + dr * k][c + dc * k] !== p) {
              matched = false;
              break;
            }
          }
          if (matched) {
            const cells = [];
            for (let k = 0; k < CONNECT_N; k++) {
              cells.push({ row: r + dr * k, col: c + dc * k });
            }
            return { winner: p, cells, direction: d };
          }
        }
      }
    }
    return null;
  }

  /**
   * Fast win check centered around the last placed disc (row, col).
   * Returns winning { winner, cells } or null.
   */
  function checkWinAt(board, row, col) {
    const p = board[row][col];
    if (p === EMPTY) return null;

    for (let d = 0; d < DIRECTIONS.length; d++) {
      const dr = DIRECTIONS[d][0];
      const dc = DIRECTIONS[d][1];
      const line = [{ row, col }];

      // Forward direction
      let nr = row + dr;
      let nc = col + dc;
      while (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && board[nr][nc] === p) {
        line.push({ row: nr, col: nc });
        nr += dr;
        nc += dc;
      }

      // Backward direction
      nr = row - dr;
      nc = col - dc;
      while (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && board[nr][nc] === p) {
        line.unshift({ row: nr, col: nc });
        nr -= dr;
        nc -= dc;
      }

      if (line.length >= CONNECT_N) {
        return {
          winner: p,
          cells: line.slice(0, CONNECT_N),
          direction: d
        };
      }
    }
    return null;
  }

  function isBoardFull(board) {
    for (let c = 0; c < COLS; c++) {
      if (board[0][c] === EMPTY) return false;
    }
    return true;
  }

  function countDiscs(board) {
    let count = 0;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (board[r][c] !== EMPTY) count++;
      }
    }
    return count;
  }

  function getOpponent(player) {
    return player === PLAYER_RED ? PLAYER_YELLOW : PLAYER_RED;
  }

  /**
   * Counts immediate winning columns for a given player.
   */
  function findImmediateWinningCols(board, player) {
    const wins = [];
    for (let c = 0; c < COLS; c++) {
      const r = getDropRow(board, c);
      if (r === -1) continue;
      board[r][c] = player;
      const won = checkWinAt(board, r, c) !== null;
      board[r][c] = EMPTY;
      if (won) wins.push(c);
    }
    return wins;
  }

  root.ConnectFourEngine = {
    ROWS,
    COLS,
    EMPTY,
    PLAYER_RED,
    PLAYER_YELLOW,
    CONNECT_N,
    DIRECTIONS,
    createBoard,
    cloneBoard,
    isValidCol,
    getValidColumns,
    getDropRow,
    applyMove,
    undoMove,
    checkWin,
    checkWinAt,
    isBoardFull,
    countDiscs,
    getOpponent,
    findImmediateWinningCols
  };
})(window);
