import type { GameStatistics } from '../types/game';

const STATS_STORAGE_KEY = 'caro_game_statistics_v1';
const SOUND_STORAGE_KEY = 'caro_game_sound_enabled_v1';

export function createEmptyStatistics(): GameStatistics {
  return {
    totalGames: 0,
    playerWins: 0,
    aiWins: 0,
    draws: 0,
    pvp: {
      totalGames: 0,
      xWins: 0,
      oWins: 0,
      draws: 0,
    },
    ai: {
      totalGames: 0,
      playerWins: 0,
      aiWins: 0,
      draws: 0,
    },
  };
}

function toSafeCount(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return 0;
  }
  return Math.floor(value);
}

function isStorageAvailable(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

export function loadStatistics(): GameStatistics {
  if (!isStorageAvailable()) {
    return createEmptyStatistics();
  }

  try {
    const raw = window.localStorage.getItem(STATS_STORAGE_KEY);
    if (!raw) {
      return createEmptyStatistics();
    }

    const parsed = JSON.parse(raw) as Partial<GameStatistics>;
    const pvpTotal = toSafeCount(parsed.pvp?.totalGames);
    const pvpXWins = toSafeCount(parsed.pvp?.xWins);
    const pvpOWins = toSafeCount(parsed.pvp?.oWins);
    const pvpDraws = toSafeCount(parsed.pvp?.draws);

    const aiTotal = toSafeCount(parsed.ai?.totalGames);
    const aiPlayerWins = toSafeCount(parsed.ai?.playerWins);
    const aiWins = toSafeCount(parsed.ai?.aiWins);
    const aiDraws = toSafeCount(parsed.ai?.draws);

    return {
      totalGames: toSafeCount(parsed.totalGames) || pvpTotal + aiTotal,
      playerWins: toSafeCount(parsed.playerWins) || aiPlayerWins,
      aiWins: toSafeCount(parsed.aiWins) || aiWins,
      draws: toSafeCount(parsed.draws) || pvpDraws + aiDraws,
      pvp: {
        totalGames: pvpTotal,
        xWins: pvpXWins,
        oWins: pvpOWins,
        draws: pvpDraws,
      },
      ai: {
        totalGames: aiTotal,
        playerWins: aiPlayerWins,
        aiWins,
        draws: aiDraws,
      },
    };
  } catch {
    return createEmptyStatistics();
  }
}

export function saveStatistics(stats: GameStatistics): void {
  if (!isStorageAvailable()) {
    return;
  }

  try {
    window.localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage quota or private browsing errors cleanly
  }
}

export function loadSoundPreference(): boolean {
  if (!isStorageAvailable()) {
    return true;
  }

  try {
    const raw = window.localStorage.getItem(SOUND_STORAGE_KEY);
    if (raw === null) {
      return true;
    }
    return raw === 'true';
  } catch {
    return true;
  }
}

export function saveSoundPreference(enabled: boolean): void {
  if (!isStorageAvailable()) {
    return;
  }

  try {
    window.localStorage.setItem(SOUND_STORAGE_KEY, String(enabled));
  } catch {
    // Ignore storage quota or private browsing errors cleanly
  }
}
