/**
 * ChessTimer.jsx
 * Two player panels (Chess.com style):
 *   – Player dot + label
 *   – Captured pieces (sorted by value, with hover tooltips)
 *   – Material advantage indicator (+N)
 *   – Countdown clock
 * Time-control selector shown when game is not yet running.
 */

import { formatTime } from '../hooks/useChessTimer';
import { COLORS, PIECE_UNICODE } from '../utils/boardSetup';
import { calcMaterial, sortCaptures, PIECE_LABELS } from '../utils/material';

const TIME_CONTROLS = [
  { label: '3 min',  secs: 180 },
  { label: '5 min',  secs: 300 },
  { label: '10 min', secs: 600 },
];

// ─── Small captured-piece icon ────────────────────────────────────────────────
const CapturedIcon = ({ piece }) => {
  const symbol  = PIECE_UNICODE[piece.color]?.[piece.type];
  const isBlack = piece.color === COLORS.BLACK;

  return (
    <span
      className="captured-piece-icon text-sm leading-none cursor-default"
      title={PIECE_LABELS[piece.type] || piece.type}
      style={isBlack ? {
        color: '#0a0a0a',
        textShadow: [
          '-1px -1px 0 rgba(255,255,255,0.85)',
          ' 1px -1px 0 rgba(255,255,255,0.85)',
          '-1px  1px 0 rgba(255,255,255,0.85)',
          ' 1px  1px 0 rgba(255,255,255,0.85)',
        ].join(', '),
      } : {
        color: '#fafafa',
        textShadow: '0 1px 3px rgba(0,0,0,0.9), 0 -1px 0 rgba(0,0,0,0.5)',
      }}
    >
      {symbol}
    </span>
  );
};

// ─── Individual player panel ──────────────────────────────────────────────────
const PlayerPanel = ({ color, time, capturedByThis, materialAdv, isActive, isGameOver }) => {
  const isLow  = time <= 30 && time > 0;
  const isDead = time === 0;
  const sorted = sortCaptures(capturedByThis);

  return (
    <div className={`
      player-panel flex items-center gap-2 px-3 py-2 rounded-xl border
      transition-all duration-300 select-none
      ${isDead    ? 'panel-dead'     : ''}
      ${isActive && !isGameOver && !isDead ? 'panel-active' : 'panel-inactive'}
    `}>

      {/* Player indicator dot */}
      <div className={`
        w-3 h-3 rounded-full border-2 flex-shrink-0 transition-all duration-300
        ${color === COLORS.WHITE
          ? 'bg-white border-gray-300'
          : 'bg-gray-900 border-gray-500 ring-1 ring-white/25'
        }
        ${isActive && !isGameOver ? 'shadow-glow' : ''}
      `} />

      {/* Player label */}
      <span className={`
        text-xs font-bold uppercase tracking-wider flex-shrink-0 w-10
        ${isActive && !isGameOver ? 'text-white' : 'text-gray-500'}
      `}>
        {color}
      </span>

      {/* Captured pieces + material advantage */}
      <div className="flex items-center flex-1 min-w-0 overflow-hidden" style={{ gap: '1px' }}>
        {sorted.map((p, i) => (
          <CapturedIcon key={i} piece={p} />
        ))}
        {materialAdv > 0 && (
          <span className="text-xs font-bold text-emerald-400 ml-1.5 flex-shrink-0 tabular-nums">
            +{materialAdv}
          </span>
        )}
      </div>

      {/* Clock */}
      <div className={`
        font-mono font-bold tabular-nums tracking-tight flex-shrink-0
        transition-colors duration-300
        ${isDead
          ? 'text-red-400 text-xl'
          : isLow
            ? 'text-red-400 text-xl low-time-pulse'
            : isActive && !isGameOver
              ? 'text-white text-xl'
              : 'text-gray-500 text-lg'
        }
      `}>
        {formatTime(time)}
      </div>

      {/* Active tick dot */}
      <div className={`
        w-1.5 h-1.5 rounded-full flex-shrink-0 transition-all duration-300
        ${isActive && !isGameOver ? 'bg-indigo-400 clock-tick' : 'bg-transparent'}
      `} />
    </div>
  );
};

// ─── ChessTimer (two panels + selector) ──────────────────────────────────────
const ChessTimer = ({
  whiteTime, blackTime, currentPlayer,
  gameRunning, isGameOver,
  selectedTimeControl, onSelectTimeControl,
  flipped,
  capturedPieces = { white: [], black: [] },     // default guard
}) => {
  // Material totals
  const whiteMat = calcMaterial(capturedPieces.white); // White's score (Black pieces captured)
  const blackMat = calcMaterial(capturedPieces.black); // Black's score (White pieces captured)

  // Orient panels based on flip
  const topColor    = flipped ? COLORS.WHITE : COLORS.BLACK;
  const bottomColor = flipped ? COLORS.BLACK : COLORS.WHITE;
  const topTime     = flipped ? whiteTime : blackTime;
  const bottomTime  = flipped ? blackTime : whiteTime;

  // Captures: each player shows the opponent's pieces they took
  const topCaptures    = topColor    === COLORS.WHITE ? capturedPieces.white : capturedPieces.black;
  const bottomCaptures = bottomColor === COLORS.WHITE ? capturedPieces.white : capturedPieces.black;

  // Material advantage per player (only show if positive)
  const topAdv    = topColor    === COLORS.WHITE ? whiteMat - blackMat : blackMat - whiteMat;
  const bottomAdv = bottomColor === COLORS.WHITE ? whiteMat - blackMat : blackMat - whiteMat;

  return (
    <div className="flex flex-col gap-1 w-full" style={{ maxWidth: 'min(560px, 90vw)' }}>

      {/* Time-control selector (only before game starts or after game over) */}
      {(!gameRunning || isGameOver) && (
        <div className="flex items-center justify-center gap-2 mb-0.5">
          <span className="text-xs text-gray-600 font-semibold uppercase tracking-wider">Time</span>
          <div className="flex gap-1">
            {TIME_CONTROLS.map(tc => (
              <button
                key={tc.secs}
                id={`time-control-${tc.label.replace(' ', '-')}`}
                onClick={() => onSelectTimeControl(tc.secs)}
                className={`
                  px-2.5 py-0.5 rounded-lg text-xs font-bold border transition-all duration-150
                  ${selectedTimeControl === tc.secs
                    ? 'bg-indigo-600 border-indigo-500 text-white'
                    : 'bg-white/5 border-white/10 text-gray-500 hover:text-white hover:bg-white/10'
                  }
                `}
              >
                {tc.label}
              </button>
            ))}
          </div>
          <span className="text-xs text-gray-700">or untimed</span>
        </div>
      )}

      {/* Top player panel (opponent from current perspective) */}
      <PlayerPanel
        color={topColor}
        time={topTime}
        capturedByThis={topCaptures}
        materialAdv={topAdv}
        isActive={currentPlayer === topColor}
        isGameOver={isGameOver}
      />

      {/* Bottom player panel (current player from their perspective) */}
      <PlayerPanel
        color={bottomColor}
        time={bottomTime}
        capturedByThis={bottomCaptures}
        materialAdv={bottomAdv}
        isActive={currentPlayer === bottomColor}
        isGameOver={isGameOver}
      />
    </div>
  );
};

export default ChessTimer;
