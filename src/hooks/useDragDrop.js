/**
 * useDragDrop.js
 * Smooth drag-and-drop using Pointer Events API.
 *
 * Strategy:
 *  • onPointerDown on a square → capture pointer, select piece, show floating clone
 *  • Document pointermove → move floating clone to cursor
 *  • Document pointerup   → detect target square via elementsFromPoint, commit move
 *
 * The floating piece div is rendered in App.jsx at the cursor position.
 * Its `pointer-events: none` style ensures hit-testing still reaches squares.
 */

import { useState, useCallback, useEffect, useRef } from 'react';

export const useDragDrop = ({ handleSquareClick, isViewingHistory }) => {
  // null when not dragging; otherwise { fromRow, fromCol, x, y, piece, squareSize }
  const [dragging, setDragging] = useState(null);
  const draggingRef = useRef(null); // for use inside event listeners (no stale closure)

  // Keep ref in sync
  useEffect(() => {
    draggingRef.current = dragging;
  }, [dragging]);

  // ── Global pointer listeners (active only while dragging) ─────────────────
  useEffect(() => {
    if (!dragging) return;

    const onMove = (e) => {
      setDragging(prev =>
        prev ? { ...prev, x: e.clientX, y: e.clientY } : null
      );
    };

    const onUp = (e) => {
      const d = draggingRef.current;
      if (!d) return;

      // Find the square element under the cursor.
      // The floating piece has pointer-events:none so it won't block hit-testing.
      const elements = document.elementsFromPoint(e.clientX, e.clientY);
      const squareEl = elements.find(
        el => el.dataset.squareRow != null && el.dataset.squareCol != null
      );

      if (squareEl) {
        const toRow = parseInt(squareEl.dataset.squareRow, 10);
        const toCol = parseInt(squareEl.dataset.squareCol, 10);
        // Drop on a different square → try to commit the move
        if (toRow !== d.fromRow || toCol !== d.fromCol) {
          handleSquareClick(toRow, toCol);
        } else {
          // Dropped on same square → deselect by clicking same square again
          handleSquareClick(toRow, toCol);
        }
      }
      // Dropped outside the board → deselect (click source again)
      else {
        handleSquareClick(d.fromRow, d.fromCol);
      }

      setDragging(null);
    };

    const onCancel = () => {
      const d = draggingRef.current;
      if (d) handleSquareClick(d.fromRow, d.fromCol); // deselect
      setDragging(null);
    };

    window.addEventListener('pointermove', onMove,  { passive: true });
    window.addEventListener('pointerup',   onUp);
    window.addEventListener('pointercancel', onCancel);

    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup',   onUp);
      window.removeEventListener('pointercancel', onCancel);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!dragging, handleSquareClick]);
  // Note: we use !!dragging (a boolean) so the effect only re-runs when
  // dragging starts/stops, not on every cursor move.

  // ── Start drag ────────────────────────────────────────────────────────────
  const startDrag = useCallback((row, col, piece, e) => {
    if (isViewingHistory) return;
    if (!piece) return;

    e.preventDefault();            // prevent text selection
    e.stopPropagation();

    const rect = e.currentTarget.getBoundingClientRect();

    setDragging({
      fromRow: row,
      fromCol: col,
      x: e.clientX,
      y: e.clientY,
      piece,
      squareSize: rect.width,
    });

    // Select the piece and compute valid-move dots
    handleSquareClick(row, col);
  }, [handleSquareClick, isViewingHistory]);

  return { dragging, startDrag };
};
