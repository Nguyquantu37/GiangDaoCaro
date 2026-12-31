import React, { useState } from 'react';
import { ConfirmDialog } from './components/ConfirmDialog';
import { GameBoard } from './components/GameBoard';
import { GameControls } from './components/GameControls';
import { GameHeader } from './components/GameHeader';
import { GameSettings } from './components/GameSettings';
import { GameStatus } from './components/GameStatus';
import { PlayerPanel } from './components/PlayerPanel';
import { StatsPanel } from './components/StatsPanel';
import { useGame } from './hooks/useGame';

export const App: React.FC = () => {
  const {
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
  } = useGame();

  const [restartDialogOpen, setRestartDialogOpen] = useState(false);
  const [resetStatsDialogOpen, setResetStatsDialogOpen] = useState(false);

  const isOnMenu = gameState.phase === 'menu';
  const canInteractBoard =
    gameState.phase === 'playing' &&
    !gameState.isAIThinking &&
    (gameState.mode === 'pvp' || gameState.currentPlayer === gameState.humanPlayer);

  const previewPlayer = canInteractBoard ? gameState.currentPlayer : null;

  const requestRestart = () => {
    if (gameState.phase === 'playing' && gameState.moveHistory.length > 0) {
      setRestartDialogOpen(true);
    } else {
      handleRestart();
    }
  };

  const confirmRestart = () => {
    setRestartDialogOpen(false);
    handleRestart();
  };

  const confirmResetStats = () => {
    setResetStatsDialogOpen(false);
    resetStatistics();
  };

  return (
    <div className="app-shell">
      <GameHeader
        soundEnabled={soundEnabled}
        isOnMenu={isOnMenu}
        onGoHome={handleGoHome}
        onToggleSound={handleToggleSound}
      />

      <main className="app-main">
        {isOnMenu ? (
          <div className="menu-layout">
            <div className="menu-hero">
              <div className="menu-pill">Waiting for player</div>
              <h1 className="menu-title">Five in a Row</h1>
              <p className="menu-subtitle">
                Classic 15×15 Gomoku. Play locally with a friend or test your
                tactics against three distinct AI levels.
              </p>
            </div>

            <GameSettings
              config={config}
              onModeChange={setMode}
              onDifficultyChange={setDifficulty}
              onHumanPlayerChange={setHumanPlayer}
              onFirstTurnChange={setFirstTurn}
              onStartGame={() => startGame()}
            />

            <StatsPanel
              statistics={statistics}
              activeMode={config.mode}
              onRequestReset={() => setResetStatsDialogOpen(true)}
            />
          </div>
        ) : (
          <div className="game-layout">
            <div className="game-mobile-status">
              <GameStatus
                status={gameState.status}
                moveCount={gameState.moveHistory.length}
                winner={gameState.winner}
              />
            </div>

            <div className="board-column">
              <GameBoard
                board={gameState.board}
                lastMove={gameState.lastMove}
                winningLine={gameState.winningLine}
                previewPlayer={previewPlayer}
                interactive={canInteractBoard}
                onCellClick={handleCellClick}
              />
            </div>

            <aside className="side-column" aria-label="Match information and controls">
              <div className="game-desktop-status">
                <GameStatus
                  status={gameState.status}
                  moveCount={gameState.moveHistory.length}
                  winner={gameState.winner}
                />
              </div>

              <GameControls
                canUndo={canUndo}
                soundEnabled={soundEnabled}
                onNewGame={handleNewGame}
                onRestart={requestRestart}
                onUndo={handleUndo}
                onToggleSound={handleToggleSound}
              />

              <PlayerPanel gameState={gameState} statistics={statistics} />

              <StatsPanel
                statistics={statistics}
                activeMode={gameState.mode}
                onRequestReset={() => setResetStatsDialogOpen(true)}
              />
            </aside>
          </div>
        )}
      </main>

      <ConfirmDialog
        open={restartDialogOpen}
        title="Restart current game?"
        message="All moves in the current match will be cleared. Your saved statistics will remain intact."
        confirmLabel="Restart"
        onConfirm={confirmRestart}
        onCancel={() => setRestartDialogOpen(false)}
      />

      <ConfirmDialog
        open={resetStatsDialogOpen}
        title="Reset all statistics?"
        message="This will permanently clear your saved win, loss, and draw history from this browser."
        confirmLabel="Reset Stats"
        onConfirm={confirmResetStats}
        onCancel={() => setResetStatsDialogOpen(false)}
      />
    </div>
  );
};

export default App;
