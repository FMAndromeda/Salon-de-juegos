import { OCA_BOARD_CELLS, type OcaBoardCell, type OcaCellKind } from '@salon/shared';

const CELL_FILLS: Record<OcaCellKind, string> = {
  normal: '#fbf4e4',
  goose: '#fef08a',
  bridge: '#bfdbfe',
  inn: '#fed7aa',
  dice: '#ddd6fe',
  well: '#cbd5e1',
  labyrinth: '#fecaca',
  prison: '#94a3b8',
  skull: '#27272a',
  goal: '#86efac',
};

const CELL_ACCENTS: Record<OcaCellKind, string> = {
  normal: '#78716c',
  goose: '#b45309',
  bridge: '#1d4ed8',
  inn: '#c2410c',
  dice: '#6d28d9',
  well: '#334155',
  labyrinth: '#b91c1c',
  prison: '#1e293b',
  skull: '#f4f4f5',
  goal: '#15803d',
};

const SHORT_LABELS: Partial<Record<OcaCellKind, string>> = {
  goose: 'OCA',
  bridge: 'PUENTE',
  inn: 'POSADA',
  dice: 'DADOS',
  well: 'POZO',
  labyrinth: 'LABER.',
  prison: 'CÁRCEL',
  skull: '→ 1',
  goal: 'JARDÍN',
};

