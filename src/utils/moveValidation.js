/**
 * moveValidation.js
 * Pure functions for computing legal chess moves.
 * All functions are side-effect free — they never mutate the board.
 */

import { PIECES, COLORS, cloneBoard, opponent } from './boardSetup';

const inBounds = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;

// ─── Sliding piece helpers ───────────────────────────────────────────────────

/** Collect moves along a direction until blocked or out of bounds */
const slide = (board, row, col, color, dirs) => {
  const moves = [];
  for (const [dr, dc] of dirs) {
    let r = row + dr;
    let c = col + dc;
    while (inBounds(r, c)) {
      const target = board[r][c];
      if (!target) {
        moves.push([r, c]);
      } else {
        if (target.color !== color) moves.push([r, c]); // capture
        break; // blocked
      }
      r += dr;
      c += dc;
    }
  }
  return moves;
};

// ─── Per-piece raw move generators (no check filtering yet) ─────────────────

const pawnMoves = (board, row, col, color, enPassantTarget) => {
  const moves = [];
  const dir = color === COLORS.WHITE ? -1 : 1;   // white moves up (row-), black down (row+)
  const startRow = color === COLORS.WHITE ? 6 : 1;

  // Forward one
  if (inBounds(row + dir, col) && !board[row + dir][col]) {
    moves.push([row + dir, col]);
    // Forward two from start
    if (row === startRow && !board[row + 2 * dir][col]) {
      moves.push([row + 2 * dir, col]);
    }
  }

  // Diagonal captures
  for (const dc of [-1, 1]) {
    const r = row + dir;
    const c = col + dc;
    if (inBounds(r, c)) {
      if (board[r][c] && board[r][c].color !== color) {
        moves.push([r, c]);
      }
      // En passant
      if (enPassantTarget && enPassantTarget[0] === r && enPassantTarget[1] === c) {
        moves.push([r, c]);
      }
    }
  }

  return moves;
};

const rookMoves   = (board, row, col, color) =>
  slide(board, row, col, color, [[1,0],[-1,0],[0,1],[0,-1]]);

const bishopMoves = (board, row, col, color) =>
  slide(board, row, col, color, [[1,1],[1,-1],[-1,1],[-1,-1]]);

const queenMoves  = (board, row, col, color) => [
  ...rookMoves(board, row, col, color),
  ...bishopMoves(board, row, col, color),
];

const knightMoves = (board, row, col, color) => {
  const deltas = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
  return deltas
    .map(([dr, dc]) => [row + dr, col + dc])
    .filter(([r, c]) => inBounds(r, c) && board[r][c]?.color !== color);
};

const kingMovesRaw = (board, row, col, color) => {
  const deltas = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
  return deltas
    .map(([dr, dc]) => [row + dr, col + dc])
    .filter(([r, c]) => inBounds(r, c) && board[r][c]?.color !== color);
};

// ─── Check detection ─────────────────────────────────────────────────────────

/**
 * Returns true if square [r,c] is attacked by any piece of `attackerColor`.
 * Used for: check detection, castling legality.
 */
export const isSquareAttacked = (board, r, c, attackerColor) => {
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const piece = board[row][col];
      if (!piece || piece.color !== attackerColor) continue;

      let attacks = [];
      switch (piece.type) {
        case PIECES.PAWN: {
          const dir = attackerColor === COLORS.WHITE ? -1 : 1;
          attacks = [
            [row + dir, col - 1],
            [row + dir, col + 1],
          ].filter(([ar, ac]) => inBounds(ar, ac));
          break;
        }
        case PIECES.ROOK:   attacks = rookMoves(board, row, col, attackerColor);   break;
        case PIECES.BISHOP: attacks = bishopMoves(board, row, col, attackerColor); break;
        case PIECES.QUEEN:  attacks = queenMoves(board, row, col, attackerColor);  break;
        case PIECES.KNIGHT: attacks = knightMoves(board, row, col, attackerColor); break;
        case PIECES.KING:   attacks = kingMovesRaw(board, row, col, attackerColor); break;
        default: break;
      }

      if (attacks.some(([ar, ac]) => ar === r && ac === c)) return true;
    }
  }
  return false;
};

