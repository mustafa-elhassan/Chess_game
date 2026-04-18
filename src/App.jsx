/**
 * App.jsx — Root layout
 */

import Board             from './components/Board';
import GameStatus        from './components/GameStatus';
import MoveHistory       from './components/MoveHistory';
import CapturedPieces    from './components/CapturedPieces';
import PromotionModal    from './components/PromotionModal';
import ChessTimer        from './components/ChessTimer';
import CheckmateOverlay  from './components/CheckmateOverlay';
import GameModeSelector  from './components/GameModeSelector';
import { useChessGame }  from './hooks/useChessGame';
import { STATUS }        from './utils/gameStatus';

// ── Shared button components ──────────────────────────────────────────────────
const IconBtn = ({ onClick, title, children, variant = 'default', id, disabled = false }) => {
  const variants = {
    default:  'bg-white/5 hover:bg-white/12 border-white/10 hover:border-white/25 text-gray-300 hover:text-white',
    primary:  'bg-indigo-600/80 hover:bg-indigo-500 border-indigo-500/50 text-white',
    danger:   'bg-red-700/60 hover:bg-red-600 border-red-600/40 text-white',
    disabled: 'bg-white/3 border-white/5 text-gray-700 cursor-not-allowed',
  };
  const v = disabled ? 'disabled' : variant;
  return (
    <button
      id={id}
      onClick={disabled ? undefined : onClick}
      title={title}
      disabled={disabled}
      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium
        border transition-all duration-150 active:scale-95 ${variants[v]}`}
    >
      {children}
    </button>
  );
};

const MuteBtn = ({ isMuted, onToggle }) => (
  <button
    id="btn-toggle-mute"
    onClick={onToggle}
    title={isMuted ? 'Unmute sounds' : 'Mute sounds'}
    className={`flex items-center justify-center w-8 h-8 rounded-lg border transition-all
      duration-150 active:scale-95
      ${isMuted
        ? 'bg-white/5 border-white/10 text-gray-500 hover:text-gray-300 hover:border-white/20'
        : 'bg-white/5 border-white/10 text-gray-300 hover:text-white hover:border-white/25'
      }`}
  >
    {isMuted ? (
      <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z"/>
        <path strokeLinecap="round" strokeLinejoin="round" d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2"/>
      </svg>
    ) : (
      <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M15.536 8.464a5 5 0 010 7.072M12 6v12M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z"/>
      </svg>
    )}
  </button>
);

const AutoFlipBtn = ({ autoFlip, onToggle, onManualFlip, disabled }) => (
  <div className={`flex items-center rounded-lg border overflow-hidden ${disabled ? 'border-white/5 opacity-50' : 'border-white/10'}`}>
    <button
      id="btn-toggle-autoflip"
      onClick={disabled ? undefined : onToggle}
      disabled={disabled}
      title={disabled ? 'Auto-flip disabled in AI mode' : autoFlip ? 'Auto-flip ON' : 'Auto-flip OFF'}
      className={`flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium transition-all duration-150
        ${autoFlip && !disabled
          ? 'bg-indigo-600/50 text-indigo-200 hover:bg-indigo-600/70'
          : 'bg-white/5 text-gray-400 hover:text-white hover:bg-white/10'
        }`}
    >
      <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M7 16V4m0 0L3 8m4-4l4 4M17 8v12m0 0l4-4m-4 4l-4-4"/>
      </svg>
      <span className="hidden sm:inline">{autoFlip ? 'Auto' : 'Flip'}</span>
    </button>
    {!autoFlip && !disabled && (
      <button
        id="btn-manual-flip"
        onClick={onManualFlip}
        title="Flip board"
        className="px-2 py-1.5 text-gray-500 hover:text-white bg-white/3 hover:bg-white/8 transition-all duration-150 border-l border-white/10 text-xs"
      >↕</button>
    )}
  </div>
);

// ── AI thinking indicator ─────────────────────────────────────────────────────
const AIThinkingBadge = ({ difficulty }) => (
  <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-violet-900/40 border border-violet-500/30">
    <div className="thinking-spinner" />
    <span className="text-xs font-semibold text-violet-300">
      🤖 AI is thinking
      <span className="thinking-dots"><span>.</span><span>.</span><span>.</span></span>
    </span>
    <span className="text-xs text-violet-500 capitalize">{difficulty}</span>
  </div>
);

// ─── App ──────────────────────────────────────────────────────────────────────
function App() {
  const {
    board, currentPlayer, selectedSquare, validMoves,
    gameStatus, moveHistory, capturedPieces, lastMove,
    promotionPending, flipped, autoFlip, timeoutWinner,
    whiteTime, blackTime, timerRunning, selectedTimeControl, changeTimeControl,
    isMuted, toggleMute,
    gameMode, aiColor, difficulty, isAIThinking, engineReady,
    changeGameMode, changeAiColor, setDifficulty,
    canUndo,
    handleSquareClick, handlePromotion, undoMove,
    restartGame, flipBoard, toggleAutoFlip,
  } = useChessGame();

  const isGameOver = (
    gameStatus === STATUS.CHECKMATE ||
    gameStatus === STATUS.STALEMATE ||
    gameStatus === STATUS.TIMEOUT
  );

  // Show game setup panel while no moves have been played yet (or after game over)
  const showSetup = moveHistory.length === 0 && !isGameOver;

  return (
    <div className="min-h-screen bg-[#0d1117] flex flex-col">

      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <header className="flex items-center justify-between px-6 py-3 border-b border-white/5 bg-[#161b22]">
        <div className="flex items-center gap-3">
          <span className="text-2xl">♟</span>
          <div>
            <h1 className="text-white font-bold text-lg leading-none">Chess</h1>
            <p className="text-gray-500 text-xs">
              {gameMode === 'pvai'
                ? `vs AI · ${difficulty.charAt(0).toUpperCase() + difficulty.slice(1)}`
                : 'Two-Player Local'
              }
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <MuteBtn isMuted={isMuted} onToggle={toggleMute} />

          {/* Undo / Back */}
          <IconBtn id="btn-undo" onClick={undoMove} title="Undo last move" disabled={!canUndo}>
            <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6"/>
            </svg>
            <span className="hidden sm:inline">Back</span>
          </IconBtn>

          {/* Flip / Auto-flip (disabled in AI mode) */}
          <AutoFlipBtn
            autoFlip={autoFlip}
            onToggle={toggleAutoFlip}
            onManualFlip={flipBoard}
            disabled={gameMode === 'pvai'}
          />

          {/* New Game */}
          <IconBtn
            id="btn-new-game"
            onClick={restartGame}
            title="New game"
            variant={isGameOver ? 'primary' : 'danger'}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/>
            </svg>
            <span className="hidden sm:inline">New Game</span>
          </IconBtn>
        </div>
      </header>

      {/* ── Main layout ────────────────────────────────────────────────────── */}
      <main className="flex-1 flex flex-col lg:flex-row items-start justify-center gap-4 p-4 lg:p-6">

        {/* Board column */}
        <div className="flex flex-col items-center gap-2 w-full lg:w-auto">

          {/* Game status banner */}
          <GameStatus
            currentPlayer={currentPlayer}
            gameStatus={gameStatus}
            timeoutWinner={timeoutWinner}
          />

          {/* Game setup: mode + difficulty (only before first move) */}
          {showSetup && (
            <GameModeSelector
              gameMode={gameMode}
              difficulty={difficulty}
              aiColor={aiColor}
              onModeChange={changeGameMode}
              onDifficultyChange={setDifficulty}
              onAiColorChange={changeAiColor}
              engineReady={engineReady}
            />
          )}

          {/* AI thinking indicator */}
          {isAIThinking && !isGameOver && (
            <AIThinkingBadge difficulty={difficulty} />
          )}

          {/* Clocks + captured pieces */}
          <ChessTimer
            whiteTime={whiteTime}
            blackTime={blackTime}
            currentPlayer={currentPlayer}
            gameRunning={timerRunning}
            isGameOver={isGameOver}
            selectedTimeControl={selectedTimeControl}
            onSelectTimeControl={changeTimeControl}
            flipped={flipped}
            capturedPieces={capturedPieces}
          />

          {/* Board */}
          <Board
            board={board}
            selectedSquare={selectedSquare}
            validMoves={validMoves}
            lastMove={lastMove}
            gameStatus={gameStatus}
            currentPlayer={currentPlayer}
            flipped={flipped}
            onSquareClick={handleSquareClick}
          />

          {/* Move counter */}
          <div className="flex items-center gap-2 text-xs text-gray-500">
            <span className="bg-white/5 border border-white/10 rounded-full px-3 py-1">
              {Math.ceil(moveHistory.length / 2)} {moveHistory.length === 1 ? 'move' : 'moves'} played
            </span>
            {isGameOver && (
              <span className="bg-indigo-600/30 border border-indigo-500/40 text-indigo-300 rounded-full px-3 py-1 font-semibold">
                Game Over
              </span>
            )}
          </div>
        </div>

        {/* Sidebar */}
        <aside className="flex flex-col gap-3 w-full lg:w-64 lg:min-h-[560px]">
          <div className="bg-[#161b22] border border-white/5 rounded-xl p-4">
            <CapturedPieces capturedPieces={capturedPieces} />
          </div>
          <div className="bg-[#161b22] border border-white/5 rounded-xl p-4 flex-1 flex flex-col"
               style={{ maxHeight: '460px' }}>
            <MoveHistory moveHistory={moveHistory} />
          </div>
          <div className="bg-[#161b22] border border-white/5 rounded-xl p-4 hidden lg:block">
            <h3 className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-2">Legend</h3>
            <div className="space-y-1.5 text-xs text-gray-500">
              {[
                ['bg-yellow-300 rounded-sm',   'Selected piece'],
                ['bg-green-200/60 rounded-sm',  'Last move'],
                ['bg-black/25 rounded-full',    'Valid move'],
                ['bg-red-500 rounded-sm',       'King in check'],
                ['bg-violet-500/60 rounded-sm', 'AI thinking'],
              ].map(([cls, label]) => (
                <div key={label} className="flex items-center gap-2">
                  <div className={`w-4 h-4 flex-shrink-0 ${cls}`} />
                  <span>{label}</span>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </main>

      {/* Promotion modal */}
      {promotionPending && (
        <PromotionModal color={promotionPending.color} onChoose={handlePromotion} />
      )}

      {/* Checkmate / game-over overlay */}
      <CheckmateOverlay
        gameStatus={gameStatus}
        currentPlayer={currentPlayer}
        timeoutWinner={timeoutWinner}
        onNewGame={restartGame}
      />
    </div>
  );
}

export default App;
