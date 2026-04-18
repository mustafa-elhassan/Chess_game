/**
 * material.js
 * Utilities for computing material scores and sorting captured pieces.
 */

import { PIECE_VALUES } from './boardSetup';

/** Sum of captured piece values */
export const calcMaterial = (pieces) =>
  pieces.reduce((sum, p) => sum + (PIECE_VALUES[p.type] ?? 0), 0);

/** Sort descending by value: queen → rook → bishop → knight → pawn */
const SORT_ORDER = { queen: 0, rook: 1, bishop: 2, knight: 3, pawn: 4 };
export const sortCaptures = (pieces) =>
  [...pieces].sort((a, b) => (SORT_ORDER[a.type] ?? 5) - (SORT_ORDER[b.type] ?? 5));

/** Human-readable hover tooltips */
export const PIECE_LABELS = {
  queen:  'Queen (9 pts)',
  rook:   'Rook (5 pts)',
  bishop: 'Bishop (3 pts)',
  knight: 'Knight (3 pts)',
  pawn:   'Pawn (1 pt)',
};
