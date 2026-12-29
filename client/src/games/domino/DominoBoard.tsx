import { useEffect, useMemo, useRef } from 'react';
import { computeDominoSnakeLayout, type PlacedDominoTile } from '@salon/shared';

const PIP_POSITIONS: Record<number, Array<[number, number]>> = {
  0: [],
  1: [[50, 50]],
  2: [[26, 26], [74, 74]],
  3: [[26, 26], [50, 50], [74, 74]],
  4: [[26, 26], [74, 26], [26, 74], [74, 74]],
  5: [[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]],
  6: [[26, 24], [74, 24], [26, 50], [74, 50], [26, 76], [74, 76]],
};

export function DominoHalfPips({ value, color = '#1c1917' }: { value: number; color?: string }) {
  const dots = PIP_POSITIONS[value] ?? [];
  return (
    <svg viewBox="0 0 100 100" className="h-full w-full">
      {dots.map(([cx, cy], i) => (
        <circle key={i} cx={cx} cy={cy} r={10.8} fill={color} />
      ))}
    </svg>
  );
}

function SvgPips({
  value,
  x,
  y,
  size,
}: {
  value: number;
  x: number;
  y: number;
  size: number;
}) {
  const dots = PIP_POSITIONS[value] ?? [];
  const r = size * 0.105;
  return (
    <g>
      {dots.map(([px, py], i) => {
        const cx = x + (px / 100) * size;
        const cy = y + (py / 100) * size;
        return (
          <g key={i}>
            <circle cx={cx} cy={cy + 0.45} r={r} fill="rgba(255,255,255,0.65)" />
            <circle cx={cx} cy={cy} r={r} fill="#1f1c19" />
          </g>
        );
      })}
    </g>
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
      ? 'h-[5.25rem] w-[2.65rem] flex-col'
      : 'h-[2.65rem] w-[5.25rem] flex-row';

  const base = `relative inline-flex shrink-0 items-center justify-center rounded-lg border-2 transition ${dim} ${
    selected
      ? 'border-[var(--accent)] -translate-y-1.5 shadow-[0_8px_16px_rgba(0,0,0,0.35)] ring-2 ring-[var(--accent)]/50'
      : highlight
      ? 'border-emerald-500 shadow-[0_4px_10px_rgba(16,185,129,0.28)]'
      : 'border-[#57493a] shadow-[0_3px_6px_rgba(0,0,0,0.26)]'
  } ${disabled ? 'opacity-45' : onClick ? 'hover:-translate-y-0.5 hover:brightness-[1.03] active:scale-95 cursor-pointer' : ''}`;

  const style = {
    background: 'linear-gradient(155deg, #fffdf8 0%, #f4ecd9 62%, #dfd3ba 100%)',
  };

  const content = (
    <>
      <span className={vertical ? 'h-1/2 w-full p-0.5' : 'h-full w-1/2 p-0.5'}>
        <DominoHalfPips value={left} />
      </span>
      <span className="relative flex shrink-0 items-center justify-center">
        <span
          className={
            vertical
              ? 'block h-[1.5px] w-7 bg-[#9a7b4f]/80'
              : 'block h-7 w-[1.5px] bg-[#9a7b4f]/80'
          }
        />
        <span
          className="absolute h-1.5 w-1.5 rounded-full border border-[#6e5128]"
          style={{
            background: 'radial-gradient(circle at 35% 30%, #fef08a, #b4842c)',
          }}
        />
      </span>
      <span className={vertical ? 'h-1/2 w-full p-0.5' : 'h-full w-1/2 p-0.5'}>
        <DominoHalfPips value={right} />
      </span>
    </>
  );

  if (onClick) {
    return (
      <button type="button" disabled={disabled} onClick={onClick} className={base} style={style}>
        {content}
      </button>
    );
  }
  return (
    <div className={base} style={style}>
      {content}
    </div>
  );
}

interface DominoBoardProps {
  board: PlacedDominoTile[];
  openLeft: number | null;
  openRight: number | null;
  canPlayLeft?: boolean;
  canPlayRight?: boolean;
  onSelectEnd?: (side: 'left' | 'right') => void;
}

export function DominoBoard({
  board,
  openLeft,
  openRight,
  canPlayLeft = false,
  canPlayRight = false,
  onSelectEnd,
}: DominoBoardProps) {
  const prevIdsRef = useRef<Set<string>>(new Set());
  const newestIdRef = useRef<string | null>(null);

  const layout = useMemo(() => computeDominoSnakeLayout(board), [board]);

  const newestId = (() => {
    const prev = prevIdsRef.current;
    const added = board.find((t) => !prev.has(t.id));
    if (added) {
      newestIdRef.current = added.id;
    } else if (board.length === 0) {
      newestIdRef.current = null;
    } else if (!newestIdRef.current) {
      newestIdRef.current = board[board.length - 1]!.id;
    }
    return newestIdRef.current;
  })();

  useEffect(() => {
    prevIdsRef.current = new Set(board.map((t) => t.id));
  }, [board]);

  return (
    <div
      className="rounded-2xl p-2 sm:p-3 shadow-2xl select-none"
      style={{
        background: 'linear-gradient(145deg, #5a3420 0%, #3d2215 55%, #26140c 100%)',
        boxShadow: '0 18px 36px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.14)',
      }}
    >
      <div
        className="rounded-xl p-3 space-y-2.5 overflow-hidden"
        style={{
          background: 'radial-gradient(ellipse at 50% 45%, #196b4d 0%, #0f4c36 62%, #082f21 100%)',
          boxShadow: 'inset 0 0 28px rgba(0,0,0,0.52), 0 0 0 1.5px rgba(212,166,74,0.55)',
        }}
      >
        {/* Cabecera de extremos abiertos */}
        <div className="flex items-center justify-between gap-2 text-xs font-semibold text-emerald-50">
          <div className="flex items-center gap-1.5 rounded-full bg-black/30 px-2.5 py-1 border border-white/15">
            <span className="text-emerald-200/90">Izq</span>
            {openLeft !== null ? (
              <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-[#faf4e6] p-[1px] shadow-sm">
                <DominoHalfPips value={openLeft} />
              </span>
            ) : (
              <span className="font-mono">—</span>
            )}
          </div>

          <span className="rounded-full bg-black/25 px-2.5 py-0.5 text-[11px] font-medium text-emerald-100/80 border border-white/10">
            {board.length} {board.length === 1 ? 'ficha' : 'fichas'}
          </span>

          <div className="flex items-center gap-1.5 rounded-full bg-black/30 px-2.5 py-1 border border-white/15">
            <span className="text-emerald-200/90">Der</span>
            {openRight !== null ? (
              <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-[#faf4e6] p-[1px] shadow-sm">
                <DominoHalfPips value={openRight} />
              </span>
            ) : (
              <span className="font-mono">—</span>
            )}
          </div>
        </div>

        {board.length === 0 ? (
          <div className="flex min-h-[140px] items-center justify-center rounded-xl border border-dashed border-emerald-200/30 bg-black/15 p-6 text-center text-sm text-emerald-50/85">
            Mesa lista. Coloca la primera ficha para abrir la partida.
          </div>
        ) : (
          <svg
            viewBox={layout.viewBox}
            className="block h-auto w-full max-h-[55dvh]"
            role="img"
            aria-label={`Mesa de dominó con ${board.length} fichas`}
          >
            <defs>
              <linearGradient id="domino-ivory" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#fffdf8" />
                <stop offset="60%" stopColor="#f4ecd9" />
                <stop offset="100%" stopColor="#ded2b7" />
              </linearGradient>
              <radialGradient id="domino-brass" cx="35%" cy="30%" r="75%">
                <stop offset="0%" stopColor="#fef08a" />
                <stop offset="55%" stopColor="#d4a64a" />
                <stop offset="100%" stopColor="#855b16" />
              </radialGradient>
            </defs>

            {/* Ranura interactiva izquierda */}
            {canPlayLeft && onSelectEnd && (
              <g
                onClick={() => onSelectEnd('left')}
                className="cursor-pointer"
                role="button"
                aria-label="Colocar ficha a la izquierda"
              >
                <rect
                  x={layout.leftSlot.cx - layout.leftSlot.w / 2}
                  y={layout.leftSlot.cy - layout.leftSlot.h / 2}
                  width={layout.leftSlot.w}
                  height={layout.leftSlot.h}
                  rx={6}
                  fill="rgba(250, 204, 21, 0.22)"
                  stroke="#facc15"
                  strokeWidth={2.2}
                  strokeDasharray="5 3"
                />
                <text
                  x={layout.leftSlot.cx}
                  y={layout.leftSlot.cy + 4}
                  fontSize={10}
                  fontWeight={800}
                  textAnchor="middle"
                  fill="#fef08a"
                >
                  IZQ
                </text>
              </g>
            )}

            {/* Ranura interactiva derecha */}
            {canPlayRight && onSelectEnd && (
              <g
                onClick={() => onSelectEnd('right')}
                className="cursor-pointer"
                role="button"
                aria-label="Colocar ficha a la derecha"
              >
                <rect
                  x={layout.rightSlot.cx - layout.rightSlot.w / 2}
                  y={layout.rightSlot.cy - layout.rightSlot.h / 2}
                  width={layout.rightSlot.w}
                  height={layout.rightSlot.h}
                  rx={6}
                  fill="rgba(250, 204, 21, 0.22)"
                  stroke="#facc15"
                  strokeWidth={2.2}
                  strokeDasharray="5 3"
                />
                <text
                  x={layout.rightSlot.cx}
                  y={layout.rightSlot.cy + 4}
                  fontSize={10}
                  fontWeight={800}
                  textAnchor="middle"
                  fill="#fef08a"
                >
                  DER
                </text>
              </g>
            )}

            {/* Serpiente continua de fichas */}
            {layout.tiles.map((rect) => {
              const x = rect.cx - rect.w / 2;
              const y = rect.cy - rect.h / 2;
              const isNewest = rect.tile.id === newestId;
              const half = 34;

              return (
                <g key={rect.tile.id}>
                  {/* Sombra 3D sobre el tapete */}
                  <rect
                    x={x + 2}
                    y={y + 3}
                    width={rect.w}
                    height={rect.h}
                    rx={5.5}
                    fill="rgba(0,0,0,0.42)"
                  />
                  {/* Halo cálido para la última ficha jugada */}
                  {isNewest && (
                    <rect
                      x={x - 2.2}
                      y={y - 2.2}
                      width={rect.w + 4.4}
                      height={rect.h + 4.4}
                      rx={7.5}
                      fill="none"
                      stroke="#facc15"
                      strokeWidth={2.4}
                    />
                  )}
                  {/* Cuerpo de marfil */}
                  <rect
                    x={x}
                    y={y}
                    width={rect.w}
                    height={rect.h}
                    rx={5.5}
                    fill="url(#domino-ivory)"
                    stroke="#3b2f24"
                    strokeWidth={1.6}
                  />
                  {/* Línea divisoria y remache de latón */}
                  {rect.vertical ? (
                    <>
                      <line
                        x1={x + 4}
                        y1={rect.cy}
                        x2={x + rect.w - 4}
                        y2={rect.cy}
                        stroke="#9a7b4f"
                        strokeWidth={1.4}
                      />
                      <SvgPips value={rect.firstPip} x={x} y={y} size={half} />
                      <SvgPips value={rect.secondPip} x={x} y={y + half} size={half} />
                    </>
                  ) : (
                    <>
                      <line
                        x1={rect.cx}
                        y1={y + 4}
                        x2={rect.cx}
                        y2={y + rect.h - 4}
                        stroke="#9a7b4f"
                        strokeWidth={1.4}
                      />
                      <SvgPips value={rect.firstPip} x={x} y={y} size={half} />
                      <SvgPips value={rect.secondPip} x={x + half} y={y} size={half} />
                    </>
                  )}
                  <circle
                    cx={rect.cx}
                    cy={rect.cy}
                    r={2.4}
                    fill="url(#domino-brass)"
                    stroke="#6e5128"
                    strokeWidth={0.6}
                  />
                </g>
              );
            })}
          </svg>
        )}
      </div>
    </div>
  );
}