function OcaCellArtwork({ kind, cx, cy }: { kind: OcaCellKind; cx: number; cy: number }) {
  switch (kind) {
    case 'goose':
      return (
        <g transform={`translate(${cx}, ${cy})`}>
          {/* Agua suave */}
          <path d="M -13 9 Q -6 6 0 9 T 13 9" fill="none" stroke="#38bdf8" strokeWidth={1.6} strokeLinecap="round" opacity={0.75} />
          {/* Cuerpo oca */}
          <path
            d="M -10 5 C -10 -1 -2 -2 2 1 L 4 -7 C 4.5 -10 8 -10.5 9.5 -8.5 C 10.5 -7 8 -4.5 7 -3 L 7.5 3 C 7.5 7 2 9 -4 9 C -8.5 9 -10 7.2 -10 5 Z"
            fill="#fffdf8"
            stroke="#92400e"
            strokeWidth={1.3}
            strokeLinejoin="round"
          />
          {/* Pico */}
          <polygon points="9.5,-8.5 14,-7 9.2,-5.8" fill="#ea580c" stroke="#9a3412" strokeWidth={0.6} />
          {/* Ojo */}
          <circle cx={7.2} cy={-7.7} r={0.9} fill="#1c1917" />
          {/* Ala */}
          <path d="M -5 4 C -2 1.5 2 2 3.5 4.8" fill="none" stroke="#d97706" strokeWidth={1} strokeLinecap="round" />
        </g>
      );
    case 'bridge':
      return (
        <g transform={`translate(${cx}, ${cy})`}>
          <path d="M -15 9 Q -10 6 -5 9 T 5 9 T 15 9" fill="none" stroke="#2563eb" strokeWidth={1.8} strokeLinecap="round" />
          <path d="M -15 4 L -15 -3 Q 0 -10 15 -3 L 15 4 L 9 4 A 9 9 0 0 0 -9 4 Z" fill="#92400e" stroke="#451a03" strokeWidth={1.1} />
          <path d="M -14 -4 Q 0 -11 14 -4" fill="none" stroke="#fde68a" strokeWidth={1.1} />
          <line x1={-6} y1={-5.8} x2={-6} y2={0} stroke="#451a03" strokeWidth={0.9} opacity={0.45} />
          <line x1={6} y1={-5.8} x2={6} y2={0} stroke="#451a03" strokeWidth={0.9} opacity={0.45} />
        </g>
      );
    case 'inn':
      return (
        <g transform={`translate(${cx}, ${cy})`}>
          <rect x={-10} y={-1} width={20} height={11} rx={1} fill="#fef3c7" stroke="#9a3412" strokeWidth={1.1} />
          <polygon points="-13,0 0,-11 13,0" fill="#c2410c" stroke="#7c2d12" strokeWidth={1.1} strokeLinejoin="round" />
          <rect x={-2.8} y={3.5} width={5.6} height={6.5} rx={0.8} fill="#78350f" />
          <rect x={-7.8} y={2} width={3.6} height={3.2} fill="#38bdf8" stroke="#78350f" strokeWidth={0.7} />
          <rect x={4.2} y={2} width={3.6} height={3.2} fill="#38bdf8" stroke="#78350f" strokeWidth={0.7} />
          <rect x={5} y={-9} width={3} height={5} fill="#7c2d12" />
        </g>
      );
    case 'dice':
      return (
        <g transform={`translate(${cx}, ${cy})`}>
          <g transform="translate(-5.5, 1.5) rotate(-14)">
            <rect x={-7} y={-7} width={14} height={14} rx={3} fill="#fffdf8" stroke="#4c1d95" strokeWidth={1.1} />
            <circle cx={-3} cy={-3} r={1.2} fill="#1f1c19" />
            <circle cx={0} cy={0} r={1.2} fill="#1f1c19" />
            <circle cx={3} cy={3} r={1.2} fill="#1f1c19" />
          </g>
          <g transform="translate(6, -1.5) rotate(12)">
            <rect x={-7} y={-7} width={14} height={14} rx={3} fill="#fffdf8" stroke="#4c1d95" strokeWidth={1.1} />
            <circle cx={-3} cy={-3} r={1.15} fill="#1f1c19" />
            <circle cx={3} cy={-3} r={1.15} fill="#1f1c19" />
            <circle cx={-3} cy={3} r={1.15} fill="#1f1c19" />
            <circle cx={3} cy={3} r={1.15} fill="#1f1c19" />
          </g>
        </g>
      );
    case 'well':
      return (
        <g transform={`translate(${cx}, ${cy})`}>
          <polygon points="-11,-5 0,-12 11,-5" fill="#7c2d12" stroke="#451a03" strokeWidth={1} />
          <line x1={-8} y1={-5} x2={-8} y2={3} stroke="#57534e" strokeWidth={1.5} />
          <line x1={8} y1={-5} x2={8} y2={3} stroke="#57534e" strokeWidth={1.5} />
          <rect x={-10} y={2} width={20} height={8.5} rx={1.5} fill="#64748b" stroke="#1e293b" strokeWidth={1.1} />
          <ellipse cx={0} cy={2} rx={10} ry={2.8} fill="#1e293b" stroke="#475569" strokeWidth={1} />
          <ellipse cx={0} cy={2.4} rx={7} ry={1.5} fill="#0284c7" />
          <line x1={0} y1={-8} x2={0} y2={0.5} stroke="#fef3c7" strokeWidth={1} />
          <rect x={-2.5} y={-2.2} width={5} height={3.5} rx={0.6} fill="#92400e" />
        </g>
      );
    case 'labyrinth':
      return (
        <g transform={`translate(${cx}, ${cy})`} fill="none" stroke="#991b1b" strokeWidth={1.8} strokeLinecap="round">
          <path d="M -11 -9 H 11 V 9 H -11 V -5 H 7 V 5 H -7 V -1 H 3 V 1.5 H -2" />
        </g>
      );
    case 'prison':
      return (
        <g transform={`translate(${cx}, ${cy})`}>
          <rect x={-11} y={-9} width={22} height={18} rx={2} fill="#334155" stroke="#0f172a" strokeWidth={1.2} />
          {[-6.5, -2.2, 2.2, 6.5].map((bx) => (
            <line key={bx} x1={bx} y1={-9} x2={bx} y2={9} stroke="#e2e8f0" strokeWidth={1.7} />
          ))}
          <line x1={-11} y1={-1} x2={11} y2={-1} stroke="#cbd5e1" strokeWidth={1.2} />
          <line x1={-11} y1={4.5} x2={11} y2={4.5} stroke="#cbd5e1" strokeWidth={1.2} />
        </g>
      );
    case 'skull':
      return (
        <g transform={`translate(${cx}, ${cy})`}>
          <path
            d="M 0 -10.5 C -6.5 -10.5 -10 -5.5 -9.5 0 C -9.2 3 -7 4.8 -5.5 5.6 V 9.5 H 5.5 V 5.6 C 7 4.8 9.2 3 9.5 0 C 10 -5.5 6.5 -10.5 0 -10.5 Z"
            fill="#f5f5f4"
            stroke="#18181b"
            strokeWidth={1.1}
          />
          <circle cx={-3.6} cy={-1.5} r={2.3} fill="#18181b" />
          <circle cx={3.6} cy={-1.5} r={2.3} fill="#18181b" />
          <polygon points="0,1.2 -1.3,3.5 1.3,3.5" fill="#18181b" />
          <line x1={-2.5} y1={6.2} x2={-2.5} y2={9.4} stroke="#18181b" strokeWidth={1.1} />
          <line x1={0} y1={6.2} x2={0} y2={9.4} stroke="#18181b" strokeWidth={1.1} />
          <line x1={2.5} y1={6.2} x2={2.5} y2={9.4} stroke="#18181b" strokeWidth={1.1} />
        </g>
      );
    case 'goal':
      return (
        <g transform={`translate(${cx}, ${cy})`}>
          <circle cx={0} cy={0} r={14} fill="#166534" stroke="#facc15" strokeWidth={2} />
          <path
            d="M -8 5 L -9.5 -4 L -4 0 L 0 -7.5 L 4 0 L 9.5 -4 L 8 5 Z"
            fill="#fde047"
            stroke="#92400e"
            strokeWidth={1}
            strokeLinejoin="round"
          />
          <circle cx={0} cy={-8} r={1.2} fill="#fffdf8" />
          <circle cx={-9.5} cy={-4.5} r={1} fill="#fffdf8" />
          <circle cx={9.5} cy={-4.5} r={1} fill="#fffdf8" />
        </g>
      );
    default:
      return null;
  }
}

