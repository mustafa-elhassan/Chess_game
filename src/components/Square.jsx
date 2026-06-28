/**
 * Square.jsx
 * A single board square with all highlight states.
 * Uses pointer events for drag (via data attributes + onPointerDown).
 * Click events are preserved for click-to-move compatibility.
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
  isAIMove,
  isDragOver,
  isDragSource,
  onClick,
  onPointerDown,    // (row, col, piece, e) => void — starts pointer drag
}) => {
  // ── Base background ──────────────────────────────────────────────────────
  let bg = isLight ? 'bg-board-light' : 'bg-board-dark';

  if (isKingInCheck) bg = 'bg-red-500 king-in-check';
  else if (isSelected)  bg = 'bg-yellow-300';
  else if (isLastMove)  bg = isLight ? 'bg-board-validLight' : 'bg-board-validDark';

  // Valid-move overlay
  const validClass = isValidMove
    ? (piece ? 'valid-move-ring' : 'valid-move-dot')
    : '';

  // AI move amber pulse (don't override selection/check)
  const aiClass = isAIMove && !isSelected && !isKingInCheck ? 'ai-move-highlight' : '';

  // Drag-over glow (only if this is a valid target)
  const dragOverClass = isDragOver ? 'drag-over-highlight' : '';

  // Dim source piece during drag
  const dragSourceClass = isDragSource ? 'opacity-30' : '';

  const handlePointerDown = (e) => {
    if (piece && onPointerDown) {
      onPointerDown(row, col, piece, e);
    }
  };

  return (
    <div
      // Data attributes allow elementsFromPoint lookup in useDragDrop
      data-square-row={row}
      data-square-col={col}
      className={`board-square ${bg} ${validClass} ${aiClass} ${dragOverClass} ${dragSourceClass}
        flex items-center justify-center relative`}
      style={{ aspectRatio: '1 / 1' }}
      onClick={onClick}
      onPointerDown={handlePointerDown}
      role="button"
      aria-label={`square ${String.fromCharCode(97 + col)}${8 - row}`}
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && onClick()}
    >
      <Piece piece={piece} isDragSource={isDragSource} />
    </div>
  );
};

export default Square;
