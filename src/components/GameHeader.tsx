import React from 'react';
import { Home, Volume2, VolumeX } from 'lucide-react';

interface GameHeaderProps {
  soundEnabled: boolean;
  isOnMenu: boolean;
  onGoHome: () => void;
  onToggleSound: () => void;
}

export const GameHeader: React.FC<GameHeaderProps> = ({
  soundEnabled,
  isOnMenu,
  onGoHome,
  onToggleSound,
}) => {
  return (
    <header className="game-header">
      <div className="game-header__inner">
        <button
          type="button"
          className="brand"
          onClick={onGoHome}
          aria-label="Go to CARO GAME home"
        >
          <span className="brand__logo" aria-hidden="true">
            <svg viewBox="0 0 32 32" fill="none">
              <rect x="2" y="2" width="28" height="28" rx="6" fill="#EED4A6" stroke="#C79F65" strokeWidth="1.5" />
              <path d="M11.33 2V30M20.66 2V30M2 11.33H30M2 20.66H30" stroke="#7D5B34" strokeOpacity="0.45" strokeWidth="1" />
              <path d="M13.6 13.6L18.4 18.4M18.4 13.6L13.6 18.4" stroke="#1A2332" strokeWidth="2.1" strokeLinecap="round" />
              <circle cx="25.3" cy="25.3" r="2.7" stroke="#C83E3B" strokeWidth="1.9" />
              <circle cx="6.7" cy="6.7" r="2.7" stroke="#C83E3B" strokeWidth="1.9" />
            </svg>
          </span>
          <span className="brand__title">CARO GAME</span>
        </button>

        <nav className="header-actions" aria-label="Header actions">
          {!isOnMenu && (
            <button
              type="button"
              className="icon-btn"
              onClick={onGoHome}
              aria-label="Home menu"
              title="Home"
            >
              <Home size={18} />
              <span className="icon-btn__label">Home</span>
            </button>
          )}

          <button
            type="button"
            className="icon-btn"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'Mute sound' : 'Unmute sound'}
            aria-pressed={soundEnabled}
            title={soundEnabled ? 'Sound On' : 'Sound Off'}
          >
            {soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
            <span className="icon-btn__label">
              {soundEnabled ? 'Sound On' : 'Sound Off'}
            </span>
          </button>
        </nav>
      </div>
    </header>
  );
};