interface OcaBoardSvgProps {
  positions: Record<string, number>;
  colors: Record<string, string>;
  activeUid: string | null;
  playerNames?: Record<string, string>;
}

const GRID_MAP = new Map<string, OcaBoardCell>();
for (const cell of OCA_BOARD_CELLS) {
  const col = Math.round((cell.x - 12) / 64);
  const row = Math.round((cell.y - 12) / 64);
  GRID_MAP.set(`${row},${col}`, cell);
}

const SPIRAL_WALLS: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
for (const cell of OCA_BOARD_CELLS) {
  const col = Math.round((cell.x - 12) / 64);
  const row = Math.round((cell.y - 12) / 64);
  const right = GRID_MAP.get(`${row},${col + 1}`);
  if (right && Math.abs(cell.number - right.number) > 1) {
    SPIRAL_WALLS.push({
      x1: cell.x + cell.w + 1,
      y1: cell.y - 1,
      x2: cell.x + cell.w + 1,
      y2: cell.y + cell.h + 1,
    });
  }
  const bottom = GRID_MAP.get(`${row + 1},${col}`);
  if (bottom && Math.abs(cell.number - bottom.number) > 1) {
    SPIRAL_WALLS.push({
      x1: cell.x - 1,
      y1: cell.y + cell.h + 1,
      x2: cell.x + cell.w + 1,
      y2: cell.y + cell.h + 1,
    });
  }
}

