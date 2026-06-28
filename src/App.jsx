/**
 * App.jsx
 * Layout matches the design reference:
 *
 *  HEADER: ♟ Chess / subtitle | speaker | ← Back | ↑ Auto | ⟳ New Game
 *  ──────────────────────────────────────────────────────────
 *  MAIN:
 *    LEFT COLUMN:
 *      [BLACK clock bar]
 *      [Board with coordinate labels]
 *      [WHITE clock bar]
 *
 *    RIGHT SIDEBAR:
 *      [CAPTURED section]
 *      [MOVE HISTORY section]
 *      [LEGEND section]
 *      [bottom: "N moves played" + nav buttons]
 */

import { getPieceUrl }   from './utils/pieceImages';
import Board             from './components/Board';
import MoveHistory       from './components/MoveHistory';
import CapturedPieces    from './components/CapturedPieces';
import PromotionModal    from './components/PromotionModal';
import GameModeSelector  from './components/GameModeSelector';
import CheckmateOverlay  from './components/CheckmateOverlay';
import ChessTimer, { ClockBar } from './components/ChessTimer';
import { useChessGame }  from './hooks/useChessGame';
import { useDragDrop }   from './hooks/useDragDrop';
import { STATUS }        from './utils/gameStatus';

// ── Icon helpers ──────────────────────────────────────────────────────────────

const SpeakerIcon = ({ muted }) => muted ? (
  <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z"/>
    <path strokeLinecap="round" strokeLinejoin="round" d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2"/>
  </svg>
) : (
  <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M15.536 8.464a5 5 0 010 7.072M12 6v12M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z"/>
  </svg>
);

const RefreshIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/>
  </svg>
);

// ── Header buttons ────────────────────────────────────────────────────────────

// Mute / unmute sounds
const MuteBtn = ({ isMuted, onToggle }) => (
  <button
    id="btn-toggle-mute"
    onClick={onToggle}
    title={isMuted ? 'Unmute' : 'Mute'}
    className={`flex items-center justify-center w-9 h-9 rounded-lg border text-sm
      transition-all duration-150 active:scale-95
      ${isMuted
        ? 'bg-white/5 border-white/8 text-gray-500 hover:text-white'
        : 'bg-white/5 border-white/8 text-gray-300 hover:text-white'
      }`}
  >
    <SpeakerIcon muted={isMuted} />
  </button>
);

// "← Back" = undo
const BackBtn = ({ disabled, onClick }) => (
  <button
    id="btn-undo"
    onClick={disabled ? undefined : onClick}
    disabled={disabled}
    title="Undo last move"
    className={`flex items-center gap-1.5 px-3 h-9 rounded-lg border text-sm font-semibold
      transition-all duration-150 active:scale-95
      ${disabled
        ? 'bg-white/3 border-white/6 text-gray-700 cursor-not-allowed'
        : 'bg-white/5 border-white/8 text-gray-300 hover:text-white hover:border-white/20'
      }`}
  >
    <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5" viewBox="0 0 20 20" fill="currentColor">
      <path fillRule="evenodd" d="M9.707 16.707a1 1 0 01-1.414 0l-6-6a1 1 0 010-1.414l6-6a1 1 0 011.414 1.414L5.414 9H17a1 1 0 110 2H5.414l4.293 4.293a1 1 0 010 1.414z" clipRule="evenodd"/>
    </svg>
    Back
  </button>
);

