import type { AIDifficulty, Board, Player, Position } from '../types/game';
import { getAIMove } from './aiEngine';

export interface AIWorkerRequest {
  requestId: number;
  board: Board;
  aiPlayer: Player;
  difficulty: AIDifficulty;
  minDelayMs: number;
}

export interface AIWorkerResponse {
  requestId: number;
  move: Position | null;
}

self.onmessage = (event: MessageEvent<AIWorkerRequest>) => {
  const { requestId, board, aiPlayer, difficulty, minDelayMs } = event.data;
  const startedAt = Date.now();
  const move = getAIMove(board, aiPlayer, difficulty);
  const elapsed = Date.now() - startedAt;
  const remaining = Math.max(0, minDelayMs - elapsed);

  const respond = () => {
    const payload: AIWorkerResponse = { requestId, move };
    self.postMessage(payload);
  };

  if (remaining > 0) {
    setTimeout(respond, remaining);
  } else {
    respond();
  }
};
