/**
 * MoveHistory.jsx
 * Scrollable move history in two-column algebraic notation.
 */

const MoveHistory = ({ moveHistory }) => {
  // Group moves into pairs: [{ white, black }]
  const pairs = [];
  for (let i = 0; i < moveHistory.length; i += 2) {
    pairs.push({
      num:   Math.floor(i / 2) + 1,
      white: moveHistory[i],
      black: moveHistory[i + 1] || null,
    });
  }

  return (
    <div className="flex flex-col h-full">
      <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-2 px-1">
        Move History
      </h3>

      {moveHistory.length === 0 ? (
        <div className="flex-1 flex items-center justify-center">
          <p className="text-gray-600 text-xs italic">No moves yet</p>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto pr-1">
          {/* Header */}
          <div className="grid grid-cols-[2rem_1fr_1fr] text-xs text-gray-500 font-semibold mb-1 px-1">
            <span>#</span>
            <span>White</span>
            <span>Black</span>
          </div>

          {pairs.map(({ num, white, black }) => (
            <div
              key={num}
              className="move-entry grid grid-cols-[2rem_1fr_1fr] text-xs py-0.5 px-1 rounded hover:bg-white/5 transition-colors"
            >
              <span className="text-gray-600 font-mono">{num}.</span>
              <span className={`font-mono font-medium ${
                white?.notation?.includes('+') ? 'text-amber-400' :
                white?.notation?.includes('#') ? 'text-red-400' : 'text-gray-200'
              }`}>
                {white?.notation}
              </span>
              <span className={`font-mono font-medium ${
                black?.notation?.includes('+') ? 'text-amber-400' :
                black?.notation?.includes('#') ? 'text-red-400' : 'text-gray-400'
              }`}>
                {black?.notation ?? ''}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default MoveHistory;
