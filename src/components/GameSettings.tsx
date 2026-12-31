import React from 'react';
import { Cpu, Play, Users } from 'lucide-react';
import { AI_DIFFICULTY_CONFIGS, DIFFICULTY_LIST } from '../game/aiDifficulty';
import type {
  AIDifficulty,
  FirstTurnOption,
  GameConfig,
  GameMode,
  Player,
} from '../types/game';
import { PieceIcon } from './PieceIcon';

interface GameSettingsProps {
  config: GameConfig;
  onModeChange: (mode: GameMode) => void;
  onDifficultyChange: (difficulty: AIDifficulty) => void;
  onHumanPlayerChange: (player: Player) => void;
  onFirstTurnChange: (firstTurn: FirstTurnOption) => void;
  onStartGame: () => void;
}

export const GameSettings: React.FC<GameSettingsProps> = ({
  config,
  onModeChange,
  onDifficultyChange,
  onHumanPlayerChange,
  onFirstTurnChange,
  onStartGame,
}) => {
  const activeDifficulty = AI_DIFFICULTY_CONFIGS[config.difficulty];

  return (
    <section className="setup-card" aria-label="Game mode setup">
      <div className="setup-section">
        <span className="setup-label">Game Mode</span>
        <div className="mode-grid">
          <button
            type="button"
            className={`mode-option ${
              config.mode === 'pvp' ? 'mode-option--active' : ''
            }`}
            onClick={() => onModeChange('pvp')}
            aria-pressed={config.mode === 'pvp'}
          >
            <span className="mode-option__icon">
              <Users size={22} />
            </span>
            <span className="mode-option__title">Two Players</span>
            <span className="mode-option__desc">
              Local match on the same device
            </span>
          </button>

          <button
            type="button"
            className={`mode-option ${
              config.mode === 'ai' ? 'mode-option--active' : ''
            }`}
            onClick={() => onModeChange('ai')}
            aria-pressed={config.mode === 'ai'}
          >
            <span className="mode-option__icon">
              <Cpu size={22} />
            </span>
            <span className="mode-option__title">Play with AI</span>
            <span className="mode-option__desc">
              Challenge 3 tactical difficulty tiers
            </span>
          </button>
        </div>
      </div>

      {config.mode === 'ai' && (
        <div className="ai-options">
          <div className="setup-row">
            <div className="setup-section">
              <span className="setup-label">Choose Piece</span>
              <div className="segmented" role="group" aria-label="Choose piece">
                {(['X', 'O'] as Player[]).map((piece) => (
                  <button
                    key={piece}
                    type="button"
                    className={`segmented__btn ${
                      config.humanPlayer === piece ? 'segmented__btn--active' : ''
                    }`}
                    onClick={() => onHumanPlayerChange(piece)}
                    aria-pressed={config.humanPlayer === piece}
                  >
                    <PieceIcon
                      player={piece}
                      className={`segmented__piece segmented__piece--${piece.toLowerCase()}`}
                    />
                    <span>Play as {piece}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="setup-section">
              <span className="setup-label">First Move</span>
              <div className="segmented" role="group" aria-label="First move">
                <button
                  type="button"
                  className={`segmented__btn ${
                    config.firstTurn === 'player' ? 'segmented__btn--active' : ''
                  }`}
                  onClick={() => onFirstTurnChange('player')}
                  aria-pressed={config.firstTurn === 'player'}
                >
                  Player First
                </button>
                <button
                  type="button"
                  className={`segmented__btn ${
                    config.firstTurn === 'ai' ? 'segmented__btn--active' : ''
                  }`}
                  onClick={() => onFirstTurnChange('ai')}
                  aria-pressed={config.firstTurn === 'ai'}
                >
                  AI First
                </button>
              </div>
            </div>
          </div>

          <div className="setup-section">
            <span className="setup-label">Difficulty</span>
            <div
              className="segmented segmented--three"
              role="group"
              aria-label="AI Difficulty"
            >
              {DIFFICULTY_LIST.map((diff) => (
                <button
                  key={diff}
                  type="button"
                  className={`segmented__btn ${
                    config.difficulty === diff ? 'segmented__btn--active' : ''
                  }`}
                  onClick={() => onDifficultyChange(diff)}
                  aria-pressed={config.difficulty === diff}
                >
                  {AI_DIFFICULTY_CONFIGS[diff].label}
                </button>
              ))}
            </div>
            <p className="setup-hint">{activeDifficulty.description}</p>
          </div>
        </div>
      )}

      <button type="button" className="start-btn" onClick={onStartGame}>
        <Play size={18} fill="currentColor" />
        <span>Start Game</span>
      </button>
    </section>
  );
};
