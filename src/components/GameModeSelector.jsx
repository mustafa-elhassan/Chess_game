/**
 * GameModeSelector.jsx
 * Compact game-setup panel: mode (PvP / vs AI) + difficulty + AI color chooser.
 * Shown before the first move; hides once gameplay starts.
 */

const DIFFICULTIES = [
  { id: 'easy',   label: 'Easy',   title: 'Depth 4 — Beginner friendly'  },
  { id: 'medium', label: 'Medium', title: 'Depth 10 — Balanced challenge' },
  { id: 'hard',   label: 'Hard',   title: 'Depth 16 — Competitive play'  },
];

const SegBtn = ({ active, onClick, children, title, id }) => (
  <button
    id={id}
    onClick={onClick}
    title={title}
    className={`
      flex-1 px-3 py-1.5 rounded-lg text-xs font-bold border
      transition-all duration-150 active:scale-95
      ${active
        ? 'bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-900/30'
        : 'bg-white/5 border-white/10 text-gray-400 hover:text-white hover:bg-white/10'
      }
    `}
  >
    {children}
  </button>
);

const Label = ({ children }) => (
  <span className="text-xs text-gray-600 font-semibold uppercase tracking-wider w-10 flex-shrink-0">
    {children}
  </span>
);

const GameModeSelector = ({
  gameMode, difficulty, aiColor,
  onModeChange, onDifficultyChange, onAiColorChange,
  engineReady,
}) => {
  const isAI = gameMode === 'pvai';

  return (
    <div
      className="flex flex-col gap-1.5 w-full px-4 py-3 rounded-xl border border-white/6 bg-white/2"
      style={{ maxWidth: 'min(560px, 90vw)' }}
    >
      {/* Mode row */}
      <div className="flex items-center gap-2">
        <Label>Mode</Label>
        <div className="flex gap-1 flex-1">
          <SegBtn
            id="mode-pvp"
            active={gameMode === 'pvp'}
            onClick={() => onModeChange('pvp')}
          >
            👥 Player vs Player
          </SegBtn>
          <SegBtn
            id="mode-pvai"
            active={isAI}
            onClick={() => onModeChange('pvai')}
            title={engineReady ? 'Stockfish engine ready' : 'Loading Stockfish…'}
          >
            🤖 vs AI {isAI && !engineReady && '(loading…)'}
            {isAI && engineReady && '✓'}
          </SegBtn>
        </div>
      </div>

      {/* Difficulty row (AI mode only) */}
      {isAI && (
        <div className="flex items-center gap-2">
          <Label>Level</Label>
          <div className="flex gap-1 flex-1">
            {DIFFICULTIES.map(d => (
              <SegBtn
                key={d.id}
                id={`difficulty-${d.id}`}
                active={difficulty === d.id}
                onClick={() => onDifficultyChange(d.id)}
                title={d.title}
              >
                {d.label}
              </SegBtn>
            ))}
          </div>
        </div>
      )}

      {/* AI color row (AI mode only) */}
      {isAI && (
        <div className="flex items-center gap-2">
          <Label>Play</Label>
          <div className="flex gap-1 flex-1">
            <SegBtn
              id="ai-play-white"
              active={aiColor === 'black'}
              onClick={() => onAiColorChange('black')}
              title="You play White, AI plays Black"
            >
              ⬜ as White
            </SegBtn>
            <SegBtn
              id="ai-play-black"
              active={aiColor === 'white'}
              onClick={() => onAiColorChange('white')}
              title="You play Black, AI plays White"
            >
              ⬛ as Black
            </SegBtn>
          </div>
        </div>
      )}
    </div>
  );
};

export default GameModeSelector;
