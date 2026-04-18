/**
 * gameStatus.js
 * Determines whether the current position is check, checkmate, or stalemate.
 */

import { isInCheck, getValidMoves } from './moveValidation';

export const STATUS = {
  PLAYING:    'playing',
  CHECK:      'check',
  CHECKMATE:  'checkmate',
  STALEMATE:  'stalemate',
  TIMEOUT:    'timeout',
};

/**
 * Returns true if `color` has at least one legal move available.
 */
const hasAnyLegalMove = (board, color, gameState) => {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (piece && piece.color === color) {
        const moves = getValidMoves(board, r, c, gameState);
        if (moves.length > 0) return true;
      }
    }
  }
  return false;
};

/**
 * Evaluates the current game status for the player whose turn it is.
 *
 * @param {Array}  board
 * @param {string} currentPlayer - 'white' | 'black'
 * @param {Object} gameState     - { enPassantTarget, castlingRights }
 * @returns {string} One of STATUS values
 */
export const getGameStatus = (board, currentPlayer, gameState = {}) => {
  const inCheck   = isInCheck(board, currentPlayer);
  const hasLegal  = hasAnyLegalMove(board, currentPlayer, gameState);

  if (!hasLegal) {
    return inCheck ? STATUS.CHECKMATE : STATUS.STALEMATE;
  }
  return inCheck ? STATUS.CHECK : STATUS.PLAYING;
};
