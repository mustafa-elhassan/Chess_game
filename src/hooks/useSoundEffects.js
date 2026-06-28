/**
 * useSoundEffects.js
 * All chess sounds via Web Audio API — no external files needed.
 * Mute state persisted in localStorage.
 *
 * Improvements:
 *  • ADSR-shaped sounds (attack/decay/sustain/release) for natural audio
 *  • Properly balanced volumes
 *  • AI voice via Web Speech API (separate mute flag)
 *  • AudioContext lazily created and resumed on first user gesture
 */

import { useRef, useCallback, useState } from 'react';

// ── Shared AudioContext (singleton) ───────────────────────────────────────────
const getCtx = (() => {
  let ctx = null;
  return () => {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    // Resume if suspended (browsers require a user-gesture before audio plays)
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  };
})();

// ── Core synthesis helpers ────────────────────────────────────────────────────

/**
 * Play a synthesized tone with a proper ADSR envelope.
 * @param {number} freq        Frequency in Hz
 * @param {number} duration    Total duration in seconds
 * @param {'sine'|'square'|'sawtooth'|'triangle'} type  Oscillator wave
 * @param {number} volume      Peak gain (0–1)
 * @param {number} delay       Start delay in seconds
 * @param {number} attack      Attack time in seconds
 * @param {number} release     Release time in seconds
 */
const tone = (
  freq, duration,
  type    = 'sine',
  volume  = 0.15,
  delay   = 0,
  attack  = 0.005,
  release = 0.07,
) => {
  try {
    const ctx  = getCtx();
    const t0   = ctx.currentTime + delay;

    const osc  = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);

    // ADSR: silence → attack peak → release to silence
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(volume, t0 + attack);
    gain.gain.setValueAtTime(volume * 0.7, t0 + attack + 0.02);
    gain.gain.linearRampToValueAtTime(0.0001, t0 + duration);

    osc.start(t0);
    osc.stop(t0 + duration + release + 0.02);
  } catch (_) { /* ignore locked-browser AudioContext errors */ }
};

/**
 * Play a short "clunk" percussion hit (white noise burst).
 * Used for piece movement texture.
 */
const click = (volume = 0.15, delay = 0) => {
  try {
    const ctx    = getCtx();
    const t0     = ctx.currentTime + delay;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 0.04, ctx.sampleRate);
    const data   = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1);

    const src    = ctx.createBufferSource();
    const gain   = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    src.buffer = buffer;
    filter.type = 'bandpass';
    filter.frequency.value = 1200;
    filter.Q.value = 0.8;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.04);
    src.start(t0);
  } catch (_) {}
};

// ── AI Voice (Web Speech API) ─────────────────────────────────────────────────
const AI_LINES = [
  "Checkmate. Well played — but the win is mine.",
  "Checkmate. Good game. Care for another?",
  "Checkmate. A worthy effort.",
  "Checkmate. That's the game.",
  "Checkmate. Nicely fought.",
];

/**
 * Pick the most natural-sounding voice the browser exposes.
 * Voices load asynchronously, so getVoices() can be empty on first call —
 * we cache the best pick and refresh it when the list becomes available.
 */
let cachedVoice = null;

// Higher score = more natural. Tuned for Windows (Edge/Chrome), then Google,
// then common high-quality system voices, falling back to any en-US voice.
const scoreVoice = (v) => {
  const n = `${v.name} ${v.voiceURI}`.toLowerCase();
  let s = 0;
  if (n.includes('natural'))                       s += 100; // MS "… Natural"
  if (n.includes('online'))                        s += 40;  // MS online neural
  if (n.includes('google'))                        s += 60;
  if (/(aria|jenny|guy|emma|brian|libby|sonia)/.test(n)) s += 25; // good MS voices
  if (/(samantha|alex|daniel|karen|moira)/.test(n))      s += 25; // good Apple voices
  if (v.lang && v.lang.toLowerCase().startsWith('en')) s += 10;
  if (v.lang === 'en-US' || v.lang === 'en-GB')    s += 5;
  if (v.localService === false)                    s += 8;   // cloud = usually nicer
  return s;
};

const pickVoice = () => {
  try {
    if (!window.speechSynthesis) return null;
    const voices = window.speechSynthesis.getVoices();
    if (!voices || voices.length === 0) return cachedVoice;
    cachedVoice = voices
      .filter(v => (v.lang || '').toLowerCase().startsWith('en'))
      .sort((a, b) => scoreVoice(b) - scoreVoice(a))[0] || voices[0];
    return cachedVoice;
  } catch (_) { return cachedVoice; }
};

// Warm the cache as soon as voices are ready.
if (typeof window !== 'undefined' && window.speechSynthesis) {
  pickVoice();
  window.speechSynthesis.addEventListener?.('voiceschanged', pickVoice);
}

