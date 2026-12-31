# CARO GAME — Gomoku 15×15

A minimalist, responsive **Gomoku / Cờ Ca Rô (15×15)** web game built with **React, TypeScript, and Vite**. No backend required.

## Features

- **Two Players Mode:** Local turn-based X vs O on the same device with separate X/O win statistics.
- **Play with AI Mode:**
  - Choose your piece (`X` or `O`) and first move (`Player First` or `AI First`).
  - Three distinct AI levels:
    - **Easy:** Shallow heuristic evaluation with beginner-friendly weighted selection (still takes immediate wins and blocks immediate 4-in-a-row threats).
    - **Medium:** Pattern recognition (2/3/4 chains and gapped threats) with **Alpha-Beta Pruning** (depth 2).
    - **Hard:** **VCF (Victory by Continuous Fours)** solver + **Iterative Deepening Alpha-Beta** with **Zobrist Hashing & Transposition Table**, killer moves, candidate move pruning, and time budgeting. Runs inside a **Web Worker** so the UI stays responsive.
- **Rules & Engine:** 15×15 grid, 4-direction win check from the last placed move, ≥ 5 consecutive stones wins (including overline and blocked ends), full-board draw detection, last-move & winning-line highlights.
- **Gameplay Controls:** `New Game`, `Restart` (with confirmation dialog), `Undo` (handles both PvP and PvAI edge cases), `Sound On/Off` (synthesized Web Audio).
- **Persistent Statistics:** Saved in browser `localStorage` (`Total Games`, `Player Wins`, `AI Wins`, `Draws`, plus PvP `X`/`O` stats).
- **Responsive Design:** Two-column layout on desktop and single-column full-width board on mobile.

## Quick Start (Windows)

Double-click **`start-game.bat`** to automatically install dependencies (if needed), build the project, start the local preview server, and open `http://127.0.0.1:4173/` in your browser.

## Manual Commands

```bash
npm install
npm run dev      # Development server
npm test         # Run unit & integration tests (Vitest)
npm run build    # Type-check & production build (dist/)
npm run preview  # Preview production build
```

> **Windows PowerShell tip:** If script execution policy blocks `npm`, use `npm.cmd` instead.

## Project Structure

```text
src/
  components/   # GameBoard, GameCell, GameHeader, GameControls, GameStatus, PlayerPanel, GameSettings, StatsPanel, ConfirmDialog, PieceIcon
  game/         # winDetection, gameLogic, aiEvaluation, aiDifficulty, aiEngine, aiWorker
  hooks/        # useGame, useStatistics
  styles/       # global.css, game.css
  types/        # game.ts
  utils/        # storage.ts, sound.ts
  __tests__/    # App integration tests
```
