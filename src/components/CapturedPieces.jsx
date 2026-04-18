/**
 * CapturedPieces.jsx
 * Sidebar material score panel — shows points gained per player
 * and a visual balance bar. Piece icons are displayed in the player panels.
 */

import { PIECE_UNICODE } from '../utils/boardSetup';
import { calcMaterial, sortCaptures, PIECE_LABELS } from '../utils/material';

const COLORS_LOCAL = { white: 'white', black: 'black' };

// Small inline icon for sidebar (same contrast treatment as player panels)
const TinyIcon = ({ piece }) => {
  const symbol  = PIECE_UNICODE[piece.color]?.[piece.type];
  const isBlack = piece.color === 'black';
  return (
    <span
      className="text-sm leading-none cursor-default"
      title={PIECE_LABELS[piece.type] || piece.type}
      style={isBlack ? {
        color: '#0a0a0a',
        textShadow: '-1px -1px 0 rgba(255,255,255,0.85), 1px -1px 0 rgba(255,255,255,0.85), -1px 1px 0 rgba(255,255,255,0.85), 1px 1px 0 rgba(255,255,255,0.85)',
      } : {
        color: '#fafafa',
        textShadow: '0 1px 3px rgba(0,0,0,0.9)',
      }}
    >
      {symbol}
    </span>
  );
};

const CapturedPieces = ({ capturedPieces }) => {
  const whiteMat = calcMaterial(capturedPieces.white);
  const blackMat = calcMaterial(capturedPieces.black);
  const diff     = whiteMat - blackMat; // positive → White ahead

  const whiteCaptures = sortCaptures(capturedPieces.white); // Black pieces White took
  const blackCaptures = sortCaptures(capturedPieces.black); // White pieces Black took

  const total = whiteMat + blackMat;
  // Bar width: share of total material White has captured
  const whiteBarPct = total > 0 ? (whiteMat / total) * 100 : 50;

  return (
    <div className="space-y-3">
      <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest">
        Captured
      </h3>

      {/* White's captures (Black pieces White took) */}
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <div className="w-2.5 h-2.5 rounded-full bg-white border border-gray-300 flex-shrink-0" />
          <span className="text-xs text-gray-500 w-9 flex-shrink-0">White</span>
          <div className="flex flex-wrap gap-px items-center flex-1">
            {whiteCaptures.length === 0
              ? <span className="text-gray-700 text-xs">–</span>
              : whiteCaptures.map((p, i) => <TinyIcon key={i} piece={p} />)
            }
          </div>
          {diff > 0 && (
            <span className="text-xs font-bold text-emerald-400 flex-shrink-0">+{diff}</span>
          )}
        </div>

        {/* Black's captures (White pieces Black took) */}
        <div className="flex items-center gap-2">
          <div className="w-2.5 h-2.5 rounded-full bg-gray-900 border border-gray-500 ring-1 ring-white/20 flex-shrink-0" />
          <span className="text-xs text-gray-500 w-9 flex-shrink-0">Black</span>
          <div className="flex flex-wrap gap-px items-center flex-1">
            {blackCaptures.length === 0
              ? <span className="text-gray-700 text-xs">–</span>
              : blackCaptures.map((p, i) => <TinyIcon key={i} piece={p} />)
            }
          </div>
          {diff < 0 && (
            <span className="text-xs font-bold text-emerald-400 flex-shrink-0">+{-diff}</span>
          )}
        </div>
      </div>

      {/* Material balance bar */}
      {total > 0 && (
        <div className="space-y-1">
          <div className="flex justify-between text-xs text-gray-600">
            <span>{whiteMat} pts</span>
            <span className="font-semibold text-gray-500">
              {diff === 0 ? 'Equal' : diff > 0 ? `+${diff} White` : `+${-diff} Black`}
            </span>
            <span>{blackMat} pts</span>
          </div>
          {/* Balance bar — white fills from left */}
          <div className="h-1.5 rounded-full bg-white/8 overflow-hidden relative">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${whiteBarPct}%`,
                background: 'linear-gradient(90deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0.35) 100%)',
              }}
            />
            {/* Center mark */}
            <div
              className="absolute top-0 bottom-0 w-px bg-white/20"
              style={{ left: '50%' }}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default CapturedPieces;