const speakAI = (text, pitch = 0.95, rate = 0.95) => {
  try {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const utterance   = new SpeechSynthesisUtterance(text);
    const voice       = pickVoice();
    if (voice) utterance.voice = voice;
    utterance.pitch   = pitch;   // ~1.0 = natural; lower avoids the "chipmunk" tone
    utterance.rate    = rate;    // slightly slower reads calmer
    utterance.volume  = 0.9;
    window.speechSynthesis.speak(utterance);
  } catch (_) {}
};

// ── Hook ──────────────────────────────────────────────────────────────────────
export const useSoundEffects = () => {
  const [isMuted, setIsMuted] = useState(
    () => localStorage.getItem('chess-muted') === 'true'
  );
  const [isVoiceMuted, setIsVoiceMuted] = useState(
    () => localStorage.getItem('chess-voice-muted') === 'true'
  );

  // Refs so event closures always see current mute state
  const mutedRef      = useRef(isMuted);
  const voiceMutedRef = useRef(isVoiceMuted);
  mutedRef.current      = isMuted;
  voiceMutedRef.current = isVoiceMuted;

  // ── Mute controls ─────────────────────────────────────────────────────────
  const toggleMute = useCallback(() => {
    setIsMuted(m => {
      const next = !m;
      mutedRef.current = next;
      localStorage.setItem('chess-muted', String(next));
      return next;
    });
  }, []);

  const toggleVoiceMute = useCallback(() => {
    setIsVoiceMuted(v => {
      const next = !v;
      voiceMutedRef.current = next;
      localStorage.setItem('chess-voice-muted', String(next));
      return next;
    });
  }, []);

  // ── Guard: only play if not muted ─────────────────────────────────────────
  const play = useCallback((fn) => {
    if (!mutedRef.current) fn();
  }, []);

  // ── Sound effects ─────────────────────────────────────────────────────────

  /** Soft wooden piece-on-board thud */
  const playMove = useCallback(() => play(() => {
    click(0.18);                              // clunky texture
    tone(420, 0.12, 'sine', 0.08, 0.01);    // soft body resonance
  }), [play]);

  /** Louder impact for captures */
  const playCapture = useCallback(() => play(() => {
    click(0.30);
    tone(280, 0.10, 'triangle', 0.14, 0.01);
    tone(200, 0.14, 'triangle', 0.10, 0.07);
  }), [play]);

  /** Two-note alert for check */
  const playCheck = useCallback(() => play(() => {
    tone(880, 0.10, 'sine', 0.20);
    tone(660, 0.14, 'sine', 0.18, 0.12);
  }), [play]);

  /** Dramatic descending fanfare for checkmate */
  const playCheckmate = useCallback(() => play(() => {
    tone(1047, 0.14, 'square', 0.35);          // C6 loud attack
    tone(880,  0.14, 'square', 0.32, 0.15);    // A5
    tone(698,  0.14, 'square', 0.30, 0.30);    // F5
    tone(587,  0.18, 'square', 0.28, 0.45);    // D5
    tone(440,  0.38, 'sine',   0.26, 0.64);    // A4 sustain
    tone(262,  0.60, 'sine',   0.22, 0.90);    // C4 final deep note
  }), [play]);

  /** Softer end-game sound for stalemate/timeout */
  const playGameEnd = useCallback(() => play(() => {
    tone(784, 0.10, 'sine', 0.16);
    tone(659, 0.10, 'sine', 0.14, 0.12);
    tone(523, 0.20, 'sine', 0.16, 0.24);
  }), [play]);

  /** Ascending arpeggio for game start */
  const playGameStart = useCallback(() => play(() => {
    tone(523, 0.08, 'sine', 0.14);
    tone(659, 0.08, 'sine', 0.14, 0.10);
    tone(784, 0.08, 'sine', 0.14, 0.20);
    tone(1047, 0.14, 'sine', 0.14, 0.30);
  }), [play]);

  /** Two-tone clunk for castling */
  const playCastle = useCallback(() => play(() => {
    click(0.22);
    tone(500, 0.06, 'square', 0.10, 0.02);
    tone(650, 0.08, 'square', 0.10, 0.09);
  }), [play]);

  /** Ascending three-note arpeggio for pawn promotion */
  const playPromotion = useCallback(() => play(() => {
    tone(523,  0.08, 'sine', 0.18);
    tone(784,  0.08, 'sine', 0.18, 0.10);
    tone(1047, 0.20, 'sine', 0.20, 0.20);
  }), [play]);

  /** AI voice line on checkmate — fun and non-offensive */
  const playAIWin = useCallback(() => {
    if (voiceMutedRef.current) return;
    const line = AI_LINES[Math.floor(Math.random() * AI_LINES.length)];
    // Small delay so the checkmate fanfare plays first
    setTimeout(() => speakAI(line), 1200);
  }, []);

  return {
    isMuted, toggleMute,
    isVoiceMuted, toggleVoiceMute,
    playMove, playCapture, playCheck,
    playCheckmate, playGameEnd, playGameStart,
    playCastle, playPromotion, playAIWin,
  };
};