export function OcaBoardSvg({ positions, colors, activeUid, playerNames }: OcaBoardSvgProps) {
  const byCell = new Map<number, string[]>();
  for (const [uid, pos] of Object.entries(positions)) {
    const list = byCell.get(pos) ?? [];
    list.push(uid);
    byCell.set(pos, list);
  }
  const activePos = activeUid ? positions[activeUid] : null;

  return (
    <svg
      viewBox="-14 -14 628 500"
      className="mx-auto h-auto w-full max-w-[620px] rounded-2xl shadow-2xl select-none"
      role="img"
      aria-label="Tablero artesanal de La Oca de 63 casillas en espiral"
    >
      <defs>
        <linearGradient id="oca-frame" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#523320" />
          <stop offset="50%" stopColor="#3f2818" />
          <stop offset="100%" stopColor="#2a1a10" />
        </linearGradient>
        <linearGradient id="oca-parchment" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f5ebd4" />
          <stop offset="100%" stopColor="#e8d8b7" />
        </linearGradient>
      </defs>

      {/* Marco exterior de nogal y filete dorado */}
      <rect x={-14} y={-14} width={628} height={500} rx={22} fill="url(#oca-frame)" />
      <rect
        x={0}
        y={0}
        width={600}
        height={472}
        rx={12}
        fill="url(#oca-parchment)"
        stroke="#d4a64a"
        strokeWidth={2.5}
      />

      {/* Casillas */}
      {OCA_BOARD_CELLS.map((cell) => {
        const isSkull = cell.kind === 'skull';
        const isActiveCell = activePos === cell.number;
        const fill =
          cell.kind === 'normal'
            ? cell.number % 2 === 0
              ? '#fbf4e4'
              : '#f3e6cc'
            : CELL_FILLS[cell.kind];
        const shortLabel = cell.number === 1 ? 'SALIDA' : SHORT_LABELS[cell.kind];

        return (
          <g key={cell.number}>
            <rect
              x={cell.x}
              y={cell.y}
              width={cell.w}
              height={cell.h}
              rx={5}
              fill={fill}
              stroke={isActiveCell ? '#d97706' : '#c6b394'}
              strokeWidth={isActiveCell ? 2.2 : 1}
            />
            {cell.kind !== 'normal' && !isSkull && (
              <rect
                x={cell.x + 2.5}
                y={cell.y + 2.5}
                width={cell.w - 5}
                height={cell.h - 5}
                rx={3.5}
                fill="none"
                stroke={CELL_ACCENTS[cell.kind]}
                strokeWidth={0.7}
                opacity={0.35}
              />
            )}
            <text
              x={cell.x + 5.5}
              y={cell.y + 12.5}
              fontSize={10.5}
              fontWeight={800}
              fill={isSkull ? '#f4f4f5' : '#443528'}
            >
              {cell.number}
            </text>
            {cell.kind !== 'normal' && (
              <OcaCellArtwork kind={cell.kind} cx={cell.x + cell.w / 2} cy={cell.y + cell.h / 2 + 1} />
            )}
            {shortLabel && (
              <text
                x={cell.x + cell.w / 2}
                y={cell.y + cell.h - 5.5}
                fontSize={7.2}
                fontWeight={800}
                letterSpacing={0.35}
                textAnchor="middle"
                fill={cell.number === 1 ? '#b45309' : CELL_ACCENTS[cell.kind]}
              >
                {shortLabel}
              </text>
            )}
            {isActiveCell && (
              <rect
                x={cell.x + 1}
                y={cell.y + 1}
                width={cell.w - 2}
                height={cell.h - 2}
                rx={4}
                fill="#f59e0b"
                opacity={0.14}
                pointerEvents="none"
              />
            )}
          </g>
        );
      })}

      {/* Borde perimetral del recorrido */}
      <rect
        x={11}
        y={11}
        width={576}
        height={448}
        rx={6}
        fill="none"
        stroke="#4a2f1d"
        strokeWidth={4}
        pointerEvents="none"
      />

      {/* Paredes oscuras de la espiral */}
      {SPIRAL_WALLS.map((w, idx) => (
        <line
          key={idx}
          x1={w.x1}
          y1={w.y1}
          x2={w.x2}
          y2={w.y2}
          stroke="#4a2f1d"
          strokeWidth={4}
          strokeLinecap="round"
          pointerEvents="none"
        />
      ))}

      {/* Fichas 3D sobre el tablero */}
      {OCA_BOARD_CELLS.map((cell) => {
        const occupants = byCell.get(cell.number);
        if (!occupants || occupants.length === 0) return null;
        return occupants.map((uid, idx) => {
          const offsetCols = occupants.length <= 1 ? 0 : idx % 3;
          const offsetRows = Math.floor(idx / 3);
          const r = occupants.length === 1 ? 10 : 7.8;
          const px =
            occupants.length === 1
              ? cell.x + cell.w - 15
              : cell.x + 15 + offsetCols * 16;
          const py =
            occupants.length === 1
              ? cell.y + 16
              : cell.y + cell.h - 14 - offsetRows * 16;
          const isActive = uid === activeUid;
          const rawName = playerNames?.[uid]?.trim() ?? '';
          const initial = rawName ? rawName.charAt(0).toUpperCase() : '';

          return (
            <g key={uid}>
              {isActive && (
                <circle
                  cx={px}
                  cy={py}
                  r={r + 4}
                  fill="none"
                  stroke="#facc15"
                  strokeWidth={2.5}
                >
                  <animate
                    attributeName="r"
                    values={`${r + 2.5};${r + 6};${r + 2.5}`}
                    dur="1.4s"
                    repeatCount="indefinite"
                  />
                  <animate
                    attributeName="opacity"
                    values="0.95;0.25;0.95"
                    dur="1.4s"
                    repeatCount="indefinite"
                  />
                </circle>
              )}
              <circle cx={px + 1} cy={py + 2} r={r} fill="rgba(0,0,0,0.32)" />
              <circle
                cx={px}
                cy={py}
                r={r}
                fill={colors[uid] ?? '#f59e0b'}
                stroke={isActive ? '#0f172a' : '#fffdf8'}
                strokeWidth={isActive ? 2.2 : 1.6}
              />
              {/* Brillo especular superior izquierdo */}
              <ellipse
                cx={px - r * 0.28}
                cy={py - r * 0.3}
                rx={r * 0.34}
                ry={r * 0.2}
                transform={`rotate(-32 ${px - r * 0.28} ${py - r * 0.3})`}
                fill="rgba(255,255,255,0.5)"
              />
              {initial && (
                <text
                  x={px}
                  y={py + (occupants.length === 1 ? 3.5 : 2.8)}
                  fontSize={occupants.length === 1 ? 9.5 : 7.5}
                  fontWeight={900}
                  textAnchor="middle"
                  fill="#ffffff"
                  stroke="rgba(0,0,0,0.45)"
                  strokeWidth={0.5}
                  paintOrder="stroke"
                  pointerEvents="none"
                >
                  {initial}
                </text>
              )}
            </g>
          );
        });
      })}
    </svg>
  );
}
