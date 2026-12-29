import { useRef, useState } from 'react';
import { LocateFixed, Minus, Plus } from 'lucide-react';
import {
  COOP_GEO_COUNTRY_BY_ISO2,
  type CoopGeoRegion,
  type CoopGeoSolvedItem,
} from '@salon/shared';
import worldPaths from './worldPaths.json';

const atlas = worldPaths as {
  viewBox: string;
  paths: Record<string, string>;
  backgroundPaths: string[];
  centers: Record<string, number[]>;
};

const REGION_VIEWBOX: Record<CoopGeoRegion, [number, number, number, number]> = {
  world: [0, 0, 1000, 520],
  europe: [425, 55, 190, 180],
  americas: [80, 45, 340, 445],
  asia_oceania: [565, 25, 435, 465],
  africa: [425, 180, 245, 270],
};

interface WorldMapSvgProps {
  region: CoopGeoRegion;
  solved: Record<string, CoopGeoSolvedItem>;
  lastWrongIso2: string | null;
  disabled: boolean;
  onSelectCountry: (iso2: string) => void;
}

export function WorldMapSvg({
  region,
  solved,
  lastWrongIso2,
  disabled,
  onSelectCountry,
}: WorldMapSvgProps) {
  const baseBox = REGION_VIEWBOX[region];
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<[number, number]>([0, 0]);
  const [hovered, setHovered] = useState<string | null>(null);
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
    if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
      drag.moved = true;
    }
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

  function handleCountryClick(iso2: string) {
    if (dragRef.current?.moved) return;
    if (disabled || solved[iso2]) return;
    onSelectCountry(iso2);
  }

  function resetView() {
    setZoom(1);
    setPan([0, 0]);
  }

  const playableEntries = Object.entries(atlas.paths);

  return (
    <div className="space-y-2">
      <div className="relative overflow-hidden rounded-2xl border border-[var(--border)] bg-sky-100/70 dark:bg-sky-950/50 shadow-md touch-none">
        <svg
          viewBox={`${vx.toFixed(1)} ${vy.toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}`}
          className="block h-auto w-full select-none max-h-[60dvh]"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          role="img"
          aria-label="Mapa mundial interactivo cooperativo"
        >
          {/* Países de fondo (no seleccionables) */}
          {atlas.backgroundPaths.map((d, idx) => (
            <path
              key={idx}
              d={d}
              fill="#cbd5e1"
              fillOpacity={0.55}
              stroke="#94a3b8"
              strokeWidth={0.4}
            />
          ))}

          {/* 82 países jugables */}
          {playableEntries.map(([iso2, d]) => {
            const solvedItem = solved[iso2];
            const isWrong = lastWrongIso2 === iso2;
            const isHovered = hovered === iso2;
            const country = COOP_GEO_COUNTRY_BY_ISO2[iso2];
            const matchesRegion = region === 'world' || country?.region === region;

            let fill = matchesRegion ? '#f1f5f9' : '#cbd5e1';
            if (solvedItem) fill = solvedItem.color;
            else if (isWrong) fill = '#f43f5e';
            else if (isHovered && !disabled && matchesRegion) fill = '#fde68a';

            return (
              <path
                key={iso2}
                d={d}
                fill={fill}
                fillOpacity={matchesRegion || solvedItem ? 1 : 0.45}
                stroke="#475569"
                strokeWidth={region === 'europe' ? 0.5 : 0.7}
                className={
                  matchesRegion && !solvedItem && !disabled
                    ? 'cursor-pointer transition-colors'
                    : ''
                }
                onMouseEnter={() => setHovered(iso2)}
                onMouseLeave={() => setHovered(null)}
                onClick={() => handleCountryClick(iso2)}
              >
                <title>{solvedItem ? `${solvedItem.name} (${solvedItem.capital})` : iso2}</title>
              </path>
            );
          })}
        </svg>

        {/* Controles táctiles de zoom */}
        <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)]/90 p-1 backdrop-blur">
          <button
            type="button"
            aria-label="Acercar mapa"
            onClick={() => setZoom((z) => Math.min(4, +(z + 0.5).toFixed(1)))}
            className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-[var(--surface-muted)]"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Alejar mapa"
            onClick={() => setZoom((z) => Math.max(1, +(z - 0.5).toFixed(1)))}
            className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-[var(--surface-muted)]"
          >
            <Minus className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Centrar mapa"
            onClick={resetView}
            className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-[var(--surface-muted)]"
          >
            <LocateFixed className="h-4 w-4" />
          </button>
        </div>
      </div>
      <p className="text-[11px] text-[var(--text-muted)] text-center">
        Arrastra para desplazarte y usa + / − para acercar en países pequeños.
      </p>
    </div>
  );
}
