import { useRef, useState } from 'react';
import { LocateFixed, Minus, Plus } from 'lucide-react';
import {
  HEX_SIZE,
  type HexBattleReport,
  type HexRegionDef,
  type HexTerritoryState,
} from '@salon/shared';

function parseViewBox(vb: string): [number, number, number, number] {
  const parts = vb.split(/\s+/).map(Number);
  return [parts[0] || -200, parts[1] || -200, parts[2] || 400, parts[3] || 400];
}

function hexPoints(cx: number, cy: number, radius: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = ((60 * i - 30) * Math.PI) / 180;
    const x = cx + radius * Math.cos(angle);
    const y = cy + radius * Math.sin(angle);
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return pts.join(' ');
}

interface HexMapSvgProps {
  viewBox: string;
  regions: HexRegionDef[];
  territories: Record<string, HexTerritoryState>;
  colors: Record<string, string>;
  selectedId: string | null;
  targetIds: Set<string>;
  targetTone: 'attack' | 'fortify' | 'reinforce' | 'none';
  lastBattle: HexBattleReport | null;
  disabled: boolean;
  onHexClick: (hexId: string) => void;
}

export function HexMapSvg({
  viewBox,
  regions,
  territories,
  colors,
  selectedId,
  targetIds,
  targetTone,
  lastBattle,
  disabled,
  onHexClick,
}: HexMapSvgProps) {
  const baseBox = parseViewBox(viewBox);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<[number, number]>([0, 0]);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    originPan: [number, number];
    moved: boolean;
  } | null>(null);

  const vw = baseBox[2] / zoom;
  const vh = baseBox[3] / zoom;
  const vx = baseBox[0] + (baseBox[2] - vw) / 2 + pan[0];
  const vy = baseBox[1] + (baseBox[3] - vh) / 2 + pan[1];

  const regionColorById = new Map(regions.map((r) => [r.id, r.color]));

  function handlePointerDown(e: React.PointerEvent<SVGSVGElement>) {
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      originPan: pan,
      moved: false,
    };
  }

  function handlePointerMove(e: React.PointerEvent<SVGSVGElement>) {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (Math.abs(dx) > 5 || Math.abs(dy) > 5) drag.moved = true;
    if (!drag.moved) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = vw / Math.max(1, rect.width);
    const scaleY = vh / Math.max(1, rect.height);
    setPan([
      drag.originPan[0] - dx * scaleX,
      drag.originPan[1] - dy * scaleY,
    ]);
  }

  function handlePointerUp() {
    window.setTimeout(() => {
      dragRef.current = null;
    }, 0);
  }

  function handleClick(id: string) {
    if (dragRef.current?.moved || disabled) return;
    onHexClick(id);
  }

  const fromBattle = lastBattle ? territories[lastBattle.fromId] : null;
  const toBattle = lastBattle ? territories[lastBattle.toId] : null;

  return (
    <div className="space-y-1.5">
      <div
        className="relative overflow-hidden rounded-2xl border border-[var(--border)] shadow-2xl touch-none select-none"
        style={{
          background: 'radial-gradient(ellipse at 50% 42%, #133b5c 0%, #0b243b 65%, #071726 100%)',
        }}
      >
        <svg
          viewBox={`${vx.toFixed(1)} ${vy.toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}`}
          className="block h-auto w-full max-h-[60dvh]"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          role="img"
          aria-label="Mapa hexagonal de conquista"
        >
          <defs>
            <marker
              id="hex-arrow"
              markerWidth="7"
              markerHeight="7"
              refX="5.5"
              refY="3.5"
              orient="auto"
            >
              <polygon points="0 0, 7 3.5, 0 7" fill="#fef08a" />
            </marker>
          </defs>

          {/* Rosa de los vientos sutil */}
          <g
            transform={`translate(${baseBox[0] + 28}, ${baseBox[1] + 28})`}
            opacity={0.28}
            pointerEvents="none"
          >
            <circle cx={0} cy={0} r={14} fill="none" stroke="#bae6fd" strokeWidth={0.9} />
            <polygon points="0,-16 3,-3 0,0 -3,-3" fill="#bae6fd" />
            <polygon points="0,16 3,3 0,0 -3,3" fill="#bae6fd" />
            <polygon points="-16,0 -3,3 0,0 -3,-3" fill="#bae6fd" />
            <polygon points="16,0 3,3 0,0 3,-3" fill="#bae6fd" />
          </g>

          {/* Hexágonos */}
          {Object.values(territories).map((t) => {
            const regionColor = regionColorById.get(t.regionId) ?? '#94a3b8';
            const ownerFill = t.ownerId ? colors[t.ownerId] ?? '#64748b' : '#475569';
            const isSelected = selectedId === t.id;
            const isTarget = targetIds.has(t.id);
            const targetColor =
              targetTone === 'attack'
                ? '#f43f5e'
                : targetTone === 'fortify'
                ? '#34d399'
                : '#facc15';

            return (
              <g
                key={t.id}
                onClick={() => handleClick(t.id)}
                className={!disabled ? 'cursor-pointer' : undefined}
              >
                {/* Borde exterior de región */}
                <polygon
                  points={hexPoints(t.x, t.y, HEX_SIZE - 1.2)}
                  fill={regionColor}
                  fillOpacity={0.85}
                  stroke="#0f172a"
                  strokeWidth={1.2}
                />
                {/* Interior de facción */}
                <polygon
                  points={hexPoints(t.x, t.y, HEX_SIZE - 5.2)}
                  fill={ownerFill}
                  fillOpacity={t.ownerId ? 0.9 : 0.72}
                  stroke={isSelected ? '#fef08a' : isTarget ? targetColor : 'rgba(255,255,255,0.28)'}
                  strokeWidth={isSelected ? 3.2 : isTarget ? 2.6 : 1}
                />

                {/* Corona para capitales */}
                {t.isCapital && (
                  <path
                    d={`M ${t.x - 7} ${t.y - 16} L ${t.x - 8} ${t.y - 22} L ${t.x - 3} ${t.y - 19} L ${t.x} ${t.y - 24} L ${t.x + 3} ${t.y - 19} L ${t.x + 8} ${t.y - 22} L ${t.x + 7} ${t.y - 16} Z`}
                    fill="#fde047"
                    stroke="#713f12"
                    strokeWidth={0.8}
                    pointerEvents="none"
                  />
                )}

                {/* Contorno pulsante para destinos válidos */}
                {isTarget && (
                  <circle
                    cx={t.x}
                    cy={t.y}
                    r={16.5}
                    fill="none"
                    stroke={targetColor}
                    strokeWidth={2}
                    strokeDasharray="4 2.5"
                    pointerEvents="none"
                  />
                )}

                {/* Medallón de tropas */}
                <circle
                  cx={t.x}
                  cy={t.y + 1}
                  r={12.5}
                  fill="rgba(15,23,42,0.82)"
                  stroke={isSelected ? '#fef08a' : 'rgba(255,255,255,0.75)'}
                  strokeWidth={1.6}
                  pointerEvents="none"
                />
                <text
                  x={t.x}
                  y={t.y + 5.5}
                  fontSize={12.5}
                  fontWeight={900}
                  textAnchor="middle"
                  fill="#fffdf8"
                  pointerEvents="none"
                >
                  {t.troops}
                </text>
              </g>
            );
          })}

          {/* Flecha de último combate */}
          {fromBattle && toBattle && (
            <line
              x1={fromBattle.x}
              y1={fromBattle.y}
              x2={toBattle.x}
              y2={toBattle.y}
              stroke="#fef08a"
              strokeWidth={3}
              strokeDasharray="6 4"
              markerEnd="url(#hex-arrow)"
              opacity={0.9}
              pointerEvents="none"
            >
              <animate
                attributeName="stroke-dashoffset"
                values="0;-20"
                dur="1.2s"
                repeatCount="indefinite"
              />
            </line>
          )}
        </svg>

        {/* Controles táctiles de zoom */}
        <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)]/90 p-1 backdrop-blur">
          <button
            type="button"
            aria-label="Acercar mapa"
            onClick={() => setZoom((z) => Math.min(3, +(z + 0.4).toFixed(1)))}
            className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-[var(--surface-muted)]"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Alejar mapa"
            onClick={() => setZoom((z) => Math.max(1, +(z - 0.4).toFixed(1)))}
            className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-[var(--surface-muted)]"
          >
            <Minus className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Centrar mapa"
            onClick={() => {
              setZoom(1);
              setPan([0, 0]);
            }}
            className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-[var(--surface-muted)]"
          >
            <LocateFixed className="h-4 w-4" />
          </button>
        </div>
      </div>
      <p className="text-[11px] text-center text-[var(--text-muted)]">
        Arrastra para desplazarte y usa + / − para acercar en móvil. El borde de cada hexágono marca su región.
      </p>
    </div>
  );
}
