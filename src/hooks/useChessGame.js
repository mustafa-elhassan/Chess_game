/**
 * useChessGame.js ─ Central game-state hook
 *
 * Features:
 *  • Full move validation + legal-move highlighting
 *  • Undo with full state snapshots (undoes 2 at once in AI mode)
 *  • Auto-flip board after each move (PvP) or locked to human's side (AI mode)
 *  • Chess timer (3 / 5 / 10 min or untimed)
 *  • Sound effects (Web Audio API)
 *  • Material tracking (capturedPieces)
 *  • Player vs AI via Stockfish (easy/medium/hard)
 *  • AI thinking indicator + blocked human interaction while AI thinks
 *  • AI last-move highlight (amber pulse, 2.5 s auto-clear)
 *  • Move history navigation (viewingIndex, navigateToMove, prevMove, nextMove)
 *  • Full game-state persistence via localStorage
 */

import { useState, useCallback, useEffect, useRef } from 'react';
import { getInitialBoard, cloneBoard, toAlgebraic, PIECES, COLORS, opponent } from '../utils/boardSetup';
import { getValidMoves }             from '../utils/moveValidation';
import { getGameStatus, STATUS }     from '../utils/gameStatus';
import { boardToFEN, uciToCoords }   from '../utils/fen';
import { useChessTimer }             from './useChessTimer';
import { useSoundEffects }           from './useSoundEffects';
import { useStockfish }              from './useStockfish';

// ─── Constants ─────────────────────────────────────────────────────────────────
const INITIAL_CASTLING = {
  white: { kingSide: true, queenSide: true },
  black: { kingSide: true, queenSide: true },
};

const AI_DELAYS   = { easy: 450, medium: 650, hard: 950, advanced: 1300 };
const AI_HIGHLIGHT_MS = 2500;

// UCI promo char → internal piece type
const UCI_PROMO = { q: PIECES.QUEEN, r: PIECES.ROOK, b: PIECES.BISHOP, n: PIECES.KNIGHT };

// ─── Persistence ────────────────────────────────────────────────────────────────
const STORAGE_KEY = 'chess_game_v2';

function tryLoadSaved() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

// ─── Helpers ────────────────────────────────────────────────────────────────────
const buildMoveNotation = (piece, from, to, isCapture, isCastle, isCheck, isCheckmate, isEP, promoType) => {
  if (isCastle) return to[1] === 6 ? 'O-O' : 'O-O-O';
  const syms   = { king: 'K', queen: 'Q', rook: 'R', bishop: 'B', knight: 'N', pawn: '' };
  const sym    = syms[piece.type] || '';
  const dest   = toAlgebraic(to[0], to[1]);
  const cap    = isCapture || isEP ? 'x' : '';
  const file   = piece.type === PIECES.PAWN && (isCapture || isEP)
    ? String.fromCharCode(97 + from[1]) : '';
  const promo  = promoType ? `=${syms[promoType] || ''}` : '';
  const check  = isCheckmate ? '#' : isCheck ? '+' : '';
  return `${sym}${file}${cap}${dest}${promo}${check}`;
};

const applyCastle = (board, color, toCol) => {
  const row = color === COLORS.WHITE ? 7 : 0;
  if (toCol === 6) { board[row][5] = board[row][7]; board[row][7] = null; }
  if (toCol === 2) { board[row][3] = board[row][0]; board[row][0] = null; }
};

