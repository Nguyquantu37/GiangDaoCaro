import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AIDifficulty,
  FirstTurnOption,
  GameConfig,
  GameMode,
  GameState,
  Player,
} from '../types/game';
import { AI_DIFFICULTY_CONFIGS } from '../game/aiDifficulty';
import { getAIMove } from '../game/aiEngine';
import type { AIWorkerRequest, AIWorkerResponse } from '../game/aiWorker';
import {
  canUndoMove,
  createInitialGameState,
  makeMove,
  restartGame,
  undoMove,
} from '../game/gameLogic';
import { soundManager } from '../utils/sound';
import { loadSoundPreference, saveSoundPreference } from '../utils/storage';
import { useStatistics } from './useStatistics';

const DEFAULT_CONFIG: GameConfig = {
  mode: 'ai',
  difficulty: 'medium',
  humanPlayer: 'X',
  firstTurn: 'player',
};

export function useGame() {
  const [config, setConfig] = useState<GameConfig>(DEFAULT_CONFIG);
  const [gameState, setGameState] = useState<GameState>(() =>
    createInitialGameState(DEFAULT_CONFIG, 'menu')
  );
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    const initial = loadSoundPreference();
    soundManager.setEnabled(initial);
    return initial;
  });

  const { statistics, recordResult, resetStatistics } = useStatistics();

  const workerRef = useRef<Worker | null>(null);
  const fallbackTimerRef = useRef<number | null>(null);
  const requestIdRef = useRef<number>(0);
  const activeGameIdRef = useRef<number>(0);
  const recordedGameIdRef = useRef<number>(-1);
  const gameStateRef = useRef<GameState>(gameState);

  useEffect(() => {
    gameStateRef.current = gameState;
  }, [gameState]);

  const cancelPendingAI = useCallback(() => {
    requestIdRef.current += 1;
    if (fallbackTimerRef.current !== null) {
      window.clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
    if (workerRef.current) {
      workerRef.current.terminate();
      workerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      cancelPendingAI();
    };
  }, [cancelPendingAI]);

  const finalizeIfEnded = useCallback(
    (next: GameState, gameId: number) => {
      if (next.phase === 'finished' && recordedGameIdRef.current !== gameId) {
        recordedGameIdRef.current = gameId;
        recordResult(next.mode, next.winner, next.humanPlayer);
        if (next.winner) {
          soundManager.playWin();
        } else {
          soundManager.playDraw();
        }
      }
    },
    [recordResult]
  );

  // Trigger AI calculation whenever it is AI's turn in playing phase
  useEffect(() => {
    if (
      gameState.phase !== 'playing' ||
      gameState.mode !== 'ai' ||
      gameState.currentPlayer !== gameState.aiPlayer ||
      !gameState.isAIThinking
    ) {
      return;
    }

    const reqId = ++requestIdRef.current;
    const gameId = activeGameIdRef.current;
    const boardSnapshot = gameState.board.map((row) => [...row]);
    const aiPlayer = gameState.aiPlayer;
    const difficulty = gameState.difficulty;
    const minDelayMs = AI_DIFFICULTY_CONFIGS[difficulty].thinkingDelayMs;

    const applyAIMove = (move: { row: number; col: number } | null) => {
      if (requestIdRef.current !== reqId || activeGameIdRef.current !== gameId) {
        return;
      }

      if (!move) {
        return;
      }

      setGameState((prev) => {
        if (
          prev.phase !== 'playing' ||
          prev.mode !== 'ai' ||
          prev.currentPlayer !== aiPlayer
        ) {
          return prev;
        }
        const next = makeMove(prev, move.row, move.col, aiPlayer);
        if (next !== prev) {
          gameStateRef.current = next;
          soundManager.playMove(aiPlayer);
          finalizeIfEnded(next, gameId);
        }
        return next;
      });
    };

    // Prefer Web Worker so Hard AI search never blocks UI frames
    if (typeof Worker !== 'undefined') {
      try {
        const worker = new Worker(
          new URL('../game/aiWorker.ts', import.meta.url),
          { type: 'module' }
        );
        workerRef.current = worker;

        worker.onmessage = (event: MessageEvent<AIWorkerResponse>) => {
          if (event.data.requestId !== reqId) return;
          if (workerRef.current === worker) {
            worker.terminate();
            workerRef.current = null;
          }
          applyAIMove(event.data.move);
        };

        worker.onerror = () => {
          if (workerRef.current === worker) {
            worker.terminate();
            workerRef.current = null;
          }
          fallbackTimerRef.current = window.setTimeout(() => {
            fallbackTimerRef.current = null;
            const move = getAIMove(boardSnapshot, aiPlayer, difficulty);
            applyAIMove(move);
          }, minDelayMs);
        };

        const payload: AIWorkerRequest = {
          requestId: reqId,
          board: boardSnapshot,
          aiPlayer,
          difficulty,
          minDelayMs,
        };
        worker.postMessage(payload);
        return () => {
          if (workerRef.current === worker) {
            worker.terminate();
            workerRef.current = null;
          }
        };
      } catch {
        // Fall through to setTimeout fallback
      }
    }

    fallbackTimerRef.current = window.setTimeout(() => {
      fallbackTimerRef.current = null;
      const move = getAIMove(boardSnapshot, aiPlayer, difficulty);
      applyAIMove(move);
    }, minDelayMs);

    return () => {
      if (fallbackTimerRef.current !== null) {
        window.clearTimeout(fallbackTimerRef.current);
        fallbackTimerRef.current = null;
      }
    };
  }, [
    gameState.phase,
    gameState.mode,
    gameState.currentPlayer,
    gameState.aiPlayer,
    gameState.isAIThinking,
    gameState.difficulty,
    gameState.board,
    finalizeIfEnded,
  ]);

  const startGame = useCallback(
    (overrideConfig?: Partial<GameConfig>) => {
      cancelPendingAI();
      const nextConfig: GameConfig = { ...config, ...overrideConfig };
      setConfig(nextConfig);
      activeGameIdRef.current += 1;
      recordedGameIdRef.current = -1;
      const next = createInitialGameState(nextConfig, 'playing');
      gameStateRef.current = next;
      setGameState(next);
    },
    [config, cancelPendingAI]
  );

  const handleCellClick = useCallback(
    (row: number, col: number) => {
      const current = gameStateRef.current;
      if (current.phase !== 'playing' || current.isAIThinking) {
        return;
      }
      if (current.mode === 'ai' && current.currentPlayer !== current.humanPlayer) {
        return;
      }

      const gameId = activeGameIdRef.current;
      const actor = current.currentPlayer;
      const next = makeMove(current, row, col, actor);
      if (next === current) {
        return;
      }

      gameStateRef.current = next;
      soundManager.playMove(actor);
      setGameState(next);
      finalizeIfEnded(next, gameId);
    },
    [finalizeIfEnded]
  );

  const handleNewGame = useCallback(() => {
    cancelPendingAI();
    activeGameIdRef.current += 1;
    recordedGameIdRef.current = -1;
    const next = restartGame(gameStateRef.current);
    gameStateRef.current = next;
    setGameState(next);
  }, [cancelPendingAI]);

  const handleRestart = useCallback(() => {
    cancelPendingAI();
    activeGameIdRef.current += 1;
    recordedGameIdRef.current = -1;
    const next = restartGame(gameStateRef.current);
    gameStateRef.current = next;
    setGameState(next);
  }, [cancelPendingAI]);

  const handleUndo = useCallback(() => {
    const current = gameStateRef.current;
    if (current.phase === 'finished' || !canUndoMove(current)) {
      return;
    }

    cancelPendingAI();
    const next = undoMove(current);
    if (next !== current) {
      gameStateRef.current = next;
      soundManager.playUndo();
      setGameState(next);
    }
  }, [cancelPendingAI]);

  const handleGoHome = useCallback(() => {
    cancelPendingAI();
    activeGameIdRef.current += 1;
    recordedGameIdRef.current = -1;
    const next = createInitialGameState(config, 'menu');
    gameStateRef.current = next;
    setGameState(next);
  }, [cancelPendingAI, config]);

  const handleToggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      soundManager.setEnabled(next);
      saveSoundPreference(next);
      return next;
    });
  }, []);

  const setMode = useCallback((mode: GameMode) => {
    setConfig((prev) => ({ ...prev, mode }));
  }, []);

  const setDifficulty = useCallback((difficulty: AIDifficulty) => {
    setConfig((prev) => ({ ...prev, difficulty }));
  }, []);

  const setHumanPlayer = useCallback((humanPlayer: Player) => {
    setConfig((prev) => ({ ...prev, humanPlayer }));
  }, []);

  const setFirstTurn = useCallback((firstTurn: FirstTurnOption) => {
    setConfig((prev) => ({ ...prev, firstTurn }));
  }, []);

  const canUndo =
    gameState.phase === 'playing' && canUndoMove(gameState);

  return {
    config,
    gameState,
    statistics,
    soundEnabled,
    canUndo,
    setMode,
    setDifficulty,
    setHumanPlayer,
    setFirstTurn,
    startGame,
    handleCellClick,
    handleNewGame,
    handleRestart,
    handleUndo,
    handleGoHome,
    handleToggleSound,
    resetStatistics,
  };
}
