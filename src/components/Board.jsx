/**
 * Board.jsx
 * 8×8 board with coordinate labels using CSS Grid.
 * Supports click, pointer-based drag-and-drop, and AI move highlight.
 */

import Square from './Square';
import { findKing } from '../utils/moveValidation';
import { STATUS } from '../utils/gameStatus';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

const LABEL_PX   = 18;
const BOARD_SIZE  = 'min(460px, 88vw)';

const Board = ({
  board, selectedSquare, validMoves, lastMove,
  gameStatus, currentPlayer, flipped, onSquareClick,
  // Drag props
  dragging,       // { fromRow, fromCol } | null — from useDragDrop
  onPointerDown,  // (row, col, piece, e) — starts drag on pointer down
  // AI highlight
  aiLastMove,
}) => {
  let checkKingPos = null;
  if (gameStatus === STATUS.CHECK || gameStatus === STATUS.CHECKMATE) {
    checkKingPos = findKing(board, currentPlayer);
  }

  const validSet = new Set(validMoves.map(([r, c]) => `${r},${c}`));

  const rows  = flipped ? [0,1,2,3,4,5,6,7].reverse() : [0,1,2,3,4,5,6,7];
  const cols  = flipped ? [0,1,2,3,4,5,6,7].reverse() : [0,1,2,3,4,5,6,7];
  const ranks = flipped ? [...RANKS].reverse() : RANKS;
  const files = flipped ? [...FILES].reverse()  : FILES;

  const outerGrid = {
    display: 'grid',
    gridTemplateColumns: `${LABEL_PX}px ${BOARD_SIZE} ${LABEL_PX}px`,
    gridTemplateRows:    `${LABEL_PX}px ${BOARD_SIZE} ${LABEL_PX}px`,
  };

  const fileLabelGrid = { display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)' };
  const rankLabelGrid = { display: 'grid', gridTemplateRows:    'repeat(8, 1fr)' };

  const labelStyle = {
    fontSize: '11px', fontWeight: 600, color: '#6b7280',
    fontFamily: '"Inter", sans-serif', letterSpacing: '0.025em',
  };

  return (
    <div style={outerGrid} className="select-none">

      {/* ── Row 0: top file labels ── */}
      <div />
      <div style={fileLabelGrid}>
        {files.map(f => (
          <div key={f} style={labelStyle} className="flex items-center justify-center pb-0.5">{f}</div>
        ))}
      </div>
      <div />

      {/* ── Row 1: rank labels + board + rank labels ── */}
      <div style={rankLabelGrid}>
        {ranks.map(r => (
          <div key={r} style={labelStyle} className="flex items-center justify-center pr-0.5">{r}</div>
        ))}
      </div>

      <div
        className="border-2 border-gray-700 shadow-2xl"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(8, 1fr)',
          gridTemplateRows:    'repeat(8, 1fr)',
          width:  BOARD_SIZE,
          height: BOARD_SIZE,
          touchAction: 'none', // important: prevent scroll during drag on mobile
        }}
      >
        {rows.map(row =>
          cols.map(col => {
            const isLight       = (row + col) % 2 === 0;
            const piece         = board[row][col];
            const isSelected    = selectedSquare?.[0] === row && selectedSquare?.[1] === col;
            const isValidMove   = validSet.has(`${row},${col}`);
            const isLastMove    = lastMove && (
              (lastMove.from[0] === row && lastMove.from[1] === col) ||
              (lastMove.to[0]   === row && lastMove.to[1]   === col)
            );
            const isKingInCheck = checkKingPos &&
              checkKingPos[0] === row && checkKingPos[1] === col;

            // AI move amber highlight
            const isAIMove = aiLastMove && (
              (aiLastMove.from[0] === row && aiLastMove.from[1] === col) ||
              (aiLastMove.to[0]   === row && aiLastMove.to[1]   === col)
            );

            // Drag state — only highlight valid drag-over targets
            const isDragSource = dragging?.fromRow === row && dragging?.fromCol === col;
            // For drag-over: highlight squares that are in validSet while dragging
            const isDragOver = !!dragging && isValidMove && !isDragSource;

            return (
              <Square
                key={`${row}-${col}`}
                row={row} col={col}
                piece={piece}
                isLight={isLight}
                isSelected={isSelected}
                isValidMove={isValidMove}
                isLastMove={isLastMove}
                isKingInCheck={isKingInCheck}
                isAIMove={isAIMove}
                isDragOver={isDragOver}
                isDragSource={isDragSource}
                onClick={() => onSquareClick(row, col)}
                onPointerDown={onPointerDown}
              />
            );
          })
        )}
      </div>

      <div style={rankLabelGrid}>
        {ranks.map(r => (
          <div key={r} style={labelStyle} className="flex items-center justify-center pl-0.5">{r}</div>
        ))}
      </div>

      {/* ── Row 2: bottom file labels ── */}
      <div />
      <div style={fileLabelGrid}>
        {files.map(f => (
          <div key={f} style={labelStyle} className="flex items-center justify-center pt-0.5">{f}</div>
        ))}
      </div>
      <div />

    </div>
  );
};

export default Board;
