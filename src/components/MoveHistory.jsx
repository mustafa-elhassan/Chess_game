/**
 * MoveHistory.jsx
 * Sidebar move history matching the design reference:
 * – "MOVE HISTORY" header
 * – # | White | Black table
 * – Current/highlighted move cells have indigo background
 * – Click a cell to navigate to that position
 * – Auto-scroll to active entry
 */

import { useEffect, useRef } from 'react';

const MoveHistory = ({
  moveHistory,
  highlightedMoveIndex = -1,
  onMoveClick,
  isViewingHistory,
}) => {
  const listRef  = useRef(null);
  const activeRef = useRef(null);

  // Group into pairs
  const pairs = [];
  for (let i = 0; i < moveHistory.length; i += 2) {
    pairs.push({
      num:      Math.floor(i / 2) + 1,
      white:    moveHistory[i],
      whiteIdx: i,
      black:    moveHistory[i + 1] || null,
      blackIdx: i + 1,
    });
  }

  // Scroll active entry into view
  useEffect(() => {
    if (activeRef.current) {
      activeRef.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    } else if (!isViewingHistory && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [highlightedMoveIndex, moveHistory.length, isViewingHistory]);

  const handleClick = (flatIdx) => {
    // navigateToMove(i) shows state after i moves; clicking move at flatIdx → show after flatIdx+1
    onMoveClick?.(flatIdx + 1);
  };

  return (
    <div className="flex flex-col h-full">
      {/* Section header */}
      <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3">
        Move History
      </h3>

      {moveHistory.length === 0 ? (
        <div className="flex-1 flex items-center justify-center">
          <p className="text-gray-600 text-xs italic">No moves yet</p>
        </div>
      ) : (
        <div ref={listRef} className="flex-1 overflow-y-auto">
          {/* Column headers */}
          <div className="grid grid-cols-[2.5rem_1fr_1fr] text-xs text-gray-500 font-bold uppercase tracking-wider mb-1 px-1">
            <span>#</span>
            <span>White</span>
            <span>Black</span>
          </div>

          {pairs.map(({ num, white, whiteIdx, black, blackIdx }) => {
            const whiteActive = whiteIdx === highlightedMoveIndex;
            const blackActive = black && blackIdx === highlightedMoveIndex;
            const rowRef = whiteActive || blackActive ? activeRef : null;

            return (
              <div
                key={num}
                ref={rowRef}
                className="grid grid-cols-[2.5rem_1fr_1fr] text-xs mb-0.5"
              >
                {/* Move number */}
                <span className="text-gray-600 font-mono py-1 px-1 self-center">
                  {num}.
                </span>

                {/* White move cell */}
                <button
                  onClick={() => handleClick(whiteIdx)}
                  className={`
                    font-mono font-semibold text-left py-1 px-2 rounded transition-colors
                    ${whiteActive
                      ? 'bg-indigo-600/80 text-white'
                      : white?.notation?.includes('#')
                        ? 'text-red-400 hover:bg-white/5'
                        : white?.notation?.includes('+')
                          ? 'text-amber-400 hover:bg-white/5'
                          : 'text-gray-200 hover:bg-white/5'
                    }
                  `}
                >
                  {white?.notation}
                </button>

                {/* Black move cell */}
                {black ? (
                  <button
                    onClick={() => handleClick(blackIdx)}
                    className={`
                      font-mono font-semibold text-left py-1 px-2 rounded transition-colors
                      ${blackActive
                        ? 'bg-indigo-600/80 text-white'
                        : black?.notation?.includes('#')
                          ? 'text-red-400 hover:bg-white/5'
                          : black?.notation?.includes('+')
                            ? 'text-amber-400 hover:bg-white/5'
                            : 'text-gray-400 hover:bg-white/5'
                      }
                    `}
                  >
                    {black?.notation}
                  </button>
                ) : (
                  <span />
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default MoveHistory;
