import { describe, expect, it } from 'vitest';
import {
  canUndoMove,
  createInitialGameState,
  initializeBoard,
  isValidMove,
  makeMove,
  restartGame,
  switchTurn,
  undoMove,
} from '../gameLogic';
import { checkDraw, checkWinner } from '../winDetection';
import { BOARD_SIZE, type Board, type GameConfig } from '../../types/game';

function placeStones(board: Board, player: 'X' | 'O', coords: [number, number][]) {
  for (const [r, c] of coords) {
    board[r][c] = player;
  }
}

/**
 * Generates a completely filled 15x15 board with no 5-in-a-row.
 * Pattern uses alternating pairs vertically/horizontally in 2x2/row shifts:
 * On each row, repeat length-2 blocks with phase shift so no axis hits 5.
 */
function buildDrawBoard(): Board {
  const board = initializeBoard(BOARD_SIZE);
  // Alternating 1x2 bricks shifted by 2 columns each row:
  // row%2 == 0: XXOOXXOO...
  // row%2 == 1: OOXXOOXX...
  // Max contiguous run is at most 2 in horizontal, vertical, and both diagonals.
  for (let r = 0; r < BOARD_SIZE; r++) {
    const flipRow = r % 2 === 1;
    for (let c = 0; c < BOARD_SIZE; c++) {
      const flipCol = Math.floor(c / 2) % 2 === 1;
      board[r][c] = flipRow !== flipCol ? 'O' : 'X';
    }
  }
  return board;
}

