/**
 * GameStatus.jsx
 * Status banner: current turn, check, checkmate, stalemate, timeout.
 */

import { STATUS } from '../utils/gameStatus';
import { COLORS } from '../utils/boardSetup';

const statusConfig = {
  [STATUS.PLAYING]:   { bg: 'from-blue-900/60 to-indigo-900/60',  border: 'border-blue-700/40',  icon: '♟' },
  [STATUS.CHECK]:     { bg: 'from-amber-900/70 to-orange-900/70', border: 'border-amber-500/60', icon: '⚠️' },
  [STATUS.CHECKMATE]: { bg: 'from-red-900/80 to-rose-900/80',     border: 'border-red-500/60',   icon: '👑' },
  [STATUS.STALEMATE]: { bg: 'from-gray-800/80 to-slate-800/80',   border: 'border-gray-500/40',  icon: '🤝' },
  [STATUS.TIMEOUT]:   { bg: 'from-red-900/80 to-orange-900/80',   border: 'border-red-400/60',   icon: '⏱️' },
};

const GameStatus = ({ currentPlayer, gameStatus, timeoutWinner }) => {
  const cfg = statusConfig[gameStatus] || statusConfig[STATUS.PLAYING];

  const getMessage = () => {
    switch (gameStatus) {
      case STATUS.CHECK:
        return `${currentPlayer === COLORS.WHITE ? 'White' : 'Black'} is in Check!`;
      case STATUS.CHECKMATE:
        return `Checkmate! ${currentPlayer === COLORS.WHITE ? 'Black' : 'White'} wins! 🎉`;
      case STATUS.STALEMATE:
        return "Stalemate — It's a Draw!";
      case STATUS.TIMEOUT: {
        const winner = timeoutWinner === COLORS.WHITE ? 'White' : 'Black';
        const loser  = timeoutWinner === COLORS.WHITE ? 'Black' : 'White';
        return `${loser} ran out of time — ${winner} wins! 🎉`;
      }
      default:
        return `${currentPlayer === COLORS.WHITE ? 'White' : 'Black'}'s Turn`;
    }
  };

  // For the active player dot: in checkmate/timeout the "loser" is currentPlayer, winner is opponent
  const isGameOver = gameStatus === STATUS.CHECKMATE
    || gameStatus === STATUS.STALEMATE
    || gameStatus === STATUS.TIMEOUT;

  const dotColor = isGameOver && timeoutWinner
    ? timeoutWinner   // show winner's color on timeout
    : currentPlayer;

  return (
    <div className={`
      bg-gradient-to-r ${cfg.bg}
      border ${cfg.border}
      rounded-xl px-4 py-3
      flex items-center gap-3
      backdrop-blur-sm
      transition-all duration-300
    `}>
      {/* Player indicator dot */}
      <div className={`
        w-5 h-5 rounded-full border-2 shadow-md flex-shrink-0 transition-colors duration-300
        ${dotColor === COLORS.WHITE
          ? 'bg-white border-gray-300'
          : 'bg-gray-900 border-gray-500 ring-1 ring-white/30'
        }
        ${gameStatus === STATUS.PLAYING || gameStatus === STATUS.CHECK ? 'status-dot-pulse' : ''}
      `} />

      <span className="text-sm font-semibold text-white flex-1">{getMessage()}</span>

      <span className="text-xl">{cfg.icon}</span>
    </div>
  );
};

export default GameStatus;
