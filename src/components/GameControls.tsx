import React from 'react';
import { PlusCircle, RotateCcw, Undo2, Volume2, VolumeX } from 'lucide-react';

interface GameControlsProps {
  canUndo: boolean;
  soundEnabled: boolean;
  onNewGame: () => void;
  onRestart: () => void;
  onUndo: () => void;
  onToggleSound: () => void;
}

export const GameControls: React.FC<GameControlsProps> = ({
  canUndo,
  soundEnabled,
  onNewGame,
  onRestart,
  onUndo,
  onToggleSound,
}) => {
  return (
    <div className="controls-card" aria-label="Game controls">
      <button
        type="button"
        className="ctrl-btn ctrl-btn--primary"
        onClick={onNewGame}
      >
        <PlusCircle size={17} />
        <span>New Game</span>
      </button>

      <button
        type="button"
        className="ctrl-btn"
        onClick={onRestart}
      >
        <RotateCcw size={17} />
        <span>Restart</span>
      </button>

      <button
        type="button"
        className="ctrl-btn"
        onClick={onUndo}
        disabled={!canUndo}
      >
        <Undo2 size={17} />
        <span>Undo</span>
      </button>

      <button
        type="button"
        className="ctrl-btn"
        onClick={onToggleSound}
        aria-pressed={soundEnabled}
      >
        {soundEnabled ? <Volume2 size={17} /> : <VolumeX size={17} />}
        <span>{soundEnabled ? 'Sound On' : 'Sound Off'}</span>
      </button>
    </div>
  );
};
