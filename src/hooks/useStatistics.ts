import { useCallback, useState } from 'react';
import type { GameMode, GameStatistics, Player } from '../types/game';
import {
  createEmptyStatistics,
  loadStatistics,
  saveStatistics,
} from '../utils/storage';

export function useStatistics() {
  const [statistics, setStatistics] = useState<GameStatistics>(() => loadStatistics());

  const recordResult = useCallback(
    (mode: GameMode, winner: Player | null, humanPlayer: Player) => {
      setStatistics((prev) => {
        const next: GameStatistics = {
          totalGames: prev.totalGames + 1,
          playerWins: prev.playerWins,
          aiWins: prev.aiWins,
          draws: prev.draws,
          pvp: { ...prev.pvp },
          ai: { ...prev.ai },
        };

        if (mode === 'pvp') {
          next.pvp.totalGames += 1;
          if (winner === 'X') {
            next.pvp.xWins += 1;
          } else if (winner === 'O') {
            next.pvp.oWins += 1;
          } else {
            next.pvp.draws += 1;
            next.draws += 1;
          }
        } else {
          next.ai.totalGames += 1;
          if (winner === null) {
            next.ai.draws += 1;
            next.draws += 1;
          } else if (winner === humanPlayer) {
            next.ai.playerWins += 1;
            next.playerWins += 1;
          } else {
            next.ai.aiWins += 1;
            next.aiWins += 1;
          }
        }

        saveStatistics(next);
        return next;
      });
    },
    []
  );

  const resetStatistics = useCallback(() => {
    const empty = createEmptyStatistics();
    saveStatistics(empty);
    setStatistics(empty);
  }, []);

  return {
    statistics,
    recordResult,
    resetStatistics,
  };
}
