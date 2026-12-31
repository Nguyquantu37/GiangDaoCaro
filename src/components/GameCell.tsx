import React from 'react';
import type { CellValue, Player } from '../types/game';
import { PieceIcon } from './PieceIcon';

interface GameCellProps {
  row: number;
  col: number;
  value: CellValue;
  previewPlayer: Player | null;
  isLastMove: boolean;
  isWinning: boolean;
  isStarPoint: boolean;
  disabled: boolean;
  onCellClick: (row: number, col: number) => void;
}

const COLUMN_LETTERS = 'ABCDEFGHIJKLMNO';

const GameCellComponent: React.FC<GameCellProps> = ({
  row,
  col,
  value,
  previewPlayer,
  isLastMove,
  isWinning,
  isStarPoint,
  disabled,
  onCellClick,
}) => {
  const coordLabel = `${COLUMN_LETTERS[col] ?? col + 1}${row + 1}`;
  const stateLabel = value ? `occupied by ${value}` : 'empty';

  const classes = ['board-cell'];
  if (isLastMove) classes.push('board-cell--last');
  if (isWinning) classes.push('board-cell--win');
  if (disabled && !value) classes.push('board-cell--locked');
  if (!value && !disabled && previewPlayer) classes.push('board-cell--interactive');

  return (
    <button
      type="button"
      className={classes.join(' ')}
      onClick={() => onCellClick(row, col)}
      disabled={disabled || value !== null}
      aria-label={`Cell ${coordLabel}, ${stateLabel}`}
      data-row={row}
      data-col={col}
      data-piece={value ?? undefined}
      role="gridcell"
    >
      {isStarPoint && !value && <span className="board-cell__star" aria-hidden="true" />}

      {value && (
        <span
          className={`stone stone--${value.toLowerCase()} ${
            isLastMove ? 'stone--last' : ''
          } ${isWinning ? 'stone--win' : ''}`}
        >
          <PieceIcon player={value} className="stone__svg" />
        </span>
      )}

      {!value && !disabled && previewPlayer && (
        <span
          className={`stone-ghost stone-ghost--${previewPlayer.toLowerCase()}`}
          aria-hidden="true"
        >
          <PieceIcon player={previewPlayer} className="stone__svg" />
        </span>
      )}
    </button>
  );
};

export const GameCell = React.memo(GameCellComponent);