describe('winDetection & gameLogic', () => {
  it('initializes an empty 15x15 board', () => {
    const board = initializeBoard();
    expect(board).toHaveLength(BOARD_SIZE);
    expect(board.every((row) => row.length === BOARD_SIZE)).toBe(true);
    expect(board.flat().every((cell) => cell === null)).toBe(true);
  });

  it('detects a horizontal win of 5 stones', () => {
    const board = initializeBoard();
    placeStones(board, 'X', [
      [7, 3],
      [7, 4],
      [7, 5],
      [7, 6],
      [7, 7],
    ]);
    const result = checkWinner(board, { row: 7, col: 5 });
    expect(result?.winner).toBe('X');
    expect(result?.line).toHaveLength(5);
  });

  it('detects a vertical win of 5 stones', () => {
    const board = initializeBoard();
    placeStones(board, 'O', [
      [2, 10],
      [3, 10],
      [4, 10],
      [5, 10],
      [6, 10],
    ]);
    const result = checkWinner(board, { row: 6, col: 10 });
    expect(result?.winner).toBe('O');
    expect(result?.line).toHaveLength(5);
  });

  it('detects a top-left to bottom-right diagonal win', () => {
    const board = initializeBoard();
    placeStones(board, 'X', [
      [1, 1],
      [2, 2],
      [3, 3],
      [4, 4],
      [5, 5],
    ]);
    const result = checkWinner(board, { row: 3, col: 3 });
    expect(result?.winner).toBe('X');
    expect(result?.line).toHaveLength(5);
  });

  it('detects a top-right to bottom-left diagonal win', () => {
    const board = initializeBoard();
    placeStones(board, 'O', [
      [2, 12],
      [3, 11],
      [4, 10],
      [5, 9],
      [6, 8],
    ]);
    const result = checkWinner(board, { row: 2, col: 12 });
    expect(result?.winner).toBe('O');
    expect(result?.line).toHaveLength(5);
  });

  it('does NOT declare a win for 4 consecutive stones', () => {
    const board = initializeBoard();
    placeStones(board, 'X', [
      [4, 4],
      [4, 5],
      [4, 6],
      [4, 7],
    ]);
    expect(checkWinner(board, { row: 4, col: 7 })).toBeNull();
  });

  it('declares a win for 6+ consecutive stones even with both ends blocked', () => {
    const board = initializeBoard();
    board[7][1] = 'O';
    placeStones(board, 'X', [
      [7, 2],
      [7, 3],
      [7, 4],
      [7, 5],
      [7, 6],
      [7, 7],
    ]);
    board[7][8] = 'O';

    const result = checkWinner(board, { row: 7, col: 4 });
    expect(result?.winner).toBe('X');
    expect(result?.line).toHaveLength(6);
  });

  it('rejects invalid, occupied, and post-game moves', () => {
    const pvpConfig: GameConfig = {
      mode: 'pvp',
      difficulty: 'medium',
      humanPlayer: 'X',
      firstTurn: 'player',
    };
    let state = createInitialGameState(pvpConfig, 'playing');

    expect(isValidMove(state.board, -1, 0)).toBe(false);
    expect(isValidMove(state.board, 0, BOARD_SIZE)).toBe(false);

    state = makeMove(state, 7, 7);
    expect(state.board[7][7]).toBe('X');
    expect(state.currentPlayer).toBe('O');
    expect(isValidMove(state.board, 7, 7)).toBe(false);

    // Attempting to overwrite occupied cell leaves state untouched
    const sameState = makeMove(state, 7, 7);
    expect(sameState).toBe(state);

    // Build X win along row 7
    state = makeMove(state, 0, 0); // O
    state = makeMove(state, 7, 8); // X
    state = makeMove(state, 0, 1); // O
    state = makeMove(state, 7, 9); // X
    state = makeMove(state, 0, 2); // O
    state = makeMove(state, 7, 10); // X
    state = makeMove(state, 0, 3); // O
    state = makeMove(state, 7, 11); // X wins!

    expect(state.phase).toBe('finished');
    expect(state.winner).toBe('X');
    expect(state.status).toBe('x_wins');

    // No further moves allowed after game ends
    const afterEnd = makeMove(state, 5, 5);
    expect(afterEnd).toBe(state);
    expect(afterEnd.board[5][5]).toBeNull();
  });

  it('detects a draw when the board is completely full with no winner', () => {
    const drawBoard = buildDrawBoard();
    expect(checkWinner(drawBoard)).toBeNull();
    expect(checkDraw(drawBoard)).toBe(true);

    // Sanity check: board with 1 empty cell is NOT a draw
    drawBoard[14][14] = null;
    expect(checkDraw(drawBoard)).toBe(false);
  });

  it('switches turns properly', () => {
    expect(switchTurn('X')).toBe('O');
    expect(switchTurn('O')).toBe('X');
  });

  it('resolves first turn accurately for all AI combinations', () => {
    const xFirst = createInitialGameState(
      { mode: 'ai', difficulty: 'easy', humanPlayer: 'X', firstTurn: 'player' },
      'playing'
    );
    expect(xFirst.currentPlayer).toBe('X');
    expect(xFirst.isAIThinking).toBe(false);

    const oHumanFirst = createInitialGameState(
      { mode: 'ai', difficulty: 'easy', humanPlayer: 'O', firstTurn: 'player' },
      'playing'
    );
    expect(oHumanFirst.currentPlayer).toBe('O');
    expect(oHumanFirst.isAIThinking).toBe(false);

    const aiFirstXHuman = createInitialGameState(
      { mode: 'ai', difficulty: 'easy', humanPlayer: 'X', firstTurn: 'ai' },
      'playing'
    );
    expect(aiFirstXHuman.currentPlayer).toBe('O');
    expect(aiFirstXHuman.isAIThinking).toBe(true);
    expect(aiFirstXHuman.status).toBe('ai_thinking');
  });

  it('handles undo properly in Two Players mode', () => {
    let state = createInitialGameState(
      { mode: 'pvp', difficulty: 'easy', humanPlayer: 'X', firstTurn: 'player' },
      'playing'
    );

    expect(canUndoMove(state)).toBe(false);
    expect(undoMove(state)).toBe(state);

    state = makeMove(state, 7, 7); // X
    state = makeMove(state, 7, 8); // O
    expect(state.moveHistory).toHaveLength(2);

    state = undoMove(state);
    expect(state.moveHistory).toHaveLength(1);
    expect(state.board[7][8]).toBeNull();
    expect(state.board[7][7]).toBe('X');
    expect(state.currentPlayer).toBe('O');
    expect(state.lastMove).toEqual({ row: 7, col: 7 });

    state = undoMove(state);
    expect(state.moveHistory).toHaveLength(0);
    expect(state.board[7][7]).toBeNull();
    expect(state.currentPlayer).toBe('X');
    expect(state.lastMove).toBeNull();
  });

  it('handles undo properly in Play with AI mode across edge cases', () => {
    // Player goes first
    let state = createInitialGameState(
      { mode: 'ai', difficulty: 'medium', humanPlayer: 'X', firstTurn: 'player' },
      'playing'
    );

    // Human makes move 1; AI has NOT replied yet (AI thinking)
    state = makeMove(state, 7, 7, 'X');
    expect(state.isAIThinking).toBe(true);
    expect(canUndoMove(state)).toBe(true);
    const undoneOne = undoMove(state);
    expect(undoneOne.moveHistory).toHaveLength(0);
    expect(undoneOne.currentPlayer).toBe('X');
    expect(undoneOne.isAIThinking).toBe(false);

    // Human makes move 1, AI replies move 2 -> undo removes BOTH
    state = makeMove(state, 7, 8, 'O');
    expect(state.moveHistory).toHaveLength(2);
    const undoneTwo = undoMove(state);
    expect(undoneTwo.moveHistory).toHaveLength(0);
    expect(undoneTwo.board[7][7]).toBeNull();
    expect(undoneTwo.board[7][8]).toBeNull();
    expect(undoneTwo.currentPlayer).toBe('X');
    expect(undoneTwo.isAIThinking).toBe(false);

    // AI goes first, only AI opening move on board -> undo disabled
    let aiFirst = createInitialGameState(
      { mode: 'ai', difficulty: 'hard', humanPlayer: 'X', firstTurn: 'ai' },
      'playing'
    );
    aiFirst = makeMove(aiFirst, 7, 7, 'O');
    expect(canUndoMove(aiFirst)).toBe(false);
    expect(undoMove(aiFirst)).toBe(aiFirst);

    // Human replies, AI replies again -> undo pops AI + Human back to human turn
    aiFirst = makeMove(aiFirst, 7, 8, 'X');
    aiFirst = makeMove(aiFirst, 6, 7, 'O');
    const afterUndo = undoMove(aiFirst);
    expect(afterUndo.moveHistory).toHaveLength(1);
    expect(afterUndo.board[7][7]).toBe('O');
    expect(afterUndo.board[7][8]).toBeNull();
    expect(afterUndo.board[6][7]).toBeNull();
    expect(afterUndo.currentPlayer).toBe('X');
    expect(afterUndo.isAIThinking).toBe(false);
  });

  it('prevents human from playing during AI turn', () => {
    let state = createInitialGameState(
      { mode: 'ai', difficulty: 'medium', humanPlayer: 'X', firstTurn: 'player' },
      'playing'
    );
    state = makeMove(state, 7, 7, 'X');
    expect(state.currentPlayer).toBe('O');
    expect(state.isAIThinking).toBe(true);

    // Attempted illegal second X move during AI turn is rejected
    const blocked = makeMove(state, 7, 8, 'X');
    expect(blocked).toBe(state);
    expect(blocked.board[7][8]).toBeNull();
  });

  it('resets board on restartGame while preserving mode settings', () => {
    let state = createInitialGameState(
      { mode: 'ai', difficulty: 'hard', humanPlayer: 'O', firstTurn: 'ai' },
      'playing'
    );
    state = makeMove(state, 7, 7, 'X');
    state = makeMove(state, 7, 8, 'O');
    const restarted = restartGame(state);

    expect(restarted.board.flat().every((c) => c === null)).toBe(true);
    expect(restarted.moveHistory).toHaveLength(0);
    expect(restarted.mode).toBe('ai');
    expect(restarted.difficulty).toBe('hard');
    expect(restarted.humanPlayer).toBe('O');
    expect(restarted.firstTurn).toBe('ai');
    expect(restarted.currentPlayer).toBe('X');
    expect(restarted.isAIThinking).toBe(true);
    expect(restarted.phase).toBe('playing');
  });
});
