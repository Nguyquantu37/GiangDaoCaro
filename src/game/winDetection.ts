import {
  BOARD_SIZE,
  WIN_LENGTH,
  type Board,
  type Position,
  type WinResult,
} from '../types/game';

export const DIRECTIONS: readonly [number, number][] = [
  [0, 1], // Horizontal
  [1, 0], // Vertical
  [1, 1], // Diagonal top-left to bottom-right
  [1, -1], // Diagonal top-right to bottom-left
];

function isInsideBoard(row: number, col: number, size: number): boolean {
  return row >= 0 && row < size && col >= 0 && col < size;
}

/**
 * Checks whether the player at `lastMove` has formed at least 5 consecutive stones.
 * Scans only along the 4 axes through `lastMove` for O(k) performance.
 * Any chain of length >= WIN_LENGTH counts as a win (overline and blocked ends both win).
 */
export function checkWinner(board: Board, lastMove?: Position | null): WinResult | null {
  const size = board.length;
  if (size === 0) {
    return null;
  }

  if (lastMove) {
    const { row, col } = lastMove;
    if (!isInsideBoard(row, col, size)) {
      return null;
    }

    const player = board[row]?.[col];
    if (!player) {
      return null;
    }

    const winningCells = new Map<string, Position>();

    for (const [dr, dc] of DIRECTIONS) {
      const line: Position[] = [{ row, col }];

      // Negative direction
      let r = row - dr;
      let c = col - dc;
      while (isInsideBoard(r, c, size) && board[r][c] === player) {
        line.unshift({ row: r, col: c });
        r -= dr;
        c -= dc;
      }

      // Positive direction
      r = row + dr;
      c = col + dc;
      while (isInsideBoard(r, c, size) && board[r][c] === player) {
        line.push({ row: r, col: c });
        r += dr;
        c += dc;
      }

      if (line.length >= WIN_LENGTH) {
        for (const cell of line) {
          winningCells.set(`${cell.row},${cell.col}`, cell);
        }
      }
    }

    if (winningCells.size > 0) {
      return {
        winner: player,
        line: Array.from(winningCells.values()),
      };
    }

    return null;
  }

  // Fallback full-board scan when lastMove is not supplied
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      const player = board[row][col];
      if (!player) {
        continue;
      }

      for (const [dr, dc] of DIRECTIONS) {
        const prevR = row - dr;
        const prevC = col - dc;
        if (isInsideBoard(prevR, prevC, size) && board[prevR][prevC] === player) {
          continue;
        }

        const line: Position[] = [{ row, col }];
        let r = row + dr;
        let c = col + dc;
        while (isInsideBoard(r, c, size) && board[r][c] === player) {
          line.push({ row: r, col: c });
          r += dr;
          c += dc;
        }

        if (line.length >= WIN_LENGTH) {
          return { winner: player, line };
        }
      }
    }
  }

  return null;
}

export function checkDraw(board: Board, lastMove?: Position | null): boolean {
  if (board.length === 0) {
    return false;
  }

  for (let row = 0; row < board.length; row++) {
    for (let col = 0; col < board[row].length; col++) {
      if (board[row][col] === null) {
        return false;
      }
    }
  }

  return checkWinner(board, lastMove) === null;
}

export function createEmptyWinningSet(line: Position[]): Set<string> {
  return new Set(line.map((p) => `${p.row},${p.col}`));
}

export function isBoardEmpty(board: Board): boolean {
  const size = board.length || BOARD_SIZE;
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (board[row]?.[col] !== null) {
        return false;
      }
    }
  }
  return true;
}
