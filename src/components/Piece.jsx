/**
 * Piece.jsx
 * Renders a chess piece using Unicode symbols.
 * Black pieces have a white outline for high contrast on dark squares.
 */

import { PIECE_UNICODE } from '../utils/boardSetup';

const Piece = ({ piece, size = 'text-4xl' }) => {
  if (!piece) return null;
  const symbol = PIECE_UNICODE[piece.color]?.[piece.type] ?? '?';
  const isBlack = piece.color === 'black';

  return (
    <span
      className={`chess-piece ${size} select-none leading-none ${isBlack ? 'black-piece' : 'white-piece'}`}
      style={
        isBlack
          ? {
              // White multi-layer outline for maximum contrast
              textShadow: [
                '-1.5px -1.5px 0 rgba(255,255,255,0.9)',
                ' 1.5px -1.5px 0 rgba(255,255,255,0.9)',
                '-1.5px  1.5px 0 rgba(255,255,255,0.9)',
                ' 1.5px  1.5px 0 rgba(255,255,255,0.9)',
                '0 0 8px rgba(255,255,255,0.15)',
              ].join(', '),
              filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.7))',
              color: '#0a0a0a',
            }
          : {
              // Dark outline for white pieces
              textShadow: [
                '0  1px 3px rgba(0,0,0,0.9)',
                '0 -1px 0   rgba(0,0,0,0.6)',
                '1px 0  0   rgba(0,0,0,0.6)',
                '-1px 0 0   rgba(0,0,0,0.6)',
              ].join(', '),
              filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.5))',
              color: '#fafafa',
            }
      }
      aria-label={`${piece.color} ${piece.type}`}
    >
      {symbol}
    </span>
  );
};

export default Piece;
