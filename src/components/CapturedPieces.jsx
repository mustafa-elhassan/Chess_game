/**
 * CapturedPieces.jsx
 * Sidebar section showing pieces captured by each player.
 * Uses SVG images (same as board pieces) for visual consistency.
 */

import { getPieceUrl } from '../utils/pieceImages';
import { calcMaterial, sortCaptures } from '../utils/material';

// Small SVG icon for captured piece display
const TinyPiece = ({ piece }) => {
  const url = getPieceUrl(piece.color, piece.type);
  if (!url) return null;
  return (
    <img
      src={url}
      alt={`${piece.color} ${piece.type}`}
      draggable={false}
      style={{
        width: 22, height: 22,
        objectFit: 'contain',
        filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.5))',
      }}
    />
  );
};

const CapturedPieces = ({ capturedPieces }) => {
  const whiteMat = calcMaterial(capturedPieces.white);
  const blackMat = calcMaterial(capturedPieces.black);
  const diff     = whiteMat - blackMat;

  const whiteCaptures = sortCaptures(capturedPieces.white); // Black pieces White took
  const blackCaptures = sortCaptures(capturedPieces.black); // White pieces Black took

  return (
    <div className="space-y-2">
      <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">
        Captured
      </h3>

      {/* White's captures */}
      <div className="flex items-center gap-2 min-h-[28px]">
        <div className="w-4 h-4 rounded-full bg-white border border-gray-300 flex-shrink-0" />
        <span className="text-xs text-gray-400 w-10 flex-shrink-0">White</span>
        <div className="flex flex-wrap items-center gap-px flex-1">
          {whiteCaptures.length === 0
            ? <span className="text-gray-600 text-sm">—</span>
            : whiteCaptures.map((p, i) => <TinyPiece key={i} piece={p} />)
          }
        </div>
        {diff > 0 && (
          <span className="text-xs font-bold text-emerald-400 flex-shrink-0">+{diff}</span>
        )}
      </div>

      {/* Black's captures */}
      <div className="flex items-center gap-2 min-h-[28px]">
        <div className="w-4 h-4 rounded-full bg-[#1a1a1a] border border-gray-500 ring-1 ring-white/20 flex-shrink-0" />
        <span className="text-xs text-gray-400 w-10 flex-shrink-0">Black</span>
        <div className="flex flex-wrap items-center gap-px flex-1">
          {blackCaptures.length === 0
            ? <span className="text-gray-600 text-sm">—</span>
            : blackCaptures.map((p, i) => <TinyPiece key={i} piece={p} />)
          }
        </div>
        {diff < 0 && (
          <span className="text-xs font-bold text-emerald-400 flex-shrink-0">+{-diff}</span>
        )}
      </div>
    </div>
  );
};

export default CapturedPieces;
