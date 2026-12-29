import type { PlacedDominoTile } from '@salon/shared';

const PIP_POSITIONS: Record<number, Array<[number, number]>> = {
  0: [],
  1: [[50, 50]],
  2: [[26, 26], [74, 74]],
  3: [[26, 26], [50, 50], [74, 74]],
  4: [[26, 26], [74, 26], [26, 74], [74, 74]],
  5: [[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]],
  6: [[26, 24], [74, 24], [26, 50], [74, 50], [26, 76], [74, 76]],
};

export function DominoHalfPips({ value }: { value: number }) {
  const dots = PIP_POSITIONS[value] ?? [];
  return (
    <svg viewBox="0 0 100 100" className="h-full w-full">
      {dots.map(([cx, cy], i) => (
        <circle key={i} cx={cx} cy={cy} r={10.5} fill="#18181b" />
      ))}
    </svg>
  );
}

export function DominoTileView({
  left,
  right,
  vertical = false,
  selected = false,
  highlight = false,
  disabled = false,
  onClick,
  size = 'md',
}: {
  left: number;
  right: number;
  vertical?: boolean;
  selected?: boolean;
  highlight?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  size?: 'sm' | 'md';
}) {
  const dim =
    size === 'sm'
      ? vertical
        ? 'h-14 w-7 flex-col'
        : 'h-7 w-14 flex-row'
      : vertical
      ? 'h-20 w-10 flex-col'
      : 'h-11 w-[5.5rem] flex-row';

  const base = `inline-flex shrink-0 items-center justify-center rounded-lg border-2 bg-[#fdfbf7] shadow-sm transition ${dim} ${
    selected
      ? 'border-[var(--accent)] -translate-y-1 shadow-md ring-2 ring-[var(--accent)]/40'
      : highlight
      ? 'border-emerald-500'
      : 'border-zinc-700'
  } ${disabled ? 'opacity-45' : onClick ? 'hover:brightness-95 active:scale-95 cursor-pointer' : ''}`;

  const content = (
    <>
      <span className={vertical ? 'h-1/2 w-full p-0.5' : 'h-full w-1/2 p-0.5'}>
        <DominoHalfPips value={left} />
      </span>
      <span
        className={
          vertical ? 'h-[1.5px] w-4/5 bg-zinc-400' : 'h-4/5 w-[1.5px] bg-zinc-400'
        }
      />
      <span className={vertical ? 'h-1/2 w-full p-0.5' : 'h-full w-1/2 p-0.5'}>
        <DominoHalfPips value={right} />
      </span>
    </>
  );

  if (onClick) {
    return (
      <button type="button" disabled={disabled} onClick={onClick} className={base}>
        {content}
      </button>
    );
  }
  return <div className={base}>{content}</div>;
}

interface DominoBoardProps {
  board: PlacedDominoTile[];
  openLeft: number | null;
  openRight: number | null;
}

export function DominoBoard({ board, openLeft, openRight }: DominoBoardProps) {
  if (board.length === 0) {
    return (
      <div className="card-salon flex min-h-[120px] items-center justify-center p-6 text-center text-sm text-[var(--text-muted)]">
        Mesa vacía. Coloca la primera ficha para empezar.
      </div>
    );
  }

  // Serpiente en filas de 5 para lectura cómoda en vertical móvil
  const chunkSize = 5;
  const rows: PlacedDominoTile[][] = [];
  for (let i = 0; i < board.length; i += chunkSize) {
    rows.push(board.slice(i, i + chunkSize));
  }

  return (
    <div className="card-salon p-4 space-y-3 bg-emerald-950/15 dark:bg-emerald-950/35">
      <div className="flex items-center justify-between text-xs font-semibold">
        <span className="rounded-full bg-[var(--surface)] px-2.5 py-0.5 border border-[var(--border)]">
          Izq: <strong className="font-mono text-[var(--accent)]">{openLeft}</strong>
        </span>
        <span className="text-[var(--text-muted)]">{board.length} fichas</span>
        <span className="rounded-full bg-[var(--surface)] px-2.5 py-0.5 border border-[var(--border)]">
          Der: <strong className="font-mono text-[var(--accent)]">{openRight}</strong>
        </span>
      </div>

      <div className="space-y-2.5">
        {rows.map((row, rowIdx) => {
          const reversed = rowIdx % 2 === 1;
          const displayRow = reversed ? [...row].reverse() : row;
          return (
            <div
              key={rowIdx}
              className={`flex flex-wrap items-center gap-1.5 ${
                reversed ? 'justify-end' : 'justify-start'
              }`}
            >
              {displayRow.map((tile) => (
                <DominoTileView
                  key={tile.id}
                  left={reversed ? tile.right : tile.left}
                  right={reversed ? tile.left : tile.right}
                  vertical={tile.isDouble}
                  size="sm"
                />
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}
