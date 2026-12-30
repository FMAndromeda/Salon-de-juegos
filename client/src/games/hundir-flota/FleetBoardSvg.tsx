import { useState } from 'react';
import {
  getShipCells,
  type HundirOrientation,
  type HundirShipPlacement,
  type HundirShotCell,
  type HundirSonarPing,
  type HundirSunkShip,
} from '@salon/shared';

const COL_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];
const CELL = 36;
const MARGIN = 24;

export type BoardMode =
  | 'view'
  | 'deploy'
  | 'fire'
  | 'sonar'
  | 'salvo'
  | 'repair';

interface FleetBoardSvgProps {
  boardSize: 8 | 10;
  ships: Array<HundirSunkShip & { repairedOnce?: boolean }>;
  shots: HundirShotCell[];
  sonarPings?: HundirSonarPing[];
  sunkShips?: HundirSunkShip[];
  mode: BoardMode;
  disabled?: boolean;
  /** En modo deploy: vista previa del barco seleccionado */
  deployPreview?: { length: number; orientation: HundirOrientation; isValid: (r: number, c: number) => boolean };
  onCellClick?: (row: number, col: number) => void;
  title?: string;
}

function ShipSilhouette({
  ship,
  sunk = false,
}: {
  ship: HundirSunkShip;
  sunk?: boolean;
}) {
  const x = MARGIN + ship.col * CELL;
  const y = MARGIN + ship.row * CELL;
  const w = ship.orientation === 'h' ? ship.length * CELL : CELL;
  const h = ship.orientation === 'v' ? ship.length * CELL : CELL;

  const pad = 4;
  const bx = x + pad;
  const by = y + pad;
  const bw = w - pad * 2;
  const bh = h - pad * 2;

  const cx = x + w / 2;
  const cy = y + h / 2;
  const horiz = ship.orientation === 'h';

  const hullFill = sunk ? '#475569' : '#64748b';
  const hullStroke = sunk ? '#ef4444' : '#cbd5e1';
  const deckFill = sunk ? '#334155' : '#475569';

  return (
    <g opacity={sunk ? 0.8 : 0.96} pointerEvents="none">
      {/* Casco con proa afilada */}
      {horiz ? (
        <path
          d={`M ${bx + 6} ${by} L ${bx + bw - 14} ${by} Q ${bx + bw + 2} ${cy} ${bx + bw - 14} ${by + bh} L ${bx + 6} ${by + bh} Q ${bx} ${cy} ${bx + 6} ${by} Z`}
          fill={hullFill}
          stroke={hullStroke}
          strokeWidth={1.6}
          strokeDasharray={sunk ? '4 2' : undefined}
        />
      ) : (
        <path
          d={`M ${bx} ${by + 6} L ${bx} ${by + bh - 14} Q ${cx} ${by + bh + 2} ${bx + bw} ${by + bh - 14} L ${bx + bw} ${by + 6} Q ${cx} ${by} ${bx} ${by + 6} Z`}
          fill={hullFill}
          stroke={hullStroke}
          strokeWidth={1.6}
          strokeDasharray={sunk ? '4 2' : undefined}
        />
      )}
      {/* Cubierta interior */}
      {horiz ? (
        <rect
          x={bx + 10}
          y={by + 6}
          width={Math.max(12, bw - 28)}
          height={bh - 12}
          rx={4}
          fill={deckFill}
          opacity={0.75}
        />
      ) : (
        <rect
          x={bx + 6}
          y={by + 10}
          width={bw - 12}
          height={Math.max(12, bh - 28)}
          rx={4}
          fill={deckFill}
          opacity={0.75}
        />
      )}
      {/* Puente / torreta */}
      {ship.type === 'carrier' ? (
        horiz ? (
          <>
            <line x1={bx + 12} y1={cy} x2={bx + bw - 20} y2={cy} stroke="#e2e8f0" strokeWidth={1.4} strokeDasharray="5 4" opacity={0.7} />
            <rect x={cx - 8} y={by + 3} width={18} height={7} rx={2} fill="#cbd5e1" opacity={0.9} />
          </>
        ) : (
          <>
            <line x1={cx} y1={by + 12} x2={cx} y2={by + bh - 20} stroke="#e2e8f0" strokeWidth={1.4} strokeDasharray="5 4" opacity={0.7} />
            <rect x={bx + 3} y={cy - 8} width={7} height={18} rx={2} fill="#cbd5e1" opacity={0.9} />
          </>
        )
      ) : (
        <>
          <circle cx={cx} cy={cy} r={6} fill="#cbd5e1" opacity={0.85} />
          <circle cx={cx} cy={cy} r={2.5} fill="#1e293b" />
        </>
      )}
    </g>
  );
}

