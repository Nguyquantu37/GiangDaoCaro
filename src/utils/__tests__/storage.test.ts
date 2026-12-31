import { beforeEach, describe, expect, it } from 'vitest';
import {
  createEmptyStatistics,
  loadSoundPreference,
  loadStatistics,
  saveSoundPreference,
  saveStatistics,
} from '../storage';

describe('storage utilities', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('returns empty statistics when localStorage is empty', () => {
    const stats = loadStatistics();
    expect(stats).toEqual(createEmptyStatistics());
  });

  it('persists and reloads game statistics accurately', () => {
    const sample = {
      totalGames: 7,
      playerWins: 3,
      aiWins: 1,
      draws: 1,
      pvp: {
        totalGames: 2,
        xWins: 1,
        oWins: 1,
        draws: 0,
      },
      ai: {
        totalGames: 5,
        playerWins: 3,
        aiWins: 1,
        draws: 1,
      },
    };

    saveStatistics(sample);
    expect(loadStatistics()).toEqual(sample);
  });

  it('recovers gracefully from corrupted JSON in localStorage', () => {
    window.localStorage.setItem('caro_game_statistics_v1', '{invalid-json');
    expect(loadStatistics()).toEqual(createEmptyStatistics());
  });

  it('persists sound preference', () => {
    expect(loadSoundPreference()).toBe(true);
    saveSoundPreference(false);
    expect(loadSoundPreference()).toBe(false);
    saveSoundPreference(true);
    expect(loadSoundPreference()).toBe(true);
  });
});
