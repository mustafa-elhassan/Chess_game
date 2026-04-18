/**
 * Board.jsx
 * 8×8 board with perfectly-aligned coordinate labels using CSS Grid.
 */

import Square from './Square';
import { PIECES, COLORS } from '../utils/boardSetup';
import { findKing } from '../utils/moveValidation';
import { STATUS } from '../utils/gameStatus';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

// Label column/row size in px
const LABEL_PX = 22;
const BOARD_SIZE = 'min(560px, 90vw)';

const Board = ({
  board, selectedSquare, validMoves, lastMove,
  gameStatus, currentPlayer, flipped, onSquareClick,
}) => {
  // King in check position
  let checkKingPos = null;
  if (gameStatus === STATUS.CHECK || gameStatus === STATUS.CHECKMATE) {
    checkKingPos = findKing(board, currentPlayer);
  }

  const validSet = new Set(validMoves.map(([r, c]) => `${r},${c}`));

  const rows  = flipped ? [0,1,2,3,4,5,6,7].reverse() : [0,1,2,3,4,5,6,7];
  const cols  = flipped ? [0,1,2,3,4,5,6,7].reverse() : [0,1,2,3,4,5,6,7];
  const ranks = flipped ? [...RANKS].reverse() : RANKS;
  const files = flipped ? [...FILES].reverse()  : FILES;

  // Outer wrapper: label + board + label (3-col grid)
  const outerGrid = {
    display: 'grid',
    gridTemplateColumns: `${LABEL_PX}px ${BOARD_SIZE} ${LABEL_PX}px`,
    gridTemplateRows:    `${LABEL_PX}px ${BOARD_SIZE} ${LABEL_PX}px`,
  };

  // File labels (row 0 or row 2): span columns 2 (board columns only)
  const fileLabelGrid = {
    display: 'grid',
    gridTemplateColumns: 'repeat(8, 1fr)',
  };

  // Rank labels (col 0 or col 2): board rows
  const rankLabelGrid = {
    display: 'grid',
    gridTemplateRows: 'repeat(8, 1fr)',
  };

  const labelStyle = {
    fontSize: '11px',
    fontWeight: 600,
    color: '#6b7280',
    fontFamily: '"Inter", sans-serif',
    letterSpacing: '0.025em',
  };

  return (
    <div style={outerGrid} className="select-none">

      {/* ── Row 0 ── */}
      {/* Top-left corner */}
      <div />
      {/* Top file labels (a–h) */}
      <div style={fileLabelGrid}>
        {files.map(f => (
          <div key={f} style={labelStyle} className="flex items-center justify-center pb-0.5">{f}</div>
        ))}
      </div>
      {/* Top-right corner */}
      <div />

      {/* ── Row 1 ── */}
      {/* Left rank labels (8–1) */}
      <div style={rankLabelGrid}>
        {ranks.map(r => (
          <div key={r} style={labelStyle} className="flex items-center justify-center pr-0.5">{r}</div>
        ))}
      </div>

      {/* Board grid */}
      <div
        className="border-2 border-gray-700 shadow-2xl"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(8, 1fr)',
          gridTemplateRows:    'repeat(8, 1fr)',
          width:  BOARD_SIZE,
          height: BOARD_SIZE,
        }}
      >
        {rows.map(row =>
          cols.map(col => {
            const isLight       = (row + col) % 2 === 0;
            const piece         = board[row][col];
            const isSelected    = selectedSquare?.[0] === row && selectedSquare?.[1] === col;
            const isValidMove   = validSet.has(`${row},${col}`);
            const isLastMove    = lastMove &&
              ((lastMove.from[0] === row && lastMove.from[1] === col) ||
               (lastMove.to[0]   === row && lastMove.to[1]   === col));
            const isKingInCheck = checkKingPos &&
              checkKingPos[0] === row && checkKingPos[1] === col;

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
                onClick={() => onSquareClick(row, col)}
              />
            );
          })
        )}
      </div>

      {/* Right rank labels */}
      <div style={rankLabelGrid}>
        {ranks.map(r => (
          <div key={r} style={labelStyle} className="flex items-center justify-center pl-0.5">{r}</div>
        ))}
      </div>

      {/* ── Row 2 ── */}
      {/* Bottom-left corner */}
      <div />
      {/* Bottom file labels */}
      <div style={fileLabelGrid}>
        {files.map(f => (
          <div key={f} style={labelStyle} className="flex items-center justify-center pt-0.5">{f}</div>
        ))}
      </div>
      {/* Bottom-right corner */}
      <div />

    </div>
  );
};

export default Board;
