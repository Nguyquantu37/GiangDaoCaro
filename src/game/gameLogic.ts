import {
  BOARD_SIZE,
  type Board,
  type GameConfig,
  type GameState,
  type GameStatusCode,
  type Move,
  type Player,
  type Position,
} from '../types/game';
import { checkDraw, checkWinner } from './winDetection';

export function initializeBoard(size: number = BOARD_SIZE): Board {
  return Array.from({ length: size }, () => Array<Player | null>(size).fill(null));
}

export function cloneBoard(board: Board): Board {
  return board.map((row) => [...row]);
}

export function switchTurn(player: Player): Player {
  return player === 'X' ? 'O' : 'X';
}

export function getOppositePlayer(player: Player): Player {
  return switchTurn(player);
}

export function isValidMove(board: Board, row: number, col: number): boolean {
  if (
    !Number.isInteger(row) ||
    !Number.isInteger(col) ||
    row < 0 ||
    row >= board.length
  ) {
    return false;
  }

  const targetRow = board[row];
  if (!targetRow || col < 0 || col >= targetRow.length) {
    return false;
  }

  return targetRow[col] === null;
}

export function resolveStartingPlayer(config: GameConfig): Player {
  if (config.mode === 'pvp') {
    return 'X';
  }
  return config.firstTurn === 'player'
    ? config.humanPlayer
    : getOppositePlayer(config.humanPlayer);
}

export function deriveStatus(state: Pick<
  GameState,
  'phase' | 'winner' | 'isAIThinking' | 'currentPlayer' | 'status'
>): GameStatusCode {
  if (state.phase === 'menu') {
    return 'waiting';
  }

  if (state.phase === 'finished') {
    if (state.winner === 'X') {
      return 'x_wins';
    }
    if (state.winner === 'O') {
      return 'o_wins';
    }
    return 'draw';
  }

  if (state.isAIThinking) {
    return 'ai_thinking';
  }

  return state.currentPlayer === 'X' ? 'x_turn' : 'o_turn';
}

export function createInitialGameState(
  config: GameConfig,
  phase: GameState['phase'] = 'menu'
): GameState {
  const aiPlayer = getOppositePlayer(config.humanPlayer);
  const currentPlayer = resolveStartingPlayer(config);
  const isAIStarting =
    phase === 'playing' && config.mode === 'ai' && currentPlayer === aiPlayer;

  const base: GameState = {
    board: initializeBoard(BOARD_SIZE),
    currentPlayer,
    mode: config.mode,
    difficulty: config.difficulty,
    humanPlayer: config.humanPlayer,
    aiPlayer,
    firstTurn: config.firstTurn,
    moveHistory: [],
    phase,
    status: 'waiting',
    winner: null,
    winningLine: [],
    lastMove: null,
    isAIThinking: isAIStarting,
  };

  base.status = deriveStatus(base);
  return base;
}

export function getStatusLabel(status: GameStatusCode): string {
  switch (status) {
    case 'waiting':
      return 'Waiting for player';
    case 'x_turn':
      return 'Player X Turn';
    case 'o_turn':
      return 'Player O Turn';
    case 'ai_thinking':
      return 'AI Thinking';
    case 'x_wins':
      return 'Player X Wins';
    case 'o_wins':
      return 'Player O Wins';
    case 'draw':
      return 'Draw';
  }
}

export function makeMove(
  state: GameState,
  row: number,
  col: number,
  actor?: Player
): GameState {
  if (state.phase !== 'playing' || state.winner !== null) {
    return state;
  }

  const player = actor ?? state.currentPlayer;
  if (player !== state.currentPlayer) {
    return state;
  }

  if (!isValidMove(state.board, row, col)) {
    return state;
  }

  const nextBoard = cloneBoard(state.board);
  nextBoard[row][col] = player;

  const move: Move = {
    row,
    col,
    player,
    moveNumber: state.moveHistory.length + 1,
  };
  const nextHistory = [...state.moveHistory, move];
  const lastMove: Position = { row, col };

  const winResult = checkWinner(nextBoard, lastMove);
  if (winResult) {
    const nextState: GameState = {
      ...state,
      board: nextBoard,
      moveHistory: nextHistory,
      lastMove,
      phase: 'finished',
      winner: winResult.winner,
      winningLine: winResult.line,
      isAIThinking: false,
      status: winResult.winner === 'X' ? 'x_wins' : 'o_wins',
    };
    return nextState;
  }

  if (checkDraw(nextBoard, lastMove)) {
    return {
      ...state,
      board: nextBoard,
      moveHistory: nextHistory,
      lastMove,
      phase: 'finished',
      winner: null,
      winningLine: [],
      isAIThinking: false,
      status: 'draw',
    };
  }

  const nextPlayer = switchTurn(player);
  const nextIsAIThinking = state.mode === 'ai' && nextPlayer === state.aiPlayer;

  const nextState: GameState = {
    ...state,
    board: nextBoard,
    currentPlayer: nextPlayer,
    moveHistory: nextHistory,
    lastMove,
    isAIThinking: nextIsAIThinking,
    status: nextIsAIThinking
      ? 'ai_thinking'
      : nextPlayer === 'X'
      ? 'x_turn'
      : 'o_turn',
  };
  return nextState;
}

