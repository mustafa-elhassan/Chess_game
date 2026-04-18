/**
 * CheckmateOverlay.jsx
 * Dramatic full-screen overlay on game end: checkmate, stalemate, timeout.
 */

import { STATUS } from '../utils/gameStatus';
import { COLORS } from '../utils/boardSetup';

const CheckmateOverlay = ({ gameStatus, currentPlayer, timeoutWinner, onNewGame }) => {
  const isCheckmate = gameStatus === STATUS.CHECKMATE;
  const isStalemate = gameStatus === STATUS.STALEMATE;
  const isTimeout   = gameStatus === STATUS.TIMEOUT;

  if (!isCheckmate && !isStalemate && !isTimeout) return null;

  const winner = isCheckmate
    ? (currentPlayer === COLORS.WHITE ? COLORS.BLACK : COLORS.WHITE)
    : isTimeout
      ? timeoutWinner
      : null;

  const headline = isStalemate ? 'STALEMATE' : isTimeout ? 'TIME OUT' : 'CHECKMATE';
  const subtitle = isStalemate
    ? "It's a Draw!"
    : `${winner === COLORS.WHITE ? 'White' : 'Black'} Wins!`;
  const icon = isStalemate ? '🤝' : '👑';

  return (
    <div className="checkmate-backdrop">
      <div className="checkmate-card">
        {/* Floating icon */}
        <div className="overlay-icon">{icon}</div>

        {/* Headline */}
        <h2 className="overlay-headline">{headline}</h2>

        {/* Winner with piece indicator */}
        <div className="flex items-center justify-center gap-3 mb-8">
          {winner && (
            <div className={`
              w-7 h-7 rounded-full border-2 shadow-lg flex-shrink-0
              ${winner === COLORS.WHITE
                ? 'bg-white border-gray-300 shadow-white/20'
                : 'bg-gray-900 border-gray-400 ring-1 ring-white/40 shadow-black/50'
              }
            `} />
          )}
          <p className="text-2xl font-bold text-gray-100">{subtitle}</p>
        </div>

        {/* CTA button */}
        <button
          id="btn-overlay-new-game"
          onClick={onNewGame}
          className="overlay-new-game-btn"
        >
          ↺ &nbsp;Start New Game
        </button>
      </div>
    </div>
  );
};

export default CheckmateOverlay;
