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

const AI_DELAYS   = { easy: 450, medium: 650, hard: 950 };

// UCI promo char → internal piece type
const UCI_PROMO = { q: PIECES.QUEEN, r: PIECES.ROOK, b: PIECES.BISHOP, n: PIECES.KNIGHT };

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
  // ── Board & game state ───────────────────────────────────────────────────────
  const [board,            setBoard]            = useState(getInitialBoard());
  const [currentPlayer,    setCurrentPlayer]    = useState(COLORS.WHITE);
  const [selectedSquare,   setSelectedSquare]   = useState(null);
  const [validMoves,       setValidMoves]       = useState([]);
  const [gameStatus,       setGameStatus]       = useState(STATUS.PLAYING);
  const [moveHistory,      setMoveHistory]      = useState([]);
  const [capturedPieces,   setCapturedPieces]   = useState({ white: [], black: [] });
  const [enPassantTarget,  setEnPassantTarget]  = useState(null);
  const [castlingRights,   setCastlingRights]   = useState(INITIAL_CASTLING);
  const [lastMove,         setLastMove]         = useState(null);
  const [promotionPending, setPromotionPending] = useState(null);
  const [undoStack,        setUndoStack]        = useState([]);
  const [flipped,          setFlipped]          = useState(false);
  const [autoFlip,         setAutoFlip]         = useState(true);
  const [timeoutWinner,    setTimeoutWinner]    = useState(null);
  const [selectedTimeControl, setSelectedTimeControl] = useState(300);
  const [timerRunning,     setTimerRunning]     = useState(false);

  // ── AI state ─────────────────────────────────────────────────────────────────
  const [gameMode,      setGameModeState]   = useState('pvp');   // 'pvp' | 'pvai'
  const [aiColor,       setAiColor]         = useState(COLORS.BLACK);
  const [difficulty,    setDifficulty]      = useState('medium');
  const [isAIThinking,  setIsAIThinking]    = useState(false);

  // Ref to prevent the AI-trigger effect from re-firing for same turn
  const aiThinkingRef = useRef(false);

  const isGameOver = (
    gameStatus === STATUS.CHECKMATE ||
    gameStatus === STATUS.STALEMATE ||
    gameStatus === STATUS.TIMEOUT
  );

  // ── Sound effects ─────────────────────────────────────────────────────────────
  const {
    isMuted, toggleMute,
    playMove, playCapture, playCheck,
    playCheckmate, playGameEnd, playGameStart,
    playCastle, playPromotion,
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
    initialSeconds: selectedTimeControl ?? 0,
    activeSide: currentPlayer,
    running: timerRunning && !!selectedTimeControl && !isGameOver,
    onTimeout: handleTimeout,
  });

  const changeTimeControl = useCallback((secs) => {
    setSelectedTimeControl(secs);
    resetTimer(secs ?? 0);
  }, [resetTimer]);

  // ── Stockfish ─────────────────────────────────────────────────────────────────
  const { getBestMove, engineReady } = useStockfish();

  // ─────────────────────────────────────────────────────────────────────────────
  // GAME MODE CHANGE
  // When switching to AI mode: orient board from human's perspective; disable auto-flip.
  // When switching to PvP: restore auto-flip.
  // ─────────────────────────────────────────────────────────────────────────────
  const changeGameMode = useCallback((mode) => {
    setGameModeState(mode);
    if (mode === 'pvai') {
      setAutoFlip(false);
      // Will be set to correct orientation after aiColor is known — see changeAiColor
    } else {
      setAutoFlip(true);
    }
  }, []);

  const changeAiColor = useCallback((color) => {
    setAiColor(color);
    // Human plays opposite of aiColor
    const humanColor = color === COLORS.BLACK ? COLORS.WHITE : COLORS.BLACK;
    setFlipped(humanColor === COLORS.BLACK);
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

  // ─────────────────────────────────────────────────────────────────────────────
  // SNAPSHOT BUILDER  (extracted helper)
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
  // Shared by handleSquareClick → promo path, and AI move handler.
  // All arguments should be computed from the closure values of the caller.
  // ─────────────────────────────────────────────────────────────────────────────
  const commitMove = useCallback((params) => {
    const {
      newBoard, from, to,
      piece, captured, isCapture, isCastle, isEP,
      newRights, newEP,
      promoType,                 // null | PIECES.QUEEN | ...
      originBoard,               // board snapshot used for notation
      originCapturedPieces,      // capturedPieces at time of move
      originMoveHistory,         // moveHistory at time of move
      originTimerRunning,
      originGameStatus,
      originLastMove,
      originCurrentPlayer,       // the player who made the move
      originEnPassantTarget,
      snapshot,                  // full state snapshot for undo
    } = params;

    const nextPlayer   = opponent(originCurrentPlayer);
    const newGameState = { enPassantTarget: newEP, castlingRights: newRights };
    const newStatus    = getGameStatus(newBoard, nextPlayer, newGameState);
    const inCheck      = newStatus === STATUS.CHECK || newStatus === STATUS.CHECKMATE;

    // ── Sounds ──────────────────────────────────────────────────────────────────
    if      (newStatus === STATUS.CHECKMATE) playCheckmate();
    else if (newStatus === STATUS.STALEMATE) playGameEnd();
    else if (inCheck)                        playCheck();
    else if (isCastle)                       playCastle();
    else if (captured || isEP)               playCapture();
    else if (promoType)                      playPromotion();
    else                                     playMove();

    // ── Captured pieces update ───────────────────────────────────────────────────
    if (captured) {
      setCapturedPieces(prev => ({
        ...prev,
        [originCurrentPlayer]: [...prev[originCurrentPlayer], captured],
      }));
    }

    // ── Move notation ────────────────────────────────────────────────────────────
    const notation = buildMoveNotation(
      piece, from, to, isCapture, isCastle, inCheck,
      newStatus === STATUS.CHECKMATE, isEP, promoType
    );

    // ── Timer start on first move ────────────────────────────────────────────────
    if (!originTimerRunning && selectedTimeControl) setTimerRunning(true);

    // ── State commit ─────────────────────────────────────────────────────────────
    setUndoStack(prev => [...prev, snapshot]);
    setMoveHistory(prev => [...prev, { notation, color: originCurrentPlayer }]);
    setBoard(newBoard);
    setCurrentPlayer(nextPlayer);
    setGameStatus(newStatus);
    setCastlingRights(newRights);
    setEnPassantTarget(newEP);
    setSelectedSquare(null);
    setValidMoves([]);
    setLastMove({ from, to });

    if (autoFlip && gameMode === 'pvp') setFlipped(nextPlayer === COLORS.BLACK);
    // In AI mode, the board stays locked to the human's perspective (autoFlip is false).
  }, [
    selectedTimeControl, autoFlip, gameMode,
    playCheckmate, playGameEnd, playCheck, playCastle, playCapture, playPromotion, playMove,
  ]);

  // ─────────────────────────────────────────────────────────────────────────────
  // HUMAN SQUARE CLICK
  // ─────────────────────────────────────────────────────────────────────────────
  const handleSquareClick = useCallback((row, col) => {
    if (isGameOver) return;
    if (promotionPending) return;
    if (isAIThinking) return;
    if (gameMode === 'pvai' && currentPlayer === aiColor) return;

    const piece = board[row][col];

    // ── No selection yet: select own piece ───────────────────────────────────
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

    // ── Compute move details ──────────────────────────────────────────────────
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

    // ── Castling rights ────────────────────────────────────────────────────────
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

    // ── Promotion: show modal ─────────────────────────────────────────────────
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

    // ── Commit non-promotion move ──────────────────────────────────────────────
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
    isGameOver, promotionPending, isAIThinking, gameMode, aiColor,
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

    // Rebuild snapshot from the state AT PROMOTION TIME
    // (the snapshot before the pawn's move was already pushed in handleSquareClick)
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
      snapshot: null,  // snapshot already pushed in handleSquareClick; don't double-push
    });

    setPromotionPending(null);
    if (autoFlip && gameMode === 'pvp') setFlipped(opponent(color) === COLORS.BLACK);
  }, [
    promotionPending, capturedPieces, moveHistory, timerRunning,
    gameStatus, lastMove, autoFlip, gameMode, commitMove,
  ]);

  // ─────────────────────────────────────────────────────────────────────────────
  // AI TRIGGER EFFECT
  // Fires when currentPlayer switches to aiColor AND game mode is 'pvai'.
  // Defines doAIMove inline to capture fresh closure values (valid because
  // human cannot alter board state while it is the AI's turn).
  // ─────────────────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (gameMode !== 'pvai')              return;
    if (currentPlayer !== aiColor)        return;
    if (isGameOver)                       return;
    if (aiThinkingRef.current)            return;  // prevent double-trigger
    if (promotionPending)                 return;

    aiThinkingRef.current = true;
    setIsAIThinking(true);

    const fullMove = Math.floor(moveHistory.length / 2) + 1;
    const fen = boardToFEN(board, currentPlayer, castlingRights, enPassantTarget, fullMove);
    const delay = AI_DELAYS[difficulty] ?? 650;

    // Closure values captured here are fresh at effect-run time and guaranteed
    // stable during AI's turn (no human can change them).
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

      // Use the frozen closure board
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

      newBoard[toRow][toCol]   = newBoard[fromRow][fromCol];
      newBoard[fromRow][fromCol] = null;
      if (isCastle) applyCastle(newBoard, curPlayer, toCol);

      // ── Promotion (AI always promotes to queen unless specified) ────────────
      const promoRow  = curPlayer === COLORS.WHITE ? 0 : 7;
      const isPromo   = piece.type === PIECES.PAWN && toRow === promoRow;
      const promoType = isPromo ? (UCI_PROMO[promo] || PIECES.QUEEN) : null;
      if (isPromo && promoType) {
        newBoard[toRow][toCol] = { type: promoType, color: curPlayer };
      }

      // ── Castling rights update ─────────────────────────────────────────────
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

      // ── Game status ────────────────────────────────────────────────────────
      const nextPlayer = opponent(curPlayer);
      const newStatus  = getGameStatus(newBoard, nextPlayer, { enPassantTarget: newEP, castlingRights: newRights });
      const inCheck    = newStatus === STATUS.CHECK || newStatus === STATUS.CHECKMATE;

      // ── Sounds ────────────────────────────────────────────────────────────
      if      (newStatus === STATUS.CHECKMATE) playCheckmate();
      else if (newStatus === STATUS.STALEMATE) playGameEnd();
      else if (inCheck)                        playCheck();
      else if (isCastle)                       playCastle();
      else if (captured || isEP)               playCapture();
      else if (promoType)                      playPromotion();
      else                                     playMove();

      // ── Update captured pieces ─────────────────────────────────────────────
      if (captured) {
        setCapturedPieces(prev => ({
          ...prev, [curPlayer]: [...prev[curPlayer], captured],
        }));
      }

      // ── Notation ──────────────────────────────────────────────────────────
      const notation = buildMoveNotation(
        piece, from, to, isCapture, isCastle, inCheck,
        newStatus === STATUS.CHECKMATE, isEP, promoType
      );

      // ── Timer start ───────────────────────────────────────────────────────
      if (!snapAtTrigger.timerRunning && selectedTimeControl) setTimerRunning(true);

      // ── Commit state ──────────────────────────────────────────────────────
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
      // Board stays locked to human's perspective in AI mode
    };

    const timerId = setTimeout(() => getBestMove(fen, difficulty, doAIMove), delay);

    return () => {
      cancelled = true;
      clearTimeout(timerId);
      // Note: we do NOT reset aiThinkingRef or isAIThinking here because
      // if the effect is cancelled due to a real state change (e.g., new game),
      // those resets should come from restartGame or the new effect's cleanup.
    };
  }, [
    // Trigger conditions ─ fine to include board/castlingRights since:
    // • Human can't change them while it's AI's turn.
    // • They're in the closure for building the snapshot and FEN.
    currentPlayer, gameMode, aiColor, isGameOver, promotionPending, difficulty,
    board, castlingRights, enPassantTarget, moveHistory, capturedPieces,
    lastMove, timerRunning, gameStatus, selectedTimeControl,
    getBestMove,
    playCheckmate, playGameEnd, playCheck, playCastle, playCapture, playPromotion, playMove,
  ]);

  // ─────────────────────────────────────────────────────────────────────────────
  // UNDO MOVE
  // In AI mode: if undoing would restore the AI's turn, undo one more move so the
  // human is always the active player after an undo.
  // ─────────────────────────────────────────────────────────────────────────────
  const undoMove = useCallback(() => {
    if (isAIThinking) return;  // block undo while AI is thinking
    if (undoStack.length === 0) return;

    let stack = [...undoStack];
    let prev  = stack.pop();

    // If restoring this snapshot would put us on the AI's turn, skip one more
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

    if (autoFlip && gameMode === 'pvp') setFlipped(prev.currentPlayer === COLORS.BLACK);
  }, [undoStack, autoFlip, isAIThinking, gameMode, aiColor]);

  // ─────────────────────────────────────────────────────────────────────────────
  // RESTART GAME
  // ─────────────────────────────────────────────────────────────────────────────
  const restartGame = useCallback(() => {
    aiThinkingRef.current = false;
    setIsAIThinking(false);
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
    resetTimer(selectedTimeControl ?? 0);
    playGameStart();

    // In AI mode: orient board so human is at bottom
    if (gameMode === 'pvai') {
      const humanIsBlack = aiColor === COLORS.WHITE;
      setFlipped(humanIsBlack);
      setAutoFlip(false);
    } else {
      setFlipped(false);
      setAutoFlip(true);
    }
  }, [selectedTimeControl, resetTimer, playGameStart, gameMode, aiColor]);

  // ─────────────────────────────────────────────────────────────────────────────
  // EXPOSE
  // ─────────────────────────────────────────────────────────────────────────────
  return {
    // Board / game
    board, currentPlayer, selectedSquare, validMoves,
    gameStatus, moveHistory, capturedPieces, lastMove,
    promotionPending, flipped, autoFlip, timeoutWinner,
    // Timer
    whiteTime, blackTime, timerRunning, selectedTimeControl, changeTimeControl,
    // Sound
    isMuted, toggleMute,
    // AI
    gameMode, aiColor, difficulty, isAIThinking, engineReady,
    changeGameMode, changeAiColor,
    setDifficulty,
    // Undo
    canUndo: undoStack.length > 0 && !isAIThinking,
    // Actions
    handleSquareClick, handlePromotion, undoMove,
    restartGame, flipBoard, toggleAutoFlip,
  };
};