export function canUndoMove(state: GameState): boolean {
  if (state.phase === 'menu' || state.moveHistory.length === 0) {
    return false;
  }

  if (state.mode === 'ai') {
    // Allow undo whenever there is at least one human move on the board
    // (or if only 1 AI opening move exists, wait — let's allow undoing back to human turn if human has moved;
    // if AI just played move 1 before human has moved, undo shouldn't drop the AI opening into nothing unless user restarts;
    // wait: actually in AI-first, if history has only [AI move 1], returning true would undo move 1 and immediately re-trigger AI move 1!
    // So in AI mode, only enable undo if there is at least one human move in history!)
    return state.moveHistory.some((m) => m.player === state.humanPlayer);
  }

  return true;
}

/**
 * Undoes the last move in PvP mode, or undoes back to the human's previous turn in AI mode.
 * Handles edge cases:
 * - No moves in history -> no change
 * - Human just moved and AI is still thinking -> undoes 1 move (human's move)
 * - AI already replied -> undoes 2 moves (AI's reply + human's move)
 * - AI moved first and human has not moved yet -> no change (avoids instant AI replay loop)
 */
export function undoMove(state: GameState): GameState {
  if (!canUndoMove(state)) {
    return state;
  }

  let nextHistory = [...state.moveHistory];

  if (state.mode === 'pvp') {
    nextHistory.pop();
  } else {
    // Pop until we remove the most recent human move (handles both 1-pop when AI thinking and 2-pop after AI reply)
    const lastMove = nextHistory[nextHistory.length - 1];
    if (lastMove.player === state.humanPlayer) {
      nextHistory.pop();
    } else {
      // Remove AI move(s) and the preceding human move
      while (
        nextHistory.length > 0 &&
        nextHistory[nextHistory.length - 1].player === state.aiPlayer
      ) {
        nextHistory.pop();
      }
      if (
        nextHistory.length > 0 &&
        nextHistory[nextHistory.length - 1].player === state.humanPlayer
      ) {
        nextHistory.pop();
      }
    }
  }

  const nextBoard = initializeBoard(state.board.length || BOARD_SIZE);
  for (const move of nextHistory) {
    nextBoard[move.row][move.col] = move.player;
  }

  const lastRemaining =
    nextHistory.length > 0 ? nextHistory[nextHistory.length - 1] : null;
  const startingPlayer = resolveStartingPlayer({
    mode: state.mode,
    difficulty: state.difficulty,
    humanPlayer: state.humanPlayer,
    firstTurn: state.firstTurn,
  });

  const nextCurrentPlayer = lastRemaining
    ? switchTurn(lastRemaining.player)
    : startingPlayer;
  const nextIsAIThinking =
    state.mode === 'ai' && nextCurrentPlayer === state.aiPlayer;

  const nextState: GameState = {
    ...state,
    board: nextBoard,
    currentPlayer: nextCurrentPlayer,
    moveHistory: nextHistory,
    phase: 'playing',
    winner: null,
    winningLine: [],
    lastMove: lastRemaining ? { row: lastRemaining.row, col: lastRemaining.col } : null,
    isAIThinking: nextIsAIThinking,
    status: 'waiting',
  };
  nextState.status = deriveStatus(nextState);
  return nextState;
}

export function restartGame(state: GameState): GameState {
  return createInitialGameState(
    {
      mode: state.mode,
      difficulty: state.difficulty,
      humanPlayer: state.humanPlayer,
      firstTurn: state.firstTurn,
    },
    'playing'
  );
}