export function FleetBoardSvg({
  boardSize,
  ships,
  shots,
  sonarPings = [],
  sunkShips = [],
  mode,
  disabled = false,
  deployPreview,
  onCellClick,
  title,
}: FleetBoardSvgProps) {
  const [hover, setHover] = useState<{ row: number; col: number } | null>(null);
  const gridPx = boardSize * CELL;
  const total = MARGIN + gridPx + 8;

  const shotMap = new Map<string, HundirShotCell>();
  for (const s of shots) shotMap.set(`${s.row},${s.col}`, s);

  const interactive = !disabled && mode !== 'view' && Boolean(onCellClick);

  const hoverCells: Array<{ row: number; col: number; valid: boolean }> = [];
  if (hover && interactive) {
    if (mode === 'deploy' && deployPreview) {
      const dummy: HundirShipPlacement = {
        type: 'destroyer',
        row: hover.row,
        col: hover.col,
        orientation: deployPreview.orientation,
      };
      const ok = deployPreview.isValid(hover.row, hover.col);
      for (const c of getShipCells(dummy, deployPreview.length)) {
        if (c.row >= 0 && c.col >= 0 && c.row < boardSize && c.col < boardSize) {
          hoverCells.push({ ...c, valid: ok });
        }
      }
    } else if (mode === 'sonar') {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const r = hover.row + dr;
          const c = hover.col + dc;
          if (r >= 0 && c >= 0 && r < boardSize && c < boardSize) {
            hoverCells.push({ row: r, col: c, valid: true });
          }
        }
      }
    } else if (mode === 'salvo') {
      for (const [dr, dc] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const r = hover.row + dr!;
        const c = hover.col + dc!;
        if (r >= 0 && c >= 0 && r < boardSize && c < boardSize) {
          hoverCells.push({ row: r, col: c, valid: !shotMap.has(`${r},${c}`) });
        }
      }
    } else if (mode === 'fire') {
      hoverCells.push({ row: hover.row, col: hover.col, valid: !shotMap.has(`${hover.row},${hover.col}`) });
    } else if (mode === 'repair') {
      const s = shotMap.get(`${hover.row},${hover.col}`);
      hoverCells.push({ row: hover.row, col: hover.col, valid: s?.result === 'hit' });
    }
  }

  return (
    <div className="space-y-1.5">
      {title && (
        <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          <span>{title}</span>
          {mode !== 'view' && !disabled && (
            <span className="text-[10px] font-bold text-cyan-500">
              {mode === 'deploy' && 'Coloca tu flota'}
              {mode === 'fire' && 'Modo disparo'}
              {mode === 'sonar' && 'Escáner 3×3'}
              {mode === 'salvo' && 'Salva en cruz'}
              {mode === 'repair' && 'Toca un impacto tuyo'}
            </span>
          )}
        </div>
      )}
      <div
        className="rounded-2xl p-2 shadow-xl overflow-hidden select-none"
        style={{
          background: 'linear-gradient(155deg, #0b1c2d 0%, #071320 100%)',
          boxShadow: 'inset 0 0 0 1.5px rgba(56,189,248,0.28), 0 14px 30px rgba(0,0,0,0.38)',
        }}
      >
        <svg
          viewBox={`0 0 ${total} ${total}`}
          className="block h-auto w-full mx-auto"
          onMouseLeave={() => setHover(null)}
          role="img"
          aria-label={title ?? 'Tablero naval táctico'}
        >
          <defs>
            <radialGradient id="naval-ocean" cx="45%" cy="35%" r="75%">
              <stop offset="0%" stopColor="#0f3a5c" />
              <stop offset="100%" stopColor="#082035" />
            </radialGradient>
          </defs>

          {/* Fondo océano */}
          <rect x={MARGIN} y={MARGIN} width={gridPx} height={gridPx} rx={6} fill="url(#naval-ocean)" />

          {/* Etiquetas columnas y filas */}
          {Array.from({ length: boardSize }, (_, i) => (
            <g key={`lbl-${i}`}>
              <text
                x={MARGIN + i * CELL + CELL / 2}
                y={MARGIN - 7}
                fontSize={10.5}
                fontWeight={700}
                textAnchor="middle"
                fill="rgba(186,230,253,0.75)"
              >
                {COL_LABELS[i]}
              </text>
              <text
                x={MARGIN - 8}
                y={MARGIN + i * CELL + CELL / 2 + 4}
                fontSize={10.5}
                fontWeight={700}
                textAnchor="end"
                fill="rgba(186,230,253,0.75)"
              >
                {i + 1}
              </text>
            </g>
          ))}

          {/* Cuadrícula */}
          {Array.from({ length: boardSize }, (_, r) =>
            Array.from({ length: boardSize }, (_, c) => (
              <rect
                key={`g-${r}-${c}`}
                x={MARGIN + c * CELL}
                y={MARGIN + r * CELL}
                width={CELL}
                height={CELL}
                fill="transparent"
                stroke="rgba(125,211,252,0.18)"
                strokeWidth={0.9}
              />
            ))
          )}

          {/* Zonas de Sonar privadas */}
          {sonarPings.map((ping, idx) => {
            const minR = Math.max(0, ping.centerRow - 1);
            const maxR = Math.min(boardSize - 1, ping.centerRow + 1);
            const minC = Math.max(0, ping.centerCol - 1);
            const maxC = Math.min(boardSize - 1, ping.centerCol + 1);
            return (
              <g key={`ping-${idx}`} pointerEvents="none">
                <rect
                  x={MARGIN + minC * CELL + 1}
                  y={MARGIN + minR * CELL + 1}
                  width={(maxC - minC + 1) * CELL - 2}
                  height={(maxR - minR + 1) * CELL - 2}
                  rx={6}
                  fill="rgba(16,185,129,0.12)"
                  stroke="#34d399"
                  strokeWidth={1.6}
                  strokeDasharray="4 3"
                />
                <circle
                  cx={MARGIN + ping.centerCol * CELL + CELL / 2}
                  cy={MARGIN + ping.centerRow * CELL + CELL / 2}
                  r={10}
                  fill="#064e3b"
                  stroke="#34d399"
                  strokeWidth={1.4}
                />
                <text
                  x={MARGIN + ping.centerCol * CELL + CELL / 2}
                  y={MARGIN + ping.centerRow * CELL + CELL / 2 + 4}
                  fontSize={10.5}
                  fontWeight={900}
                  textAnchor="middle"
                  fill="#a7f3d0"
                >
                  {ping.count}
                </text>
              </g>
            );
          })}

          {/* Barcos visibles (propios o hundidos) */}
          {ships.map((ship) => (
            <ShipSilhouette key={`s-${ship.type}`} ship={ship} />
          ))}
          {sunkShips.map((ship) => (
            <ShipSilhouette key={`sk-${ship.type}`} ship={ship} sunk />
          ))}

          {/* Disparos (agua, impacto, hundido) */}
          {shots.map((s) => {
            const cx = MARGIN + s.col * CELL + CELL / 2;
            const cy = MARGIN + s.row * CELL + CELL / 2;
            if (s.result === 'miss') {
              return (
                <g key={`sh-${s.row}-${s.col}`} pointerEvents="none">
                  <circle cx={cx} cy={cy} r={8} fill="none" stroke="rgba(186,230,253,0.45)" strokeWidth={1.4} />
                  <circle cx={cx} cy={cy} r={3.6} fill="rgba(224,242,254,0.8)" />
                </g>
              );
            }
            if (s.result === 'sunk') {
              return (
                <g key={`sh-${s.row}-${s.col}`} pointerEvents="none">
                  <circle cx={cx} cy={cy} r={10} fill="rgba(220,38,38,0.85)" stroke="#fef08a" strokeWidth={1.2} />
                  <path
                    d={`M ${cx - 4.5} ${cy - 4.5} L ${cx + 4.5} ${cy + 4.5} M ${cx + 4.5} ${cy - 4.5} L ${cx - 4.5} ${cy + 4.5}`}
                    stroke="#fffdf8"
                    strokeWidth={2}
                    strokeLinecap="round"
                  />
                </g>
              );
            }
            return (
              <g key={`sh-${s.row}-${s.col}`} pointerEvents="none">
                <circle cx={cx} cy={cy} r={10} fill="rgba(249,115,22,0.9)" stroke="#fef08a" strokeWidth={1.4} />
                <circle cx={cx} cy={cy} r={4.2} fill="#fef08a" />
              </g>
            );
          })}

          {/* Vista previa interactiva al pasar el ratón */}
          {hoverCells.map((hc, i) => (
            <rect
              key={`hv-${i}`}
              x={MARGIN + hc.col * CELL + 1.5}
              y={MARGIN + hc.row * CELL + 1.5}
              width={CELL - 3}
              height={CELL - 3}
              rx={4}
              fill={
                !hc.valid
                  ? 'rgba(239,68,68,0.38)'
                  : mode === 'sonar'
                  ? 'rgba(52,211,153,0.28)'
                  : mode === 'salvo'
                  ? 'rgba(251,191,36,0.32)'
                  : mode === 'repair'
                  ? 'rgba(56,189,248,0.35)'
                  : mode === 'deploy'
                  ? 'rgba(34,197,94,0.35)'
                  : 'rgba(248,113,113,0.32)'
              }
              stroke={
                !hc.valid
                  ? '#ef4444'
                  : mode === 'sonar'
                  ? '#34d399'
                  : mode === 'salvo'
                  ? '#fbbf24'
                  : mode === 'repair'
                  ? '#38bdf8'
                  : '#fef08a'
              }
              strokeWidth={1.5}
              pointerEvents="none"
            />
          ))}

          {/* Zonas táctiles de clic */}
          {interactive &&
            Array.from({ length: boardSize }, (_, r) =>
              Array.from({ length: boardSize }, (_, c) => (
                <rect
                  key={`hit-${r}-${c}`}
                  x={MARGIN + c * CELL}
                  y={MARGIN + r * CELL}
                  width={CELL}
                  height={CELL}
                  fill="transparent"
                  className="cursor-pointer"
                  onMouseEnter={() => setHover({ row: r, col: c })}
                  onClick={() => onCellClick?.(r, c)}
                />
              ))
            )}
        </svg>
      </div>
    </div>
  );
}