// ─── Hook ───────────────────────────────────────────────────────────────────────
export const useChessGame = () => {

  // ── Load persisted state once on mount ───────────────────────────────────────
  const savedRef         = useRef(null);
  const savedLoadedRef   = useRef(false);
  if (!savedLoadedRef.current) {
    savedLoadedRef.current = true;
    savedRef.current = tryLoadSaved();
  }
  const saved = savedRef.current;

  // ── Board & game state (lazy-init from localStorage) ─────────────────────────
  const [board,            setBoard]            = useState(() => saved?.board          ?? getInitialBoard());
  const [currentPlayer,    setCurrentPlayer]    = useState(() => saved?.currentPlayer  ?? COLORS.WHITE);
  const [selectedSquare,   setSelectedSquare]   = useState(null);
  const [validMoves,       setValidMoves]       = useState([]);
  const [gameStatus,       setGameStatus]       = useState(() => saved?.gameStatus     ?? STATUS.PLAYING);
  const [moveHistory,      setMoveHistory]      = useState(() => saved?.moveHistory    ?? []);
  const [capturedPieces,   setCapturedPieces]   = useState(() => saved?.capturedPieces ?? { white: [], black: [] });
  const [enPassantTarget,  setEnPassantTarget]  = useState(() => saved?.enPassantTarget ?? null);
  const [castlingRights,   setCastlingRights]   = useState(() => saved?.castlingRights ?? INITIAL_CASTLING);
  const [lastMove,         setLastMove]         = useState(() => saved?.lastMove       ?? null);
  const [promotionPending, setPromotionPending] = useState(null);
  const [undoStack,        setUndoStack]        = useState(() => saved?.undoStack      ?? []);
  const [flipped,          setFlipped]          = useState(() => saved?.flipped        ?? false);
  const [autoFlip,         setAutoFlip]         = useState(() => saved?.autoFlip       ?? true);
  const [timeoutWinner,    setTimeoutWinner]    = useState(() => saved?.timeoutWinner  ?? null);
  const [selectedTimeControl, setSelectedTimeControl] = useState(() => saved?.selectedTimeControl ?? 300);
  const [timerRunning,     setTimerRunning]     = useState(() => saved?.timerRunning   ?? false);
  // gameStarted: blocks AI from moving until user explicitly clicks "Start Game".
  // When AI is White (goes first) and no moves played yet, stays false until
  // the user is ready — gives unlimited time to configure settings.
  const [gameStarted, setGameStarted] = useState(() => {
    if (!saved) return true; // fresh app, default aiColor=BLACK, no issue
    const aiGoesFirst = saved.aiColor === COLORS.WHITE && !saved.moveHistory?.length;
    if (aiGoesFirst) return false; // wait for user to press Start Game
    return saved.gameStarted ?? true;
  });

  // ── AI state ──────────────────────────────────────────────────────────────────
  const [gameMode,      setGameModeState]   = useState(() => saved?.gameMode   ?? 'pvp');
  const [aiColor,       setAiColor]         = useState(() => saved?.aiColor    ?? COLORS.BLACK);
  const [difficulty,    setDifficulty]      = useState(() => saved?.difficulty ?? 'medium');
  const [isAIThinking,  setIsAIThinking]    = useState(false);
  const [aiLastMove,    setAiLastMove]      = useState(null); // { from, to }

  // ── Move history navigation ───────────────────────────────────────────────────
  // null = live; integer i = viewing undoStack[i] (state after i moves)
  const [viewingIndex, setViewingIndex] = useState(null);

  // ── Refs ──────────────────────────────────────────────────────────────────────
  const aiThinkingRef      = useRef(false);
  const aiLastMoveTimerRef = useRef(null);
  const startupDelayRef    = useRef(null); // tracks the 1-s AI-first delay timer

  const isGameOver = (
    gameStatus === STATUS.CHECKMATE ||
    gameStatus === STATUS.STALEMATE ||
    gameStatus === STATUS.TIMEOUT
  );

  const isViewingHistory = viewingIndex !== null;

  // ── Derived display state (board/lastMove shown may come from a snapshot) ─────
  const displayedBoard         = isViewingHistory ? (undoStack[viewingIndex]?.board       ?? board)    : board;
  const displayedLastMove      = isViewingHistory ? (undoStack[viewingIndex]?.lastMove    ?? null)     : lastMove;
  const displayedCurrentPlayer = isViewingHistory ? (undoStack[viewingIndex]?.currentPlayer ?? currentPlayer) : currentPlayer;
  // Which move index (0-based in moveHistory) is highlighted
  // viewingIndex i means we've played i moves → highlight move[i-1]
  // live → highlight last
  const highlightedMoveIndex = isViewingHistory
    ? viewingIndex - 1   // -1 when at initial position (no move highlighted)
    : moveHistory.length - 1;

  // ── Sound effects ─────────────────────────────────────────────────────────────
  const {
    isMuted, toggleMute,
    isVoiceMuted, toggleVoiceMute,
    playMove, playCapture, playCheck,
    playCheckmate, playGameEnd, playGameStart,
    playCastle, playPromotion, playAIWin,
  } = useSoundEffects();

  // ── Timeout callback ──────────────────────────────────────────────────────────
  const handleTimeout = useCallback((loserColor) => {
    setGameStatus(STATUS.TIMEOUT);
    setTimerRunning(false);
    setTimeoutWinner(opponent(loserColor));
    playGameEnd();
  }, [playGameEnd]);

  // ── Chess timer ───────────────────────────────────────────────────────────────
  const { whiteTime, blackTime, reset: resetTimer } = useChessTimer({
    initialSeconds:  selectedTimeControl ?? 0,
    savedWhiteTime:  saved?.whiteTime,
    savedBlackTime:  saved?.blackTime,
    activeSide:      currentPlayer,
    running:         timerRunning && !!selectedTimeControl && !isGameOver,
    onTimeout:       handleTimeout,
  });

  const changeTimeControl = useCallback((secs) => {
    setSelectedTimeControl(secs);
    resetTimer(secs ?? 0);
  }, [resetTimer]);

  // ── Stockfish ─────────────────────────────────────────────────────────────────
  const { getBestMove, engineReady } = useStockfish();

  // ── Persistence effect ────────────────────────────────────────────────────────
  // Save state to localStorage whenever key values change (but not while reviewing history)
  useEffect(() => {
    if (isViewingHistory) return;
    try {
      const state = {
        board, currentPlayer, moveHistory, castlingRights,
        enPassantTarget, capturedPieces, lastMove, gameStatus,
        undoStack, gameMode, aiColor, difficulty, selectedTimeControl,
        flipped, autoFlip, timeoutWinner, timerRunning,
        whiteTime, blackTime, gameStarted,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.warn('[Persistence] Failed to save game state:', err);
    }
  }, [
    board, currentPlayer, moveHistory, castlingRights, enPassantTarget,
    capturedPieces, lastMove, gameStatus, undoStack, gameMode, aiColor,
    difficulty, selectedTimeControl, flipped, autoFlip, timeoutWinner,
    timerRunning, whiteTime, blackTime, gameStarted, isViewingHistory,
  ]);

  // ─────────────────────────────────────────────────────────────────────────────
  // GAME MODE CHANGE
  // ─────────────────────────────────────────────────────────────────────────────
  const changeGameMode = useCallback((mode) => {
    setGameModeState(mode);
    // Cancel any pending AI-first delay, reset ready state
    if (startupDelayRef.current) clearTimeout(startupDelayRef.current);
    setGameStarted(true); // mode switch resets the gate
    if (mode === 'pvai') {
      setAutoFlip(false);
    } else {
      setAutoFlip(true);
    }
  }, []);

  const changeAiColor = useCallback((color) => {
    setAiColor(color);
    if (startupDelayRef.current) clearTimeout(startupDelayRef.current);
    const humanColor = color === COLORS.BLACK ? COLORS.WHITE : COLORS.BLACK;
    setFlipped(humanColor === COLORS.BLACK);
    if (color === COLORS.WHITE) {
      // AI plays White and goes first — wait for user to press "Start Game"
      setGameStarted(false);
    } else {
      setGameStarted(true); // Human is White, AI responds after human moves
    }
  }, []);

  // ─────────────────────────────────────────────────────────────────────────────
  // TOGGLE AUTO-FLIP
  // ─────────────────────────────────────────────────────────────────────────────
  const toggleAutoFlip = useCallback(() => {
    setAutoFlip(prev => !prev);
    if (!autoFlip) setFlipped(currentPlayer === COLORS.BLACK);
  }, [autoFlip, currentPlayer]);

  const flipBoard = useCallback(() => {
    setAutoFlip(false);
    setFlipped(f => !f);
  }, []);

  // ── Reactive auto-flip sync ───────────────────────────────────────────────────
  // Ensures the board always faces the active player in PvP mode,
  // even on initial load from localStorage or when autoFlip is toggled on.
  useEffect(() => {
    if (autoFlip && gameMode === 'pvp') {
      setFlipped(currentPlayer === COLORS.BLACK);
    }
  }, [autoFlip, gameMode, currentPlayer]);

  // ── Mount cleanup only ───────────────────────────────────────────────────────
  useEffect(() => {
    // On mount: if AI plays White and no moves yet, keep gameStarted=false
    // so the user can configure settings and press "Start Game" when ready.
    // (No timer — user controls when game begins.)
    return () => { if (startupDelayRef.current) clearTimeout(startupDelayRef.current); };
  }, []); // mount only

  // Explicit "Start Game" action — called by the UI button when playing as Black
  const startGame = useCallback(() => {
    setGameStarted(true);
  }, []);

  // ─────────────────────────────────────────────────────────────────────────────
  // SNAPSHOT BUILDER
  // ─────────────────────────────────────────────────────────────────────────────
  const buildSnapshot = () => ({
    board:          cloneBoard(board),
    currentPlayer,
    enPassantTarget,
    castlingRights: { white: { ...castlingRights.white }, black: { ...castlingRights.black } },
    capturedPieces: { white: [...capturedPieces.white], black: [...capturedPieces.black] },
    gameStatus,
    moveHistory:    [...moveHistory],
    lastMove:       lastMove ? { from: [...lastMove.from], to: [...lastMove.to] } : null,
    timerRunning,
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // CORE MOVE COMMIT
  // ─────────────────────────────────────────────────────────────────────────────
  const commitMove = useCallback((params) => {
    const {
      newBoard, from, to,
      piece, captured, isCapture, isCastle, isEP,
      newRights, newEP,
      promoType,
      originBoard,
      originCapturedPieces,
      originMoveHistory,
      originTimerRunning,
      originGameStatus,
      originLastMove,
      originCurrentPlayer,
      originEnPassantTarget,
      snapshot,
    } = params;

    const nextPlayer   = opponent(originCurrentPlayer);
    const newGameState = { enPassantTarget: newEP, castlingRights: newRights };
    const newStatus    = getGameStatus(newBoard, nextPlayer, newGameState);
    const inCheck      = newStatus === STATUS.CHECK || newStatus === STATUS.CHECKMATE;

    // ── Sounds ─────────────────────────────────────────────────────────────────
    if      (newStatus === STATUS.CHECKMATE) playCheckmate();
    else if (newStatus === STATUS.STALEMATE) playGameEnd();
    else if (inCheck)                        playCheck();
    else if (isCastle)                       playCastle();
    else if (captured || isEP)               playCapture();
    else if (promoType)                      playPromotion();
    else                                     playMove();

    // ── Captured pieces ─────────────────────────────────────────────────────────
    if (captured) {
      setCapturedPieces(prev => ({
        ...prev,
        [originCurrentPlayer]: [...prev[originCurrentPlayer], captured],
      }));
    }

    // ── Move notation ───────────────────────────────────────────────────────────
    const notation = buildMoveNotation(
      piece, from, to, isCapture, isCastle, inCheck,
      newStatus === STATUS.CHECKMATE, isEP, promoType
    );

    // ── Timer start on first move ───────────────────────────────────────────────
    if (!originTimerRunning && selectedTimeControl) setTimerRunning(true);

    // ── State commit ────────────────────────────────────────────────────────────
    if (snapshot) setUndoStack(prev => [...prev, snapshot]);
    setMoveHistory(prev => [...prev, { notation, color: originCurrentPlayer }]);
    setBoard(newBoard);
    setCurrentPlayer(nextPlayer);
    setGameStatus(newStatus);
    setCastlingRights(newRights);
    setEnPassantTarget(newEP);
    setSelectedSquare(null);
    setValidMoves([]);
    setLastMove({ from, to });

    setViewingIndex(null); // Always return to live after any move

    // Clear AI highlight when human moves
    setAiLastMove(null);
    if (aiLastMoveTimerRef.current) clearTimeout(aiLastMoveTimerRef.current);

    if (autoFlip && gameMode === 'pvp') setFlipped(nextPlayer === COLORS.BLACK);
  }, [
    selectedTimeControl, autoFlip, gameMode,
    playCheckmate, playGameEnd, playCheck, playCastle, playCapture, playPromotion, playMove,
  ]);

  // ─────────────────────────────────────────────────────────────────────────────
  // HUMAN SQUARE CLICK
  // ─────────────────────────────────────────────────────────────────────────────
  const handleSquareClick = useCallback((row, col) => {
    if (isGameOver)       return;
    if (promotionPending) return;
    if (isAIThinking)     return;
    if (isViewingHistory) return; // Block interaction while reviewing history
    if (gameMode === 'pvai' && currentPlayer === aiColor) return;

    const piece = board[row][col];

    // No selection yet: select own piece
    if (!selectedSquare) {
      if (piece && piece.color === currentPlayer) {
        setSelectedSquare([row, col]);
        setValidMoves(getValidMoves(board, row, col, { enPassantTarget, castlingRights }));
      }
      return;
    }

    const [selRow, selCol] = selectedSquare;
    const selectedPiece = board[selRow][selCol];

    if (selRow === row && selCol === col) { setSelectedSquare(null); setValidMoves([]); return; }

    if (piece && piece.color === currentPlayer) {
      setSelectedSquare([row, col]);
      setValidMoves(getValidMoves(board, row, col, { enPassantTarget, castlingRights }));
      return;
    }

    const isLegal = validMoves.some(([r, c]) => r === row && c === col);
    if (!isLegal) { setSelectedSquare(null); setValidMoves([]); return; }

    // ── Compute move details ────────────────────────────────────────────────────
    const snapshot   = buildSnapshot();
    const newBoard   = cloneBoard(board);
    const from       = [selRow, selCol];
    const to         = [row, col];

    const isCapture  = !!newBoard[row][col];
    const isCastle   = selectedPiece.type === PIECES.KING && Math.abs(col - selCol) === 2;
    const isEP       = selectedPiece.type === PIECES.PAWN
                    && enPassantTarget
                    && row === enPassantTarget[0] && col === enPassantTarget[1];

    let captured = newBoard[row][col];
    if (isEP) { captured = newBoard[selRow][col]; newBoard[selRow][col] = null; }

    newBoard[row][col]       = newBoard[selRow][selCol];
    newBoard[selRow][selCol] = null;
    if (isCastle) applyCastle(newBoard, currentPlayer, col);

    // ── Castling rights ─────────────────────────────────────────────────────────
    const newRights = { white: { ...castlingRights.white }, black: { ...castlingRights.black } };
    if (selectedPiece.type === PIECES.KING) {
      newRights[currentPlayer].kingSide = false; newRights[currentPlayer].queenSide = false;
    }
    if (selectedPiece.type === PIECES.ROOK) {
      const backRow = currentPlayer === COLORS.WHITE ? 7 : 0;
      if (selRow === backRow && selCol === 7) newRights[currentPlayer].kingSide  = false;
      if (selRow === backRow && selCol === 0) newRights[currentPlayer].queenSide = false;
    }
    if (captured?.type === PIECES.ROOK) {
      const opp = opponent(currentPlayer); const oppBack = opp === COLORS.WHITE ? 7 : 0;
      if (row === oppBack && col === 7) newRights[opp].kingSide  = false;
      if (row === oppBack && col === 0) newRights[opp].queenSide = false;
    }

    const newEP = (selectedPiece.type === PIECES.PAWN && Math.abs(row - selRow) === 2)
      ? [(selRow + row) / 2, col] : null;

    // ── Promotion: show modal ───────────────────────────────────────────────────
    const promoRow = currentPlayer === COLORS.WHITE ? 0 : 7;
    if (selectedPiece.type === PIECES.PAWN && row === promoRow) {
      setUndoStack(prev => [...prev, snapshot]);
      setBoard(newBoard);
      setSelectedSquare(null); setValidMoves([]);
      setLastMove({ from, to });
      setPromotionPending({
        row, col, color: currentPlayer, from, to,
        board: newBoard, newRights, newEP,
        originCapture: captured,
        originIsEP: isEP,
      });
      playMove();
      return;
    }

    // ── Commit non-promotion move ───────────────────────────────────────────────
    commitMove({
      newBoard, from, to, piece: selectedPiece,
      captured, isCapture, isCastle, isEP,
      newRights, newEP, promoType: null,
      originBoard:           board,
      originCapturedPieces:  capturedPieces,
      originMoveHistory:     moveHistory,
      originTimerRunning:    timerRunning,
      originGameStatus:      gameStatus,
      originLastMove:        lastMove,
      originCurrentPlayer:   currentPlayer,
      originEnPassantTarget: enPassantTarget,
      snapshot,
    });
  }, [
    board, currentPlayer, selectedSquare, validMoves,
    isGameOver, promotionPending, isAIThinking, gameMode, aiColor, isViewingHistory,
    enPassantTarget, castlingRights, capturedPieces, moveHistory,
    timerRunning, gameStatus, lastMove, autoFlip,
    commitMove, buildSnapshot, playMove,
  ]);

  // ─────────────────────────────────────────────────────────────────────────────
  // PROMOTION CHOICE
  // ─────────────────────────────────────────────────────────────────────────────
  const handlePromotion = useCallback((pieceType) => {
    if (!promotionPending) return;
    const { row, col, color, from, to, board: pendingBoard, newRights, newEP,
            originCapture, originIsEP } = promotionPending;

    const newBoard = cloneBoard(pendingBoard);
    newBoard[row][col] = { type: pieceType, color };

    commitMove({
      newBoard, from, to,
      piece: { type: PIECES.PAWN, color },
      captured: originCapture,
      isCapture: !!originCapture,
      isCastle: false,
      isEP: originIsEP,
      newRights, newEP,
      promoType: pieceType,
      originBoard:           pendingBoard,
      originCapturedPieces:  capturedPieces,
      originMoveHistory:     moveHistory,
      originTimerRunning:    timerRunning,
      originGameStatus:      gameStatus,
      originLastMove:        lastMove,
      originCurrentPlayer:   color,
      originEnPassantTarget: newEP,
      snapshot: null,
    });

    setPromotionPending(null);
    if (autoFlip && gameMode === 'pvp') setFlipped(opponent(color) === COLORS.BLACK);
  }, [
    promotionPending, capturedPieces, moveHistory, timerRunning,
    gameStatus, lastMove, autoFlip, gameMode, commitMove,
  ]);

  // ─────────────────────────────────────────────────────────────────────────────
  // AI TRIGGER EFFECT
  // ─────────────────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (gameMode !== 'pvai')              return;
    if (currentPlayer !== aiColor)        return;
    if (isGameOver)                       return;
    if (aiThinkingRef.current)            return;
    if (promotionPending)                 return;
    if (isViewingHistory)                 return; // Don't think while user reviews history
    if (!gameStarted)                     return; // Wait for startup delay before AI's first move


    aiThinkingRef.current = true;
    setIsAIThinking(true);

    const fullMove = Math.floor(moveHistory.length / 2) + 1;
    const fen = boardToFEN(board, currentPlayer, castlingRights, enPassantTarget, fullMove);
    const delay = AI_DELAYS[difficulty] ?? 650;

    const snapAtTrigger = {
      board:          cloneBoard(board),
      currentPlayer,
      enPassantTarget,
      castlingRights: { white: { ...castlingRights.white }, black: { ...castlingRights.black } },
      capturedPieces: { white: [...capturedPieces.white], black: [...capturedPieces.black] },
      gameStatus,
      moveHistory:    [...moveHistory],
      lastMove:       lastMove ? { from: [...lastMove.from], to: [...lastMove.to] } : null,
      timerRunning,
    };

    let cancelled = false;

    const doAIMove = (uciMove) => {
      if (cancelled) return;
      aiThinkingRef.current = false;
      setIsAIThinking(false);

      if (!uciMove || uciMove === '(none)') return;

      const coords = uciToCoords(uciMove);
      if (!coords) return;
      const { fromRow, fromCol, toRow, toCol, promo } = coords;

      const currentBoard    = snapAtTrigger.board;
      const currentEP       = snapAtTrigger.enPassantTarget;
      const currentCastling = snapAtTrigger.castlingRights;
      const curPlayer       = snapAtTrigger.currentPlayer;

      const piece = currentBoard[fromRow][fromCol];
      if (!piece) return;

      const newBoard   = cloneBoard(currentBoard);
      const from       = [fromRow, fromCol];
      const to         = [toRow, toCol];

      const isCapture  = !!newBoard[toRow][toCol];
      const isCastle   = piece.type === PIECES.KING && Math.abs(toCol - fromCol) === 2;
      const isEP       = piece.type === PIECES.PAWN
                      && currentEP
                      && toRow === currentEP[0] && toCol === currentEP[1];

      let captured = newBoard[toRow][toCol];
      if (isEP) { captured = newBoard[fromRow][toCol]; newBoard[fromRow][toCol] = null; }

      newBoard[toRow][toCol]     = newBoard[fromRow][fromCol];
      newBoard[fromRow][fromCol] = null;
      if (isCastle) applyCastle(newBoard, curPlayer, toCol);

      const promoRow  = curPlayer === COLORS.WHITE ? 0 : 7;
      const isPromo   = piece.type === PIECES.PAWN && toRow === promoRow;
      const promoType = isPromo ? (UCI_PROMO[promo] || PIECES.QUEEN) : null;
      if (isPromo && promoType) {
        newBoard[toRow][toCol] = { type: promoType, color: curPlayer };
      }

      const newRights = {
        white: { ...currentCastling.white },
        black: { ...currentCastling.black },
      };
      if (piece.type === PIECES.KING) {
        newRights[curPlayer].kingSide = false; newRights[curPlayer].queenSide = false;
      }
      if (piece.type === PIECES.ROOK) {
        const backRow = curPlayer === COLORS.WHITE ? 7 : 0;
        if (fromRow === backRow && fromCol === 7) newRights[curPlayer].kingSide  = false;
        if (fromRow === backRow && fromCol === 0) newRights[curPlayer].queenSide = false;
      }
      if (captured?.type === PIECES.ROOK) {
        const opp = opponent(curPlayer); const oppBack = opp === COLORS.WHITE ? 7 : 0;
        if (toRow === oppBack && toCol === 7) newRights[opp].kingSide  = false;
        if (toRow === oppBack && toCol === 0) newRights[opp].queenSide = false;
      }

      const newEP = (piece.type === PIECES.PAWN && Math.abs(toRow - fromRow) === 2)
        ? [(fromRow + toRow) / 2, toCol] : null;

      const nextPlayer = opponent(curPlayer);
      const newStatus  = getGameStatus(newBoard, nextPlayer, { enPassantTarget: newEP, castlingRights: newRights });
      const inCheck    = newStatus === STATUS.CHECK || newStatus === STATUS.CHECKMATE;

      // ── Sounds ─────────────────────────────────────────────────────────────────
      if      (newStatus === STATUS.CHECKMATE) { playCheckmate(); playAIWin(); }
      else if (newStatus === STATUS.STALEMATE)   playGameEnd();
      else if (inCheck)                          playCheck();
      else if (isCastle)                         playCastle();
      else if (captured || isEP)                 playCapture();
      else if (promoType)                        playPromotion();
      else                                       playMove();

      if (captured) {
        setCapturedPieces(prev => ({
          ...prev, [curPlayer]: [...prev[curPlayer], captured],
        }));
      }

      const notation = buildMoveNotation(
        piece, from, to, isCapture, isCastle, inCheck,
        newStatus === STATUS.CHECKMATE, isEP, promoType
      );

      if (!snapAtTrigger.timerRunning && selectedTimeControl) setTimerRunning(true);

      // ── AI move highlight ───────────────────────────────────────────────────────
      if (aiLastMoveTimerRef.current) clearTimeout(aiLastMoveTimerRef.current);
      setAiLastMove({ from, to });
      aiLastMoveTimerRef.current = setTimeout(() => setAiLastMove(null), AI_HIGHLIGHT_MS);

      // ── Commit state ────────────────────────────────────────────────────────────
      setUndoStack(prev => [...prev, snapAtTrigger]);
      setMoveHistory(prev => [...prev, { notation, color: curPlayer }]);
      setBoard(newBoard);
      setCurrentPlayer(nextPlayer);
      setGameStatus(newStatus);
      setCastlingRights(newRights);
      setEnPassantTarget(newEP);
      setSelectedSquare(null);
      setValidMoves([]);
      setLastMove({ from, to });
      setViewingIndex(null); // Return to live after AI move
    };

    const timerId = setTimeout(() => getBestMove(fen, difficulty, doAIMove), delay);

    return () => {
      cancelled = true;
      clearTimeout(timerId);
    };
  }, [
    currentPlayer, gameMode, aiColor, isGameOver, promotionPending, difficulty,
    isViewingHistory, gameStarted,
    board, castlingRights, enPassantTarget, moveHistory, capturedPieces,
    lastMove, timerRunning, gameStatus, selectedTimeControl,
    getBestMove,
    playCheckmate, playGameEnd, playCheck, playCastle, playCapture, playPromotion, playMove,
  ]);

  // ─────────────────────────────────────────────────────────────────────────────
  // MOVE HISTORY NAVIGATION
  // ─────────────────────────────────────────────────────────────────────────────
  const navigateToMove = useCallback((idx) => {
    // idx: 0 = initial board (undoStack[0]), N = live
    const maxIdx = undoStack.length; // total moves played
    if (idx === null || idx >= maxIdx) {
      setViewingIndex(null);
    } else {
      setViewingIndex(Math.max(0, idx));
    }
    setSelectedSquare(null);
    setValidMoves([]);
  }, [undoStack.length]);

  const returnToLive = useCallback(() => {
    setViewingIndex(null);
    setSelectedSquare(null);
    setValidMoves([]);
  }, []);

  const prevMove = useCallback(() => {
    if (undoStack.length === 0) return;
    if (viewingIndex === null) {
      // Go back one from live
      setViewingIndex(undoStack.length - 1);
    } else if (viewingIndex > 0) {
      setViewingIndex(v => v - 1);
    }
    setSelectedSquare(null);
    setValidMoves([]);
  }, [viewingIndex, undoStack.length]);

  const nextMove = useCallback(() => {
    if (viewingIndex === null) return; // Already at live
    if (viewingIndex >= undoStack.length - 1) {
      // One step brings us back to live
      setViewingIndex(null);
    } else {
      setViewingIndex(v => v + 1);
    }
    setSelectedSquare(null);
    setValidMoves([]);
  }, [viewingIndex, undoStack.length]);

  // ─────────────────────────────────────────────────────────────────────────────
  // UNDO MOVE
  // ─────────────────────────────────────────────────────────────────────────────
  const undoMove = useCallback(() => {
    if (isAIThinking)          return;
    if (undoStack.length === 0) return;
    if (isViewingHistory)      return; // Block undo while reviewing

    let stack = [...undoStack];
    let prev  = stack.pop();

    if (gameMode === 'pvai' && prev.currentPlayer === aiColor && stack.length > 0) {
      prev = stack.pop();
    }

    setUndoStack(stack);
    setBoard(prev.board);
    setCurrentPlayer(prev.currentPlayer);
    setEnPassantTarget(prev.enPassantTarget);
    setCastlingRights(prev.castlingRights);
    setCapturedPieces(prev.capturedPieces);
    setGameStatus(prev.gameStatus);
    setMoveHistory(prev.moveHistory);
    setLastMove(prev.lastMove);
    setTimerRunning(prev.timerRunning);
    setTimeoutWinner(null);
    setSelectedSquare(null);
    setValidMoves([]);
    setPromotionPending(null);
    setViewingIndex(null);
    setAiLastMove(null);
    if (aiLastMoveTimerRef.current) clearTimeout(aiLastMoveTimerRef.current);

    if (autoFlip && gameMode === 'pvp') setFlipped(prev.currentPlayer === COLORS.BLACK);
  }, [undoStack, autoFlip, isAIThinking, gameMode, aiColor, isViewingHistory]);

  // ─────────────────────────────────────────────────────────────────────────────
  // RESTART GAME
  // ─────────────────────────────────────────────────────────────────────────────
  const restartGame = useCallback(() => {
    // Clear persistence
    try { localStorage.removeItem(STORAGE_KEY); } catch {}

    aiThinkingRef.current = false;
    setIsAIThinking(false);
    // Cancel any pending startup delay and reset initialized flag
    if (startupDelayRef.current) clearTimeout(startupDelayRef.current);
    setGameStarted(false);
    setBoard(getInitialBoard());
    setCurrentPlayer(COLORS.WHITE);
    setSelectedSquare(null);
    setValidMoves([]);
    setGameStatus(STATUS.PLAYING);
    setMoveHistory([]);
    setCapturedPieces({ white: [], black: [] });
    setEnPassantTarget(null);
    setCastlingRights(INITIAL_CASTLING);
    setLastMove(null);
    setPromotionPending(null);
    setTimerRunning(false);
    setTimeoutWinner(null);
    setUndoStack([]);
    setViewingIndex(null);
    setAiLastMove(null);
    if (aiLastMoveTimerRef.current) clearTimeout(aiLastMoveTimerRef.current);
    resetTimer(selectedTimeControl ?? 0);
    playGameStart();

    if (gameMode === 'pvai') {
      const humanIsBlack = aiColor === COLORS.WHITE;
      setFlipped(humanIsBlack);
      setAutoFlip(false);
      if (humanIsBlack) {
        // AI plays White and goes first — wait for user to press "Start Game"
        // gameStarted stays false (already set above)
      } else {
        setGameStarted(true); // Human is White, no gate needed
      }
    } else {
      setFlipped(false);
      setAutoFlip(true);
      setGameStarted(true); // PvP — no gate needed
    }
  }, [selectedTimeControl, resetTimer, playGameStart, gameMode, aiColor]);

  // ─────────────────────────────────────────────────────────────────────────────
  // CAN NAV
  // ─────────────────────────────────────────────────────────────────────────────
  const canGoBack = undoStack.length > 0 && (viewingIndex === null || viewingIndex > 0);
  const canGoForward = viewingIndex !== null;

  // ─────────────────────────────────────────────────────────────────────────────
  // EXPOSE
  // ─────────────────────────────────────────────────────────────────────────────
  return {
    // Board / game (display-aware)
    board:         displayedBoard,
    liveBoard:     board,
    currentPlayer: displayedCurrentPlayer,
    selectedSquare: isViewingHistory ? null : selectedSquare,
    validMoves:     isViewingHistory ? []   : validMoves,
    gameStatus,
    moveHistory,
    capturedPieces,
    lastMove:      displayedLastMove,
    aiLastMove,
    promotionPending,
    flipped,
    autoFlip,
    timeoutWinner,
    // Timer
    whiteTime, blackTime, timerRunning, selectedTimeControl, changeTimeControl,
    // Sound
    isMuted, toggleMute,
    isVoiceMuted, toggleVoiceMute,
    // AI
    gameMode, aiColor, difficulty, isAIThinking, engineReady,
    changeGameMode, changeAiColor,
    setDifficulty,
    // Undo
    canUndo: undoStack.length > 0 && !isAIThinking && !isViewingHistory,
    // History navigation
    viewingIndex,
    isViewingHistory,
    highlightedMoveIndex,
    canGoBack,
    canGoForward,
    navigateToMove,
    returnToLive,
    prevMove,
    nextMove,
    // Game init phase
    gameStarted,
    startGame,
    // Actions
    handleSquareClick, handlePromotion, undoMove,
    restartGame, flipBoard, toggleAutoFlip,
  };
};
