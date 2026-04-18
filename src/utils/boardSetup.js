/**
 * boardSetup.js
 * Returns the standard initial 8x8 chess board state.
 * board[0] = rank 8 (black's back rank), board[7] = rank 1 (white's back rank)
 * Each cell: null | { type, color }
 */

export const PIECES = {
  KING:   'king',
  QUEEN:  'queen',
  ROOK:   'rook',
  BISHOP: 'bishop',
  KNIGHT: 'knight',
  PAWN:   'pawn',
};

export const COLORS = {
  WHITE: 'white',
  BLACK: 'black',
};

/** Standard material values (King excluded — infinite) */
export const PIECE_VALUES = {
  pawn:   1,
  knight: 3,
  bishop: 3,
  rook:   5,
  queen:  9,
  king:   0,
};


const p = (type, color) => ({ type, color });
const W = COLORS.WHITE;
const B = COLORS.BLACK;

const backRank = (color) => [
  p(PIECES.ROOK,   color),
  p(PIECES.KNIGHT, color),
  p(PIECES.BISHOP, color),
  p(PIECES.QUEEN,  color),
  p(PIECES.KING,   color),
  p(PIECES.BISHOP, color),
  p(PIECES.KNIGHT, color),
  p(PIECES.ROOK,   color),
];

const pawnRank = (color) => Array(8).fill(null).map(() => p(PIECES.PAWN, color));

export const getInitialBoard = () => [
  backRank(B),           // row 0 → rank 8
  pawnRank(B),           // row 1 → rank 7
  Array(8).fill(null),   // row 2
  Array(8).fill(null),   // row 3
  Array(8).fill(null),   // row 4
  Array(8).fill(null),   // row 5
  pawnRank(W),           // row 6 → rank 2
  backRank(W),           // row 7 → rank 1
];

/** Deep clone the board (2D array of objects/nulls) */
export const cloneBoard = (board) =>
  board.map(row => row.map(cell => (cell ? { ...cell } : null)));

/** Convert [row, col] to algebraic notation, e.g. [7,0] → "a1" */
export const toAlgebraic = (row, col) => {
  const file = String.fromCharCode(97 + col); // a–h
  const rank = 8 - row;                        // 1–8
  return `${file}${rank}`;
};

/** Unicode symbols for each piece */
export const PIECE_UNICODE = {
  white: { king: '♔', queen: '♕', rook: '♖', bishop: '♗', knight: '♘', pawn: '♙' },
  black: { king: '♚', queen: '♛', rook: '♜', bishop: '♝', knight: '♞', pawn: '♟' },
};

export const opponent = (color) => (color === W ? B : W);
