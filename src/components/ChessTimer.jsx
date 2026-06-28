/**
 * ChessTimer.jsx  ─  Player clock bars above and below the board.
 * Matches the Chess.com-style layout in the design reference exactly:
 *   [○ color] [PLAYER'S TURN] [king icon]      [MM:SS] [●]
 */

import { formatTime } from '../hooks/useChessTimer';
import { COLORS } from '../utils/boardSetup';

// ── Single player clock bar ───────────────────────────────────────────────────
const ClockBar = ({ color, time, isActive, timerRunning, isGameOver }) => {
  const isWhite  = color === COLORS.WHITE;
  const isLow    = time <= 30 && time > 0;
  const isDead   = time === 0 && timerRunning;

  return (
    <div className={`
      flex items-center justify-between px-4 py-3 rounded-xl
      transition-all duration-300 select-none border
      ${isActive && !isGameOver
        ? 'bg-[#1e2a6e] border-[#3730a3]/60'
        : 'bg-[#161b22] border-white/5'
      }
    `}>
      {/* Left side */}
      <div className="flex items-center gap-3">
        {/* Color dot */}
        <div className={`
          w-5 h-5 rounded-full flex-shrink-0 border-2
          ${isWhite
            ? 'bg-white border-gray-200'
            : 'bg-[#111] border-gray-600 ring-1 ring-white/20'
          }
        `} />
        {/* Label */}
        <span className={`
          text-sm font-bold uppercase tracking-widest
          ${isActive && !isGameOver ? 'text-white' : 'text-gray-500'}
        `}>
          {isWhite ? "WHITE'S TURN" : "BLACK'S TURN"}
        </span>
        {/* King icon */}
        <span className={`text-base leading-none ${isActive && !isGameOver ? 'text-gray-300' : 'text-gray-600'}`}>
          {isWhite ? '♔' : '♚'}
        </span>
      </div>

      {/* Right side: clock + active dot */}
      <div className="flex items-center gap-2.5">
        <span className={`
          font-mono font-bold tabular-nums text-2xl tracking-tight
          ${isDead     ? 'text-red-400'
          : isLow      ? 'text-red-400 low-time-pulse'
          : isActive && !isGameOver ? 'text-white'
          : 'text-gray-500'
          }
        `}>
          {formatTime(time)}
        </span>
        <div className={`
          w-2 h-2 rounded-full flex-shrink-0
          ${isActive && timerRunning && !isGameOver
            ? 'bg-green-400 status-dot-pulse'
            : 'bg-transparent'
          }
        `} />
      </div>
    </div>
  );
};

const TIME_CONTROLS = [
  { label: '3 min',  secs: 180 },
  { label: '5 min',  secs: 300 },
  { label: '10 min', secs: 600 },
];

// ── Full ChessTimer (unused directly, but exported for compatibility) ──────────
const ChessTimer = ({
  whiteTime, blackTime, currentPlayer,
  gameRunning, isGameOver,
  selectedTimeControl, onSelectTimeControl,
  flipped,
}) => {
  const topColor    = flipped ? COLORS.WHITE : COLORS.BLACK;
  const bottomColor = flipped ? COLORS.BLACK : COLORS.WHITE;
  const topTime     = flipped ? whiteTime    : blackTime;
  const bottomTime  = flipped ? blackTime    : whiteTime;

  return (
    <div className="flex flex-col gap-1">
      {!gameRunning && !isGameOver && (
        <div className="flex items-center justify-center gap-2 mb-1">
          <span className="text-xs text-gray-600 font-semibold uppercase tracking-wider">Time</span>
          <div className="flex gap-1">
            {TIME_CONTROLS.map(tc => (
              <button key={tc.secs}
                onClick={() => onSelectTimeControl(tc.secs)}
                className={`px-2.5 py-0.5 rounded-lg text-xs font-bold border transition-all
                  ${selectedTimeControl === tc.secs
                    ? 'bg-indigo-600 border-indigo-500 text-white'
                    : 'bg-white/5 border-white/10 text-gray-500 hover:text-white'}`}
              >{tc.label}</button>
            ))}
          </div>
        </div>
      )}
      <ClockBar color={topColor} time={topTime} isActive={currentPlayer === topColor} timerRunning={gameRunning} isGameOver={isGameOver} />
      <ClockBar color={bottomColor} time={bottomTime} isActive={currentPlayer === bottomColor} timerRunning={gameRunning} isGameOver={isGameOver} />
    </div>
  );
};

export { ClockBar };
export default ChessTimer;