// "↑↑ Auto" = auto-flip toggle
const AutoBtn = ({ autoFlip, onToggle, onFlip, disabled }) => (
  <div className={`flex items-center rounded-lg border overflow-hidden
    ${disabled ? 'border-white/6 opacity-40' : 'border-white/8'}`}>
    <button
      id="btn-toggle-autoflip"
      onClick={disabled ? undefined : onToggle}
      disabled={disabled}
      title={autoFlip ? 'Auto-flip ON – click to disable' : 'Auto-flip OFF'}
      className={`flex items-center gap-1.5 px-3 h-9 text-sm font-semibold transition-all duration-150
        ${autoFlip && !disabled
          ? 'bg-indigo-600 text-white hover:bg-indigo-500'
          : 'bg-white/5 text-gray-400 hover:text-white hover:bg-white/10'
        }`}
    >
      <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M7 16V4m0 0L3 8m4-4l4 4M17 8v12m0 0l4-4m-4 4l-4-4"/>
      </svg>
      Auto
    </button>
    {!autoFlip && !disabled && (
      <button
        id="btn-manual-flip"
        onClick={onFlip}
        title="Flip board"
        className="px-2 h-9 text-gray-500 hover:text-white bg-white/3 hover:bg-white/8
          border-l border-white/8 text-xs transition-all duration-150"
      >↕</button>
    )}
  </div>
);

// "⟳ New Game" — red when playing, primary when game over
const NewGameBtn = ({ onClick, isGameOver }) => (
  <button
    id="btn-new-game"
    onClick={onClick}
    title="New game"
    className={`flex items-center gap-1.5 px-3 h-9 rounded-lg border text-sm font-semibold
      transition-all duration-150 active:scale-95
      ${isGameOver
        ? 'bg-indigo-600 hover:bg-indigo-500 border-indigo-500 text-white'
        : 'bg-red-700/70 hover:bg-red-600 border-red-600/50 text-white'
      }`}
  >
    <RefreshIcon />
    New Game
  </button>
);

// ── AI thinking badge ─────────────────────────────────────────────────────────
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

// ── Check status badge (inline below board area) ──────────────────────────────
// Shown as a small subtle pill only during CHECK (not a full banner)
const CheckBadge = ({ gameStatus, currentPlayer }) => {
  if (gameStatus !== STATUS.CHECK) return null;
  const who = currentPlayer === 'white' ? 'White' : 'Black';
  return (
    <div className="flex items-center justify-center">
      <span className="text-xs font-bold text-amber-400 bg-amber-900/30 border border-amber-500/40
        rounded-full px-3 py-0.5 animate-pulse">
        ⚠️ {who} is in Check!
      </span>
    </div>
  );
};

// ── Move nav controls ─────────────────────────────────────────────────────────
const NavBtn = ({ onClick, disabled, title, children }) => (
  <button
    onClick={disabled ? undefined : onClick}
    disabled={disabled}
    title={title}
    className={`flex items-center justify-center w-9 h-9 rounded-lg border text-sm font-bold
      transition-all duration-150 active:scale-92
      ${disabled
        ? 'bg-white/3 border-white/6 text-gray-700 cursor-not-allowed'
        : 'bg-white/6 border-white/10 text-gray-400 hover:text-white hover:border-white/25 hover:bg-white/12'
      }`}
  >
    {children}
  </button>
);

// ── Sidebar section card ──────────────────────────────────────────────────────
const SideCard = ({ children, className = '' }) => (
  <div className={`bg-[#161b22] border border-white/7 rounded-xl p-4 ${className}`}>
    {children}
  </div>
);

// ── Floating piece ghost (pointer-drag indicator) ─────────────────────────────
const FloatingPiece = ({ dragging }) => {
  if (!dragging?.piece) return null;
  const { piece, x, y, squareSize } = dragging;
  const url  = getPieceUrl(piece.color, piece.type);
  const half = squareSize / 2;
  if (!url) return null;

  return (
    <div style={{
      position: 'fixed', left: x - half, top: y - half,
      width: squareSize, height: squareSize,
      pointerEvents: 'none', zIndex: 9999,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      transform: 'scale(1.18)',
      willChange: 'left, top',
    }}>
      <img
        src={url}
        alt={`${piece.color} ${piece.type}`}
        draggable={false}
        style={{
          width: '88%', height: '88%',
          objectFit: 'contain',
          filter: 'drop-shadow(0 6px 16px rgba(0,0,0,0.65))',
          userSelect: 'none',
          pointerEvents: 'none',
        }}
      />
    </div>
  );
};

