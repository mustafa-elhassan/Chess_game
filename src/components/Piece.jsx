/**
 * Piece.jsx
 * Renders a chess piece as an SVG image (Lichess cburnett set).
 * Looks identical to pieces on Chess.com / Lichess.
 */

import { getPieceUrl } from '../utils/pieceImages';

const Piece = ({ piece, isDragSource }) => {
  if (!piece) return null;
  const url = getPieceUrl(piece.color, piece.type);
  if (!url) return null;

  return (
    <img
      src={url}
      alt={`${piece.color} ${piece.type}`}
      draggable={false}
      style={{
        width:         '88%',
        height:        '88%',
        objectFit:     'contain',
        userSelect:    'none',
        pointerEvents: 'none',
        opacity:       isDragSource ? 0.15 : 1,
        transition:    'opacity 0.1s ease',
        filter:        'drop-shadow(1px 2px 4px rgba(0,0,0,0.45))',
      }}
    />
  );
};

export default Piece;
