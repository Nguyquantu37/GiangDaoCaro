import React, { useMemo } from 'react';
import { BOARD_SIZE, type Board, type Player, type Position } from '../types/game';
import { GameCell } from './GameCell';

interface GameBoardProps {
  board: Board;
  lastMove: Position | null;
  winningLine: Position[];
  previewPlayer: Player | null;
  interactive: boolean;
  onCellClick: (row: number, col: number) => void;
}

const STAR_POINTS = new Set([
  '3,3',
  '3,11',
  '7,7',
  '11,3',
  '11,11',
]);

const COL_LABELS = Array.from({ length: BOARD_SIZE }, (_, i) =>
  String.fromCharCode(65 + i)
);
const ROW_LABELS = Array.from({ length: BOARD_SIZE }, (_, i) => i + 1);

export const GameBoard: React.FC<GameBoardProps> = ({
  board,
  lastMove,
  winningLine,
  previewPlayer,
  interactive,
  onCellClick,
}) => {
  const winningSet = useMemo(
    () => new Set(winningLine.map((p) => `${p.row},${p.col}`)),
    [winningLine]
  );

  return (
    <div className="board-frame" aria-label="15 by 15 Gomoku game board">
      <div className="board-coords-top" aria-hidden="true">
        {COL_LABELS.map((label) => (
          <span key={label}>{label}</span>
        ))}
      </div>

      <div className="board-middle">
        <div className="board-coords-left" aria-hidden="true">
          {ROW_LABELS.map((num) => (
            <span key={num}>{num}</span>
          ))}
        </div>

        <div
          className="board-grid"
          role="grid"
          aria-rowcount={BOARD_SIZE}
          aria-colcount={BOARD_SIZE}
        >
          {board.map((row, rowIndex) =>
            row.map((cell, colIndex) => {
              const key = `${rowIndex},${colIndex}`;
              const isLastMove =
                lastMove !== null &&
                lastMove.row === rowIndex &&
                lastMove.col === colIndex;
              const isWinning = winningSet.has(key);

              return (
                <GameCell
                  key={key}
                  row={rowIndex}
                  col={colIndex}
                  value={cell}
                  previewPlayer={interactive ? previewPlayer : null}
                  isLastMove={isLastMove}
                  isWinning={isWinning}
                  isStarPoint={STAR_POINTS.has(key)}
                  disabled={!interactive}
                  onCellClick={onCellClick}
                />
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
