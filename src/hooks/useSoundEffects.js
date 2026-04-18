/**
 * useSoundEffects.js
 * All chess sounds via Web Audio API — no external files needed.
 * Mute state persisted in localStorage.
 */

import { useRef, useCallback, useState } from 'react';

const getCtx = (() => {
  let ctx = null;
  return () => {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  };
})();

/** Play a single tone: freq(Hz), duration(s), wave type, volume, start delay(s) */
const tone = (freq, duration, type = 'sine', volume = 0.18, delay = 0) => {
  try {
    const ctx  = getCtx();
    const osc  = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime + delay);
    gain.gain.setValueAtTime(volume, ctx.currentTime + delay);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + delay + duration);
    osc.start(ctx.currentTime + delay);
    osc.stop(ctx.currentTime + delay + duration + 0.01);
  } catch (_) { /* ignore AudioContext errors in locked browsers */ }
};

export const useSoundEffects = () => {
  const [isMuted, setIsMuted] = useState(
    () => localStorage.getItem('chess-muted') === 'true'
  );
  const mutedRef = useRef(isMuted);
  mutedRef.current = isMuted;

  const toggleMute = useCallback(() => {
    setIsMuted(m => {
      const next = !m;
      mutedRef.current = next;
      localStorage.setItem('chess-muted', String(next));
      return next;
    });
  }, []);

  const play = useCallback((fn) => {
    if (!mutedRef.current) fn();
  }, []);

  /* ── Individual sounds ─────────────────────────────────────────────────── */

  const playMove = useCallback(() => play(() => {
    tone(800, 0.06, 'square', 0.12);
  }), [play]);

  const playCapture = useCallback(() => play(() => {
    tone(220, 0.08, 'sawtooth', 0.22);
    tone(160, 0.12, 'sawtooth', 0.16, 0.06);
  }), [play]);

  const playCheck = useCallback(() => play(() => {
    tone(660, 0.12, 'sine', 0.20);
    tone(550, 0.14, 'sine', 0.18, 0.13);
  }), [play]);

  /** Dramatic descending fanfare — LOUDER than all other sounds */
  const playCheckmate = useCallback(() => play(() => {
    tone(988, 0.15, 'square', 0.45);          // B5  — loud attack
    tone(784, 0.15, 'square', 0.42, 0.15);   // G5
    tone(659, 0.15, 'square', 0.40, 0.30);   // E5
    tone(523, 0.20, 'square', 0.38, 0.45);   // C5
    tone(392, 0.40, 'sine',   0.35, 0.65);   // G4 — deep resonance
    tone(262, 0.60, 'sine',   0.30, 0.85);   // C4 — final low
  }), [play]);

  /** Softer end-game sound for stalemate / timeout */
  const playGameEnd = useCallback(() => play(() => {
    tone(784, 0.12, 'sine', 0.18);
    tone(659, 0.12, 'sine', 0.16, 0.14);
    tone(523, 0.22, 'sine', 0.18, 0.28);
  }), [play]);

  const playGameStart = useCallback(() => play(() => {
    tone(523, 0.10, 'sine', 0.16);
    tone(659, 0.10, 'sine', 0.16, 0.12);
    tone(784, 0.16, 'sine', 0.16, 0.24);
  }), [play]);

  const playCastle = useCallback(() => play(() => {
    tone(600, 0.06, 'square', 0.12);
    tone(750, 0.08, 'square', 0.12, 0.07);
  }), [play]);

  const playPromotion = useCallback(() => play(() => {
    tone(523,  0.08, 'sine', 0.18);
    tone(784,  0.08, 'sine', 0.18, 0.09);
    tone(1047, 0.18, 'sine', 0.18, 0.18);
  }), [play]);

  return {
    isMuted, toggleMute,
    playMove, playCapture, playCheck,
    playCheckmate, playGameEnd, playGameStart,
    playCastle, playPromotion,
  };
};
