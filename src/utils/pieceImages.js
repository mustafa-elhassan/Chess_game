/**
 * pieceImages.js
 * Returns stable SVG URLs for all 12 chess piece types.
 * Source: Lichess open-source cburnett piece set (GPLv2), served via jsDelivr CDN.
 * These are the standard "Chess.com-style" pieces used on Lichess.org.
 */

const BASE = 'https://cdn.jsdelivr.net/gh/lichess-org/lila@master/public/piece/cburnett';

export const PIECE_URLS = {
  white: {
    king:   `${BASE}/wK.svg`,
    queen:  `${BASE}/wQ.svg`,
    rook:   `${BASE}/wR.svg`,
    bishop: `${BASE}/wB.svg`,
    knight: `${BASE}/wN.svg`,
    pawn:   `${BASE}/wP.svg`,
  },
  black: {
    king:   `${BASE}/bK.svg`,
    queen:  `${BASE}/bQ.svg`,
    rook:   `${BASE}/bR.svg`,
    bishop: `${BASE}/bB.svg`,
    knight: `${BASE}/bN.svg`,
    pawn:   `${BASE}/bP.svg`,
  },
};

export const getPieceUrl = (color, type) => PIECE_URLS[color]?.[type] ?? null;
