import React from 'react';
import { Award, Equal, Loader2, Sparkles } from 'lucide-react';
import { getStatusLabel } from '../game/gameLogic';
import type { GameStatusCode, Player } from '../types/game';
import { PieceIcon } from './PieceIcon';

interface GameStatusProps {
  status: GameStatusCode;
  moveCount: number;
  winner: Player | null;
}

export const GameStatus: React.FC<GameStatusProps> = ({
  status,
  moveCount,
  winner,
}) => {
  const label = getStatusLabel(status);

  const variantClass =
    status === 'x_wins' || status === 'o_wins'
      ? 'status-card--win'
      : status === 'draw'
      ? 'status-card--draw'
      : status === 'ai_thinking'
      ? 'status-card--thinking'
      : status === 'x_turn'
      ? 'status-card--x'
      : status === 'o_turn'
      ? 'status-card--o'
      : 'status-card--waiting';

  return (
    <div
      className={`status-card ${variantClass}`}
      role="status"
      aria-live="polite"
    >
      <div className="status-card__main">
        <span className="status-card__indicator" aria-hidden="true">
          {status === 'ai_thinking' && (
            <Loader2 size={18} className="spin" />
          )}
          {(status === 'x_wins' || status === 'o_wins') && (
            <Award size={19} />
          )}
          {status === 'draw' && <Equal size={19} />}
          {status === 'waiting' && <Sparkles size={17} />}
          {status === 'x_turn' && (
            <PieceIcon player="X" className="status-card__piece status-card__piece--x" />
          )}
          {status === 'o_turn' && (
            <PieceIcon player="O" className="status-card__piece status-card__piece--o" />
          )}
        </span>

        <div className="status-card__text">
          <span className="status-card__label">{label}</span>
          {status === 'ai_thinking' && (
            <span className="thinking-dots" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
          )}
          {winner && (
            <span className="status-card__sub">Five in a row achieved</span>
          )}
        </div>
      </div>

      <span className="status-card__moves" title="Moves played">
        Move {moveCount}
      </span>
    </div>
  );
};
