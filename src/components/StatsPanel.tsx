import React from 'react';
import { BarChart3, Trash2 } from 'lucide-react';
import type { GameMode, GameStatistics } from '../types/game';

interface StatsPanelProps {
  statistics: GameStatistics;
  activeMode: GameMode;
  onRequestReset: () => void;
}

export const StatsPanel: React.FC<StatsPanelProps> = ({
  statistics,
  activeMode,
  onRequestReset,
}) => {
  const hasStats = statistics.totalGames > 0;

  return (
    <section className="stats-card" aria-label="Game statistics">
      <div className="stats-card__header">
        <h2 className="stats-card__title">
          <BarChart3 size={15} />
          <span>Statistics</span>
        </h2>
        {hasStats && (
          <button
            type="button"
            className="text-btn"
            onClick={onRequestReset}
            title="Clear saved statistics"
          >
            <Trash2 size={13} />
            <span>Reset</span>
          </button>
        )}
      </div>

      <div className="stats-grid">
        <div className="stats-item">
          <span className="stats-item__value">{statistics.totalGames}</span>
          <span className="stats-item__label">Total Games</span>
        </div>

        {activeMode === 'ai' ? (
          <>
            <div className="stats-item">
              <span className="stats-item__value stats-item__value--x">
                {statistics.ai.playerWins}
              </span>
              <span className="stats-item__label">Player Wins</span>
            </div>
            <div className="stats-item">
              <span className="stats-item__value stats-item__value--o">
                {statistics.ai.aiWins}
              </span>
              <span className="stats-item__label">AI Wins</span>
            </div>
            <div className="stats-item">
              <span className="stats-item__value">{statistics.ai.draws}</span>
              <span className="stats-item__label">Draws</span>
            </div>
          </>
        ) : (
          <>
            <div className="stats-item">
              <span className="stats-item__value stats-item__value--x">
                {statistics.pvp.xWins}
              </span>
              <span className="stats-item__label">X Wins</span>
            </div>
            <div className="stats-item">
              <span className="stats-item__value stats-item__value--o">
                {statistics.pvp.oWins}
              </span>
              <span className="stats-item__label">O Wins</span>
            </div>
            <div className="stats-item">
              <span className="stats-item__value">{statistics.pvp.draws}</span>
              <span className="stats-item__label">Draws</span>
            </div>
          </>
        )}
      </div>

      <div className="stats-footnote">
        {activeMode === 'ai' ? (
          <span>
            Two Players: {statistics.pvp.xWins} X · {statistics.pvp.oWins} O ·{' '}
            {statistics.pvp.draws} Draw
          </span>
        ) : (
          <span>
            vs AI: {statistics.playerWins} Win · {statistics.aiWins} AI ·{' '}
            {statistics.ai.draws} Draw
          </span>
        )}
      </div>
    </section>
  );
};
