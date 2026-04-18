/**
 * useChessTimer.js
 * Manages two independent countdown clocks (white & black).
 * The active side's clock ticks; the other is frozen.
 * When a side reaches 0, onTimeout(color) is called once.
 */

import { useState, useEffect, useRef, useCallback } from 'react';

export const useChessTimer = ({ initialSeconds, activeSide, running, onTimeout }) => {
  const [whiteTime, setWhiteTime] = useState(initialSeconds);
  const [blackTime, setBlackTime] = useState(initialSeconds);
  const timedOutRef = useRef(false);
  const intervalRef = useRef(null);

  // Reset when initialSeconds changes (new game / time-control change)
  const reset = useCallback((secs) => {
    timedOutRef.current = false;
    setWhiteTime(secs ?? initialSeconds);
    setBlackTime(secs ?? initialSeconds);
  }, [initialSeconds]);

  useEffect(() => {
    clearInterval(intervalRef.current);

    if (!running) return;

    intervalRef.current = setInterval(() => {
      if (activeSide === 'white') {
        setWhiteTime(prev => {
          if (prev <= 1) {
            clearInterval(intervalRef.current);
            if (!timedOutRef.current) {
              timedOutRef.current = true;
              onTimeout?.('white');
            }
            return 0;
          }
          return prev - 1;
        });
      } else {
        setBlackTime(prev => {
          if (prev <= 1) {
            clearInterval(intervalRef.current);
            if (!timedOutRef.current) {
              timedOutRef.current = true;
              onTimeout?.('black');
            }
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);

    return () => clearInterval(intervalRef.current);
  }, [running, activeSide, onTimeout]);

  return { whiteTime, blackTime, reset };
};

/** Format seconds → "MM:SS" */
export const formatTime = (secs) => {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};
