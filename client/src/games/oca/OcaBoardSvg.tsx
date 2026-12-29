import { OCA_BOARD_CELLS, OCA_BOARD_VIEWBOX, type OcaCellKind } from '@salon/shared';

const CELL_FILLS: Record<OcaCellKind, string> = {
  normal: '#f5efe6',
  goose: '#fde68a',
  bridge: '#bfdbfe',
  inn: '#fed7aa',
  dice: '#ddd6fe',
  well: '#cbd5e1',
  labyrinth: '#fecaca',
  prison: '#94a3b8',
  skull: '#3f3f46',
  goal: '#86efac',
};

const CELL_ICONS: Partial<Record<OcaCellKind, string>> = {
  goose: '🦆',
  bridge: '🌉',
  inn: '🏨',
  dice: '🎲',
  well: '🕳️',
  labyrinth: '🌀',
  prison: '🔒',
  skull: '💀',
  goal: '🏆',
};

interface OcaBoardSvgProps {
  positions: Record<string, number>;
  colors: Record<string, string>;
  activeUid: string | null;
}

export function OcaBoardSvg({ positions, colors, activeUid }: OcaBoardSvgProps) {
  const byCell = new Map<number, string[]>();
  for (const [uid, pos] of Object.entries(positions)) {
    const list = byCell.get(pos) ?? [];
    list.push(uid);
    byCell.set(pos, list);
  }

  return (
    <svg
      viewBox={OCA_BOARD_VIEWBOX}
      className="h-auto w-full rounded-2xl border border-[var(--border)] bg-[#e7dfd1] dark:bg-zinc-900 shadow-md"
      role="img"
      aria-label="Tablero de La Oca de 63 casillas"
    >
      {OCA_BOARD_CELLS.map((cell) => {
        const occupants = byCell.get(cell.number) ?? [];
        const isSkull = cell.kind === 'skull';
        return (
          <g key={cell.number}>
            <rect
              x={cell.x}
              y={cell.y}
              width={cell.w}
              height={cell.h}
              rx={8}
              fill={CELL_FILLS[cell.kind]}
              stroke="#78716c"
              strokeWidth={1.2}
            />
            <text
              x={cell.x + 6}
              y={cell.y + 14}
              fontSize={11}
              fontWeight={700}
              fill={isSkull ? '#f4f4f5' : '#292524'}
            >
              {cell.number}
            </text>
            {CELL_ICONS[cell.kind] && (
              <text
                x={cell.x + cell.w / 2}
                y={cell.y + cell.h / 2 + 6}
                fontSize={cell.kind === 'goal' ? 24 : 18}
                textAnchor="middle"
              >
                {CELL_ICONS[cell.kind]}
              </text>
            )}
            {occupants.map((uid, idx) => {
              const offsetCols = occupants.length <= 1 ? 0 : idx % 3;
              const offsetRows = Math.floor(idx / 3);
              const px =
                occupants.length === 1
                  ? cell.x + cell.w - 14
                  : cell.x + 14 + offsetCols * 17;
              const py =
                occupants.length === 1
                  ? cell.y + cell.h - 14
                  : cell.y + cell.h - 12 - offsetRows * 16;
              return (
                <circle
                  key={uid}
                  cx={px}
                  cy={py}
                  r={occupants.length === 1 ? 9 : 7}
                  fill={colors[uid] ?? '#f59e0b'}
                  stroke={uid === activeUid ? '#0f172a' : '#ffffff'}
                  strokeWidth={uid === activeUid ? 2.5 : 1.5}
                />
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}