/** Find king position for a given color */
export const findKing = (board, color) => {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.type === PIECES.KING && p.color === color) return [r, c];
    }
  }
  return null;
};

/** Returns true if `color`'s king is currently in check */
export const isInCheck = (board, color) => {
  const [kr, kc] = findKing(board, color);
  return isSquareAttacked(board, kr, kc, opponent(color));
};

// ─── Castling squares ─────────────────────────────────────────────────────────

const getCastlingMoves = (board, row, col, color, castlingRights) => {
  const moves = [];
  if (!castlingRights) return moves;

  const rights = castlingRights[color];
  if (!rights) return moves;

  const backRow = color === COLORS.WHITE ? 7 : 0;
  if (row !== backRow || col !== 4) return moves;
  if (isInCheck(board, color)) return moves; // can't castle while in check

  const opp = opponent(color);

  // Kingside
  if (rights.kingSide &&
      !board[backRow][5] && !board[backRow][6] &&
      !isSquareAttacked(board, backRow, 5, opp) &&
      !isSquareAttacked(board, backRow, 6, opp)) {
    moves.push([backRow, 6]);
  }

  // Queenside
  if (rights.queenSide &&
      !board[backRow][1] && !board[backRow][2] && !board[backRow][3] &&
      !isSquareAttacked(board, backRow, 3, opp) &&
      !isSquareAttacked(board, backRow, 2, opp)) {
    moves.push([backRow, 2]);
  }

  return moves;
};

// ─── Would-leave-in-check filter ─────────────────────────────────────────────

/**
 * Returns true if moving the piece from `from` to `to` would leave
 * the moving player's king in check (making the move illegal).
 */
export const wouldLeaveKingInCheck = (board, from, to, color, enPassantTarget) => {
  const [fr, fc] = from;
  const [tr, tc] = to;
  const next = cloneBoard(board);

  // Handle en passant capture
  const piece = next[fr][fc];
  if (piece?.type === PIECES.PAWN && enPassantTarget &&
      tr === enPassantTarget[0] && tc === enPassantTarget[1]) {
    const capturedPawnRow = fr; // same row as moving pawn
    next[capturedPawnRow][tc] = null;
  }

  next[tr][tc] = next[fr][fc];
  next[fr][fc] = null;

  return isInCheck(next, color);
};

// ─── Main export: get all legal moves for a piece ────────────────────────────

/**
 * Returns array of [row, col] pairs representing all LEGAL moves
 * for the piece at board[row][col].
 *
 * @param {Array}  board
 * @param {number} row
 * @param {number} col
 * @param {Object} gameState  - { enPassantTarget, castlingRights }
 */
export const getValidMoves = (board, row, col, gameState = {}) => {
  const piece = board[row][col];
  if (!piece) return [];

  const { enPassantTarget = null, castlingRights = null } = gameState;
  const { color } = piece;
  let rawMoves = [];

  switch (piece.type) {
    case PIECES.PAWN:   rawMoves = pawnMoves(board, row, col, color, enPassantTarget); break;
    case PIECES.ROOK:   rawMoves = rookMoves(board, row, col, color); break;
    case PIECES.BISHOP: rawMoves = bishopMoves(board, row, col, color); break;
    case PIECES.QUEEN:  rawMoves = queenMoves(board, row, col, color); break;
    case PIECES.KNIGHT: rawMoves = knightMoves(board, row, col, color); break;
    case PIECES.KING:
      rawMoves = [
        ...kingMovesRaw(board, row, col, color),
        ...getCastlingMoves(board, row, col, color, castlingRights),
      ];
      break;
    default: break;
  }

  // Filter moves that leave own king in check
  return rawMoves.filter(
    ([tr, tc]) => !wouldLeaveKingInCheck(board, [row, col], [tr, tc], color, enPassantTarget)
  );
};
