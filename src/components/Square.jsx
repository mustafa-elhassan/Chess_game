/**
 * Square.jsx
 * A single board square with highlight states.
 */

import Piece from './Piece';

const Square = ({
  row, col,
  piece,
  isLight,
  isSelected,
  isValidMove,
  isLastMove,
  isKingInCheck,
  onClick,
}) => {
  // Base background
  let bg = isLight ? 'bg-board-light' : 'bg-board-dark';

  // Overrides (priority order)
  if (isKingInCheck) bg = 'bg-red-500 king-in-check';
  else if (isSelected) bg = 'bg-yellow-300';
  else if (isLastMove) bg = isLight ? 'bg-board-validLight' : 'bg-board-validDark';

  // Valid-move overlay class
  const validClass = isValidMove
    ? (piece ? 'valid-move-ring' : 'valid-move-dot')
    : '';

  return (
    <div
      className={`board-square ${bg} ${validClass} flex items-center justify-center`}
      style={{ aspectRatio: '1 / 1' }}
      onClick={onClick}
      role="button"
      aria-label={`square ${String.fromCharCode(97 + col)}${8 - row}`}
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && onClick()}
    >
      <Piece piece={piece} />
    </div>
  );
};

export default Square;
