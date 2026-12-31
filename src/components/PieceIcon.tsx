import React from 'react';
import type { Player } from '../types/game';

interface PieceIconProps {
  player: Player;
  className?: string;
}

export const PieceIcon: React.FC<PieceIconProps> = ({ player, className }) => {
  if (player === 'X') {
    return (
      <svg
        viewBox="0 0 36 36"
        className={className}
        aria-hidden="true"
        fill="none"
      >
        <path
          d="M8.5 8.5L27.5 27.5M27.5 8.5L8.5 27.5"
          stroke="currentColor"
          strokeWidth="4.4"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 36 36"
      className={className}
      aria-hidden="true"
      fill="none"
    >
      <circle
        cx="18"
        cy="18"
        r="10.2"
        stroke="currentColor"
        strokeWidth="4.2"
      />
    </svg>
  );
};
