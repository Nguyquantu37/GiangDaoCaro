import { describe, expect, it } from 'vitest';
import { getAIMove } from '../aiEngine';
import { evaluateBoard } from '../aiEvaluation';
import { initializeBoard, isValidMove } from '../gameLogic';
import type { AIDifficulty, Board } from '../../types/game';

const ALL_DIFFICULTIES: AIDifficulty[] = ['easy', 'medium', 'hard'];

function place(board: Board, player: 'X' | 'O', coords: [number, number][]) {
  for (const [r, c] of coords) {
    board[r][c] = player;
  }
}

describe('aiEngine', () => {
  it('always returns a legal empty move across all difficulties', () => {
    const board = initializeBoard();
    place(board, 'X', [
      [7, 7],
      [7, 8],
    ]);
    place(board, 'O', [
      [6, 7],
      [8, 8],
    ]);

    for (const diff of ALL_DIFFICULTIES) {
      const move = getAIMove(board, 'O', diff);
      expect(move).not.toBeNull();
      expect(isValidMove(board, move!.row, move!.col)).toBe(true);
    }
  });

  it('returns null when the board is completely full', () => {
    const board = initializeBoard();
    for (let r = 0; r < 15; r++) {
      for (let c = 0; c < 15; c++) {
        board[r][c] = (r + c) % 2 === 0 ? 'X' : 'O';
      }
    }
    expect(getAIMove(board, 'X', 'hard')).toBeNull();
  });

  it('takes an immediate winning move on all difficulty levels', () => {
    const board = initializeBoard();
    place(board, 'O', [
      [7, 4],
      [7, 5],
      [7, 6],
      [7, 7],
    ]);
    place(board, 'X', [
      [6, 4],
      [6, 5],
      [6, 6],
      [6, 7],
    ]);

    for (const diff of ALL_DIFFICULTIES) {
      const move = getAIMove(board, 'O', diff);
      expect(move).not.toBeNull();
      const winningTargets = ['7,3', '7,8'];
      expect(winningTargets).toContain(`${move!.row},${move!.col}`);
    }
  });

  it('blocks opponent immediate horizontal win on all difficulties', () => {
    const board = initializeBoard();
    place(board, 'X', [
      [7, 4],
      [7, 5],
      [7, 6],
      [7, 7],
    ]);
    board[7][3] = 'O'; // one end blocked -> only (7,8) stops win!

    for (const diff of ALL_DIFFICULTIES) {
      const move = getAIMove(board, 'O', diff);
      expect(move).toEqual({ row: 7, col: 8 });
    }
  });

  it('blocks opponent gapped four (X X _ X X) on all difficulties', () => {
    const board = initializeBoard();
    place(board, 'X', [
      [5, 3],
      [5, 4],
      [5, 6],
      [5, 7],
    ]);
    place(board, 'O', [
      [8, 8],
      [9, 9],
    ]);

    for (const diff of ALL_DIFFICULTIES) {
      const move = getAIMove(board, 'O', diff);
      expect(move).toEqual({ row: 5, col: 5 });
    }
  });

  it('blocks opponent open three in Medium and Hard modes', () => {
    const board = initializeBoard();
    place(board, 'X', [
      [7, 5],
      [7, 6],
      [7, 7],
    ]);
    place(board, 'O', [
      [4, 4],
      [10, 10],
    ]);

    for (const diff of ['medium', 'hard'] as AIDifficulty[]) {
      const move = getAIMove(board, 'O', diff);
      expect(move).not.toBeNull();
      expect(['7,4', '7,8']).toContain(`${move!.row},${move!.col}`);
    }
  });

  it('Hard AI completes a lethal 4-3 / live-four attack when available', () => {
    const board = initializeBoard();
    // O has three in a row horizontally on row 7 with open ends:
    // placing at (7,4) or (7,8) creates an unstoppable live four!
    place(board, 'O', [
      [7, 5],
      [7, 6],
      [7, 7],
    ]);
    place(board, 'X', [
      [3, 3],
      [3, 4],
      [11, 11],
    ]);

    const move = getAIMove(board, 'O', 'hard');
    expect(move).not.toBeNull();
    expect(['7,4', '7,8']).toContain(`${move!.row},${move!.col}`);
  });

  it('Hard AI stays within a responsive time budget on a complex mid-game board', () => {
    const board = initializeBoard();
    place(board, 'X', [
      [7, 7],
      [6, 6],
      [8, 6],
      [6, 8],
      [5, 7],
      [9, 8],
    ]);
    place(board, 'O', [
      [7, 6],
      [7, 8],
      [6, 7],
      [8, 7],
      [5, 5],
      [9, 5],
    ]);

    const start = Date.now();
    const move = getAIMove(board, 'O', 'hard');
    const elapsed = Date.now() - start;

    expect(move).not.toBeNull();
    expect(isValidMove(board, move!.row, move!.col)).toBe(true);
    expect(elapsed).toBeLessThan(2500);
  });

  it('evaluateBoard scores advantageous positions higher than losing ones', () => {
    const winningBoard = initializeBoard();
    place(winningBoard, 'X', [
      [7, 4],
      [7, 5],
      [7, 6],
      [7, 7],
    ]);
    const neutralBoard = initializeBoard();
    neutralBoard[7][7] = 'X';

    expect(evaluateBoard(winningBoard, 'X', 'X')).toBeGreaterThan(
      evaluateBoard(neutralBoard, 'X', 'X')
    );
    expect(evaluateBoard(winningBoard, 'O', 'X')).toBeLessThan(0);
  });
});
