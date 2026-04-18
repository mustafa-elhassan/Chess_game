/**
 * PromotionModal.jsx
 * Overlay shown when a pawn reaches the back rank.
 * Lets the player choose which piece to promote to.
 */

import { PIECES, PIECE_UNICODE } from '../utils/boardSetup';

const CHOICES = [PIECES.QUEEN, PIECES.ROOK, PIECES.BISHOP, PIECES.KNIGHT];

const PromotionModal = ({ color, onChoose }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm">
      <div className="bg-[#16213e] border border-white/10 rounded-2xl p-6 shadow-2xl text-center">
        <h2 className="text-white font-bold text-lg mb-1">Pawn Promotion!</h2>
        <p className="text-gray-400 text-sm mb-5">Choose a piece to promote to</p>

        <div className="flex gap-4 justify-center">
          {CHOICES.map((type) => (
            <button
              key={type}
              onClick={() => onChoose(type)}
              className="
                flex flex-col items-center gap-1
                bg-white/5 hover:bg-white/15
                border border-white/10 hover:border-white/30
                rounded-xl p-3 transition-all duration-150
                hover:scale-110 active:scale-95
                cursor-pointer
              "
              title={type.charAt(0).toUpperCase() + type.slice(1)}
            >
              <span className="text-5xl leading-none">{PIECE_UNICODE[color][type]}</span>
              <span className="text-xs text-gray-400 capitalize">{type}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default PromotionModal;