// ─── Main App ─────────────────────────────────────────────────────────────────
function App() {
  const {
    board, currentPlayer, selectedSquare, validMoves,
    gameStatus, moveHistory, capturedPieces, lastMove, aiLastMove,
    promotionPending, flipped, autoFlip, timeoutWinner,
    whiteTime, blackTime, timerRunning, selectedTimeControl, changeTimeControl,
    isMuted, toggleMute,
    isVoiceMuted, toggleVoiceMute,
    gameMode, aiColor, difficulty, isAIThinking, engineReady,
    changeGameMode, changeAiColor, setDifficulty,
    gameStarted,
    canUndo,
    isViewingHistory, highlightedMoveIndex, canGoBack, canGoForward,
    navigateToMove, returnToLive, prevMove, nextMove,
    handleSquareClick, handlePromotion, undoMove,
    restartGame, flipBoard, toggleAutoFlip,
  } = useChessGame();

  const { dragging, startDrag } = useDragDrop({ handleSquareClick, isViewingHistory });

  const isGameOver = (
    gameStatus === STATUS.CHECKMATE ||
    gameStatus === STATUS.STALEMATE ||
    gameStatus === STATUS.TIMEOUT
  );

  const showSetup = moveHistory.length === 0 && !isGameOver;

  return (
    <div className="min-h-screen bg-[#0d1117] flex flex-col" style={{ userSelect: 'none' }}>

      {/* ────────────────────── HEADER ────────────────────────────────────── */}
      <header className="flex items-center justify-between px-5 py-2.5 border-b border-white/6 bg-[#161b22]">
        {/* Left: logo */}
        <div className="flex flex-col">
          <div className="flex items-center gap-1">
            <span className="text-xl leading-none">♞</span>
            <h1 className="text-white font-bold text-base leading-tight">Chess</h1>
          </div>
          <p className="text-gray-600 text-xs leading-none pl-0.5">
            {gameMode === 'pvai'
              ? `vs AI · ${difficulty.charAt(0).toUpperCase() + difficulty.slice(1)}`
              : 'Two-Player Local'}
          </p>
        </div>

        {/* Right: action buttons matching screenshot */}
        <div className="flex items-center gap-2">
          <MuteBtn isMuted={isMuted} onToggle={toggleMute} />

          {gameMode === 'pvai' && (
            <button
              id="btn-toggle-voice"
              onClick={toggleVoiceMute}
              title={isVoiceMuted ? 'Unmute AI voice' : 'Mute AI voice'}
              className={`flex items-center gap-1 px-2.5 h-9 rounded-lg border text-xs font-semibold
                transition-all duration-150
                ${isVoiceMuted
                  ? 'bg-white/5 border-white/8 text-gray-500'
                  : 'bg-violet-900/50 border-violet-500/40 text-violet-300 hover:border-violet-400'
                }`}
            >
              {isVoiceMuted ? '🔇' : '🤖'} Voice
            </button>
          )}

          <BackBtn disabled={!canUndo} onClick={undoMove} />

          <AutoBtn
            autoFlip={autoFlip}
            onToggle={toggleAutoFlip}
            onFlip={flipBoard}
            disabled={gameMode === 'pvai'}
          />

          <NewGameBtn onClick={restartGame} isGameOver={isGameOver} />
        </div>
      </header>

      {/* ────────────────────── MAIN CONTENT ─────────────────────────────── */}
      <main className="flex-1 flex flex-col lg:flex-row items-start justify-center gap-4
        px-4 py-4 lg:px-6 lg:py-5">

        {/* ── LEFT: clock top + board + clock bottom ── */}
        <div className="flex flex-col gap-1.5 w-full lg:w-auto">

          {showSetup && (
            <div className="flex items-center gap-2 px-1">
              <span className="text-xs text-gray-500 font-semibold">Mode:</span>
              <button onClick={() => changeGameMode('pvp')}
                className={`px-3 py-1 rounded-lg text-xs font-bold border transition-all ${gameMode === 'pvp' ? 'bg-indigo-600 border-indigo-500 text-white' : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'}`}
              >Player vs Player</button>
              <button onClick={() => changeGameMode('pvai')}
                className={`px-3 py-1 rounded-lg text-xs font-bold border transition-all ${gameMode === 'pvai' ? 'bg-indigo-600 border-indigo-500 text-white' : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'}`}
              >vs AI</button>
              {gameMode === 'pvai' && (
                <>
                  {['easy','medium','hard','advanced'].map(d => (
                    <button key={d} onClick={() => setDifficulty(d)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold border capitalize transition-all ${
                        difficulty === d
                          ? d === 'advanced'
                            ? 'bg-red-600 border-red-500 text-white'
                            : 'bg-violet-600 border-violet-500 text-white'
                          : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'
                      }`}
                    >{d}</button>
                  ))}
                  <span className="text-gray-700 text-xs font-bold px-0.5">|</span>
                  <span className="text-xs text-gray-500 font-semibold">Play as:</span>
                  <button
                    onClick={() => changeAiColor('black')}
                    title="Play as White"
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-all ${
                      aiColor === 'black'
                        ? 'bg-slate-100 border-slate-200 text-slate-900'
                        : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'
                    }`}
                  >♙ White</button>
                  <button
                    onClick={() => changeAiColor('white')}
                    title="Play as Black"
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-all ${
                      aiColor === 'white'
                        ? 'bg-gray-800 border-gray-500 text-white'
                        : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'
                    }`}
                  >♟ Black</button>
                </>
              )}
            </div>
          )}

          {/* Status badge zone — fixed height so toggling badges never shifts
              the board (prevents the "shake" on every AI turn handoff). */}
          <div className="flex items-center justify-center h-8 mb-1">
            {gameMode === 'pvai' && !gameStarted ? (
              /* AI preparing badge — shown during the 1-s startup delay */
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-indigo-900/30 border border-indigo-500/30">
                <div className="w-2 h-2 rounded-full bg-indigo-400 animate-pulse" />
                <span className="text-xs font-semibold text-indigo-300">AI is preparing…</span>
              </div>
            ) : isAIThinking && !isGameOver ? (
              <AIThinkingBadge difficulty={difficulty} />
            ) : (
              <CheckBadge gameStatus={gameStatus} currentPlayer={currentPlayer} />
            )}
          </div>

          {/* Top clock bar — opponent's clock (black when unflipped) */}
          <ClockBar
            color={flipped ? 'white' : 'black'}
            time={flipped ? whiteTime : blackTime}
            isActive={currentPlayer === (flipped ? 'white' : 'black')}
            timerRunning={timerRunning}
            isGameOver={isGameOver}
          />

          {/* Time control selector (before game starts) */}
          {!timerRunning && !isGameOver && (
            <div className="flex items-center justify-center gap-2">
              <span className="text-xs text-gray-600 font-semibold uppercase tracking-wider">Time</span>
              {[{l:'3 min',s:180},{l:'5 min',s:300},{l:'10 min',s:600}].map(tc => (
                <button
                  key={tc.s}
                  onClick={() => changeTimeControl(tc.s)}
                  className={`px-2.5 py-0.5 rounded-lg text-xs font-bold border transition-all
                    ${selectedTimeControl === tc.s
                      ? 'bg-indigo-600 border-indigo-500 text-white'
                      : 'bg-white/5 border-white/10 text-gray-500 hover:text-white'}`}
                >{tc.l}</button>
              ))}
              <span className="text-xs text-gray-700">or untimed</span>
            </div>
          )}

          {/* Board */}
          <Board
            board={board}
            selectedSquare={selectedSquare}
            validMoves={validMoves}
            lastMove={lastMove}
            aiLastMove={aiLastMove}
            gameStatus={gameStatus}
            currentPlayer={currentPlayer}
            flipped={flipped}
            onSquareClick={handleSquareClick}
            dragging={dragging}
            onPointerDown={startDrag}
          />

          {/* Bottom clock bar — current viewer's clock (white when unflipped) */}
          <ClockBar
            color={flipped ? 'black' : 'white'}
            time={flipped ? blackTime : whiteTime}
            isActive={currentPlayer === (flipped ? 'black' : 'white')}
            timerRunning={timerRunning}
            isGameOver={isGameOver}
          />
        </div>

        {/* ── RIGHT: sidebar ── */}
        <aside className="flex flex-col gap-3 w-full lg:w-[270px] flex-shrink-0">

          {/* CAPTURED */}
          <SideCard>
            <CapturedPieces capturedPieces={capturedPieces} />
          </SideCard>

          {/* MOVE HISTORY */}
          <SideCard className="flex-1" style={{ maxHeight: '320px' }}>
            <div className="h-full" style={{ maxHeight: '288px' }}>
              <MoveHistory
                moveHistory={moveHistory}
                highlightedMoveIndex={highlightedMoveIndex}
                onMoveClick={navigateToMove}
                isViewingHistory={isViewingHistory}
              />
            </div>
          </SideCard>

          {/* LEGEND */}
          <SideCard>
            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-2.5">
              Legend
            </h3>
            <div className="space-y-1.5">
              {[
                ['bg-yellow-300',               'Selected piece'],
                ['bg-[#b8c26a]',                'Last move'],
                ['bg-black/30 rounded-full',    'Valid move'],
                ['bg-red-500',                  'King in check'],
                ['bg-amber-500/60',             'AI last move'],
                ['border-2 border-cyan-400/70', 'Drop target'],
              ].map(([cls, label]) => (
                <div key={label} className="flex items-center gap-2">
                  <div className={`w-4 h-4 flex-shrink-0 rounded-sm ${cls}`} />
                  <span className="text-xs text-gray-500">{label}</span>
                </div>
              ))}
            </div>
          </SideCard>

          {/* Move count + navigation buttons */}
          <SideCard>
            <div className="flex items-center justify-between">
              <span className="text-xs text-gray-500">
                {moveHistory.length} {moveHistory.length === 1 ? 'move' : 'moves'} played
              </span>
              {isViewingHistory && (
                <span className="text-xs text-amber-500 font-semibold animate-pulse">
                  📼 Reviewing
                </span>
              )}
            </div>

            <div className="flex items-center justify-center gap-1.5 mt-2.5">
              {/* |< Start */}
              <NavBtn
                title="Go to start"
                disabled={!canGoBack}
                onClick={() => navigateToMove(0)}
              >|◀</NavBtn>

              {/* ← Prev */}
              <NavBtn
                id="btn-prev-move"
                title="Previous move"
                disabled={!canGoBack}
                onClick={prevMove}
              >◀</NavBtn>

              {/* → Next */}
              <NavBtn
                id="btn-next-move"
                title="Next move"
                disabled={!canGoForward}
                onClick={nextMove}
              >▶</NavBtn>

              {/* End >| */}
              <NavBtn
                id="btn-return-live"
                title="Return to live"
                disabled={!canGoForward}
                onClick={returnToLive}
              >▶|</NavBtn>
            </div>
          </SideCard>

        </aside>
      </main>

      {/* Promotion modal */}
      {promotionPending && (
        <PromotionModal color={promotionPending.color} onChoose={handlePromotion} />
      )}

      {/* Game-over overlay */}
      <CheckmateOverlay
        gameStatus={gameStatus}
        currentPlayer={currentPlayer}
        timeoutWinner={timeoutWinner}
        onNewGame={restartGame}
      />

      {/* Floating drag piece */}
      <FloatingPiece dragging={dragging} />
    </div>
  );
}

export default App;
