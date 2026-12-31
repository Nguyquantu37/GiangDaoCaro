import React from 'react';
import { Cpu, User } from 'lucide-react';
import type { GameState, GameStatistics, Player } from '../types/game';
import { AI_DIFFICULTY_CONFIGS } from '../game/aiDifficulty';
import { PieceIcon } from './PieceIcon';

interface PlayerPanelProps {
  gameState: GameState;
  statistics: GameStatistics;
}

interface SinglePlayerCardProps {
  player: Player;
  name: string;
  roleTag: string;
  isAI: boolean;
  isActive: boolean;
  isWinner: boolean;
  wins: number;
  losses: number;
  draws: number;
}

const SinglePlayerCard: React.FC<SinglePlayerCardProps> = ({
  player,
  name,
  roleTag,
  isAI,
  isActive,
  isWinner,
  wins,
  losses,
  draws,
}) => {
  const classes = ['player-card', `player-card--${player.toLowerCase()}`];
  if (isActive) classes.push('player-card--active');
  if (isWinner) classes.push('player-card--winner');

  return (
    <div className={classes.join(' ')}>
      <div className="player-card__top">
        <div className="player-card__identity">
          <span className={`piece-badge piece-badge--${player.toLowerCase()}`}>
            <PieceIcon player={player} className="piece-badge__svg" />
          </span>
          <div className="player-card__meta">
            <span className="player-card__name">{name}</span>
            <span className="player-card__role">
              {isAI ? <Cpu size={12} /> : <User size={12} />}
              {roleTag}
            </span>
          </div>
        </div>

        {isActive && !isWinner && (
          <span className="turn-pill">{isAI ? 'Thinking' : 'Turn'}</span>
        )}
        {isWinner && <span className="win-pill">Winner</span>}
      </div>

      <div className="player-card__stats" aria-label={`${name} statistics`}>
        <div>
          <span className="stat-mini__value">{wins}</span>
          <span className="stat-mini__label">Wins</span>
        </div>
        <div>
          <span className="stat-mini__value">{losses}</span>
          <span className="stat-mini__label">Losses</span>
        </div>
        <div>
          <span className="stat-mini__value">{draws}</span>
          <span className="stat-mini__label">Draws</span>
        </div>
      </div>
    </div>
  );
};

export const PlayerPanel: React.FC<PlayerPanelProps> = ({
  gameState,
  statistics,
}) => {
  const players: Player[] = ['X', 'O'];
  const difficultyLabel = AI_DIFFICULTY_CONFIGS[gameState.difficulty].label;

  return (
    <div className="player-panel">
      {players.map((piece) => {
        const isAI = gameState.mode === 'ai' && piece === gameState.aiPlayer;
        const isHumanInAIMode =
          gameState.mode === 'ai' && piece === gameState.humanPlayer;

        const name =
          gameState.mode === 'pvp'
            ? `Player ${piece}`
            : isAI
            ? `AI (${difficultyLabel})`
            : 'You';

        const roleTag =
          gameState.mode === 'pvp'
            ? piece === 'X'
              ? 'First player'
              : 'Second player'
            : isAI
            ? 'Computer'
            : 'Human player';

        const isActive =
          gameState.phase === 'playing' && gameState.currentPlayer === piece;
        const isWinner =
          gameState.phase === 'finished' && gameState.winner === piece;

        let wins = 0;
        let losses = 0;
        let draws = 0;

        if (gameState.mode === 'pvp') {
          wins = piece === 'X' ? statistics.pvp.xWins : statistics.pvp.oWins;
          losses = piece === 'X' ? statistics.pvp.oWins : statistics.pvp.xWins;
          draws = statistics.pvp.draws;
        } else if (isHumanInAIMode) {
          wins = statistics.ai.playerWins;
          losses = statistics.ai.aiWins;
          draws = statistics.ai.draws;
        } else {
          wins = statistics.ai.aiWins;
          losses = statistics.ai.playerWins;
          draws = statistics.ai.draws;
        }

        return (
          <SinglePlayerCard
            key={piece}
            player={piece}
            name={name}
            roleTag={roleTag}
            isAI={isAI}
            isActive={isActive}
            isWinner={isWinner}
            wins={wins}
            losses={losses}
            draws={draws}
          />
        );
      })}
    </div>
  );
};
