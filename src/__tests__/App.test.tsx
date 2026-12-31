import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import App from '../App';

describe('CARO GAME App integration', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders menu screen with Waiting for player and mode options', () => {
    render(<App />);
    expect(screen.getByText('CARO GAME')).toBeInTheDocument();
    expect(screen.getByText('Waiting for player')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Two Players/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Play with AI/i })).toBeInTheDocument();
  });

  it('supports Two Players match, win detection, Undo, and persistent stats', () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /Two Players/i }));
    fireEvent.click(screen.getByRole('button', { name: /Start Game/i }));

    expect(screen.getAllByText('Player X Turn').length).toBeGreaterThan(0);

    const clickCell = (r: number, c: number) => {
      const cell = document.querySelector(
        `[data-row="${r}"][data-col="${c}"]`
      ) as HTMLButtonElement;
      fireEvent.click(cell);
    };

    // Move X then Undo
    clickCell(7, 7);
    expect(screen.getAllByText('Player O Turn').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: /Undo/i }));
    expect(screen.getAllByText('Player X Turn').length).toBeGreaterThan(0);

    // Play out a quick horizontal win for X on row 7
    const moves: [number, number][] = [
      [7, 4], // X
      [8, 4], // O
      [7, 5], // X
      [8, 5], // O
      [7, 6], // X
      [8, 6], // O
      [7, 7], // X
      [8, 7], // O
      [7, 8], // X wins!
    ];
    for (const [r, c] of moves) {
      clickCell(r, c);
    }

    expect(screen.getAllByText('Player X Wins').length).toBeGreaterThan(0);
    // Persisted to localStorage
    const saved = JSON.parse(
      window.localStorage.getItem('caro_game_statistics_v1') || '{}'
    );
    expect(saved.totalGames).toBe(1);
    expect(saved.pvp.xWins).toBe(1);
  });

  it('blocks rapid multiple clicks while AI is thinking', () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /Play with AI/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Easy' }));
    fireEvent.click(screen.getByRole('button', { name: /Start Game/i }));

    const firstCell = document.querySelector(
      '[data-row="7"][data-col="7"]'
    ) as HTMLButtonElement;
    const secondCell = document.querySelector(
      '[data-row="7"][data-col="8"]'
    ) as HTMLButtonElement;

    fireEvent.click(firstCell);
    expect(screen.getAllByText('AI Thinking').length).toBeGreaterThan(0);

    // Trying to place a second stone immediately must be ignored
    fireEvent.click(secondCell);
    expect(secondCell.getAttribute('data-piece')).toBeNull();

    // Advance timer so AI completes its move
    act(() => {
      vi.advanceTimersByTime(600);
    });

    const occupied = document.querySelectorAll('[data-piece]').length;
    expect(occupied).toBe(2);
    expect(screen.getAllByText('Player X Turn').length).toBeGreaterThan(0);
  });

  it('opens confirmation dialog on Restart when match is in progress', () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /Two Players/i }));
    fireEvent.click(screen.getByRole('button', { name: /Start Game/i }));

    const cell = document.querySelector(
      '[data-row="7"][data-col="7"]'
    ) as HTMLButtonElement;
    fireEvent.click(cell);

    fireEvent.click(screen.getByRole('button', { name: 'Restart' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Restart current game?')).toBeInTheDocument();

    // Confirm restart clears the board
    const confirmButtons = screen.getAllByRole('button', { name: 'Restart' });
    fireEvent.click(confirmButtons[confirmButtons.length - 1]);
    expect(document.querySelectorAll('[data-piece]')).toHaveLength(0);
  });

  it('toggles sound preference and persists it', () => {
    render(<App />);
    const soundBtn = screen.getByRole('button', { name: /Mute sound/i });
    fireEvent.click(soundBtn);
    expect(window.localStorage.getItem('caro_game_sound_enabled_v1')).toBe('false');
    expect(screen.getByRole('button', { name: /Unmute sound/i })).toBeInTheDocument();
  });
});
