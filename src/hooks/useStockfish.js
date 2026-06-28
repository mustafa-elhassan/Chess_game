/**
 * useStockfish.js
 * Wraps a Stockfish 10 Web Worker (loaded from jsDelivr CDN via importScripts).
 * Falls back to a local /public/stockfish.js if available.
 *
 * UCI flow per move:
 *   → ucinewgame
 *   → position fen <FEN>
 *   → go depth <N>
 *   ← bestmove <uci-move> ponder ...
 */

import { useEffect, useRef, useCallback, useState } from 'react';

// Stockfish 10 – pure JS, ~500 KB, works as importScripts target
const STOCKFISH_CDN = 'https://cdn.jsdelivr.net/npm/stockfish.js@10.0.2/stockfish.js';

const DEPTHS = {
  easy:     4,
  medium:   10,
  hard:     16,
  advanced: 20,
};

const createWorker = () => {
  // Prefer a local file (placed in /public/stockfish.js) for offline support,
  // otherwise load from CDN via a same-origin blob worker.
  try {
    const blob = new Blob(
      [`
        try { importScripts('/stockfish.js'); }
        catch (e) { importScripts(${JSON.stringify(STOCKFISH_CDN)}); }
      `],
      { type: 'application/javascript' }
    );
    return new Worker(URL.createObjectURL(blob));
  } catch (err) {
    console.warn('[Stockfish] Could not create worker:', err);
    return null;
  }
};

export const useStockfish = () => {
  const workerRef   = useRef(null);
  const callbackRef = useRef(null);        // pending bestmove callback
  const [engineReady, setEngineReady] = useState(false);

  useEffect(() => {
    const worker = createWorker();
    if (!worker) return;

    workerRef.current = worker;

    worker.onmessage = (e) => {
      const line = typeof e.data === 'string' ? e.data : '';

      if (line === 'uciok' || line.includes('uciok')) {
        setEngineReady(true);
      }

      if (line.startsWith('bestmove')) {
        const parts = line.split(' ');
        const move  = parts[1] ?? '(none)';
        if (callbackRef.current) {
          callbackRef.current(move === '0000' ? '(none)' : move);
          callbackRef.current = null;
        }
      }
    };

    worker.onerror = (err) => {
      console.warn('[Stockfish] Worker error:', err.message);
    };

    worker.postMessage('uci');
    worker.postMessage('isready');

    return () => {
      worker.terminate();
      workerRef.current = null;
      callbackRef.current = null;
    };
  }, []);

  /**
   * Ask Stockfish to find the best move for `fen` at the given `difficulty`.
   * Calls `onMove(uciString)` when done. Stable ref — safe in effect deps.
   */
  const getBestMove = useCallback((fen, difficulty, onMove) => {
    const worker = workerRef.current;
    if (!worker) {
      onMove?.('(none)');
      return;
    }

    callbackRef.current = onMove;
    const depth = DEPTHS[difficulty] ?? DEPTHS.medium;

    worker.postMessage('ucinewgame');
    worker.postMessage(`position fen ${fen}`);
    worker.postMessage(`go depth ${depth}`);
  }, []);

  return { getBestMove, engineReady };
};
