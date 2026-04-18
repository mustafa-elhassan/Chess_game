/**
 * fen.js
 * Converts our internal board state to FEN notation for Stockfish.
 * Also parses UCI move strings (e.g. "e2e4", "e7e8q") to board coordinates.
 */

const PIECE_CHARS = {
  white: { king: 'K', queen: 'Q', rook: 'R', bishop: 'B', knight: 'N', pawn: 'P' },
  black: { king: 'k', queen: 'q', rook: 'r', bishop: 'b', knight: 'n', pawn: 'p' },
};

/**
 * Build a FEN string from the current game state.
 * board[0] = rank 8 (black's back rank), board[7] = rank 1 (white's back rank)
 */
export const boardToFEN = (board, activeColor, castlingRights, enPassantTarget, fullMoveNumber = 1) => {
  // ── Piece placement ────────────────────────────────────────────────────────
  const rows = [];
  for (let r = 0; r < 8; r++) {
    let row = '';
    let empty = 0;
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) {
        empty++;
      } else {
        if (empty) { row += empty; empty = 0; }
        row += PIECE_CHARS[p.color][p.type];
      }
    }
    if (empty) row += empty;
    rows.push(row);
  }

  // ── Active color ───────────────────────────────────────────────────────────
  const color = activeColor === 'white' ? 'w' : 'b';

  // ── Castling availability ──────────────────────────────────────────────────
  let castling = '';
  if (castlingRights?.white?.kingSide)  castling += 'K';
  if (castlingRights?.white?.queenSide) castling += 'Q';
  if (castlingRights?.black?.kingSide)  castling += 'k';
  if (castlingRights?.black?.queenSide) castling += 'q';
  if (!castling) castling = '-';

  // ── En passant target square ───────────────────────────────────────────────
  let ep = '-';
  if (enPassantTarget) {
    const file = String.fromCharCode(97 + enPassantTarget[1]);
    const rank = 8 - enPassantTarget[0];
    ep = `${file}${rank}`;
  }

  return `${rows.join('/')} ${color} ${castling} ${ep} 0 ${fullMoveNumber}`;
};

/**
 * Parse a UCI move string ("e2e4", "e7e8q") into board coordinates.
 * Returns null if the string is invalid or "(none)".
 */
export const uciToCoords = (move) => {
  if (!move || move === '(none)' || move.length < 4) return null;
  const fromCol = move.charCodeAt(0) - 97;  // 'a'→0  'h'→7
  const fromRow = 8 - parseInt(move[1], 10); // '1'→7  '8'→0
  const toCol   = move.charCodeAt(2) - 97;
  const toRow   = 8 - parseInt(move[3], 10);
  const promo   = move[4] || null;           // 'q' | 'r' | 'b' | 'n' | null

  if ([fromCol, fromRow, toCol, toRow].some(v => v < 0 || v > 7)) return null;
  return { fromRow, fromCol, toRow, toCol, promo };
};
