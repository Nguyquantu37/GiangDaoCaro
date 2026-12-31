export type Player = 'X' | 'O';

export type CellValue = Player | null;

export type Board = CellValue[][];

export type GameMode = 'pvp' | 'ai';

export type AIDifficulty = 'easy' | 'medium' | 'hard';

export type FirstTurnOption = 'player' | 'ai';

export type GamePhase = 'menu' | 'playing' | 'finished';

export type GameStatusCode =
  | 'waiting'
  | 'x_turn'
  | 'o_turn'
  | 'ai_thinking'
  | 'x_wins'
  | 'o_wins'
  | 'draw';

export interface Position {
  row: number;
  col: number;
}

export interface Move extends Position {
  player: Player;
  moveNumber: number;
}

export interface WinResult {
  winner: Player;
  line: Position[];
}

export interface GameConfig {
  mode: GameMode;
  difficulty: AIDifficulty;
  humanPlayer: Player;
  firstTurn: FirstTurnOption;
}

export interface ModeStatistics {
  totalGames: number;
  xWins: number;
  oWins: number;
  draws: number;
}

export interface AIStatistics {
  totalGames: number;
  playerWins: number;
  aiWins: number;
  draws: number;
}

export interface GameStatistics {
  totalGames: number;
  playerWins: number;
  aiWins: number;
  draws: number;
  pvp: ModeStatistics;
  ai: AIStatistics;
}

export interface GameState {
  board: Board;
  currentPlayer: Player;
  mode: GameMode;
  difficulty: AIDifficulty;
  humanPlayer: Player;
  aiPlayer: Player;
  firstTurn: FirstTurnOption;
  moveHistory: Move[];
  phase: GamePhase;
  status: GameStatusCode;
  winner: Player | null;
  winningLine: Position[];
  lastMove: Position | null;
  isAIThinking: boolean;
}

export const BOARD_SIZE = 15;
export const WIN_LENGTH = 5;
