import { useState } from 'react';
import {
  getOuterSquare,
  PARCHIS_COLORS,
  PARCHIS_CORRIDORS,
  PARCHIS_GOAL_CENTERS,
  PARCHIS_GOAL_STEPS,
  PARCHIS_HOUSES,
  PARCHIS_OUTER_CELLS,
  PARCHIS_OUTER_MAX_STEPS,
  PARCHIS_SAFE_SET,
  type ParchisColor,
  type ParchisLegalMove,
} from '@salon/shared';

interface ParchisBoardSvgProps {
  playerOrder: string[];
  activeUid: string | null;
  colors: Record<string, ParchisColor>;
  tokens: Record<string, [number, number, number, number]>;
  legalMoves: ParchisLegalMove[];
  canAct: boolean;
  onTokenClick: (tokenIndex: 0 | 1 | 2 | 3) => void;
  playerNames?: Record<string, string>;
  highlightedToken?: number | null;
}

interface PlacedToken {
  uid: string;
  color: ParchisColor;
  tokenIndex: 0 | 1 | 2 | 3;
  x: number;
  y: number;
}

interface BarrierPill {
  key: string;
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
}

const HOUSE_GRADIENT_STOPS: Record<ParchisColor, [string, string]> = {
  yellow: ['#fde047', '#ca8a04'],
  blue: ['#60a5fa', '#1d4ed8'],
  red: ['#f87171', '#b91c1c'],
  green: ['#4ade80', '#15803d'],
};

const ENTRY_ARROWS: Record<ParchisColor, string> = {
  yellow: '300,574 292,588 308,588',
  blue: '574,300 588,292 588,308',
  red: '300,26 292,12 308,12',
  green: '26,300 12,292 12,308',
};

const START_CHEVRONS: Record<ParchisColor, string> = {
  yellow: '335,456 340,449 345,456',
  blue: '456,265 449,260 456,255',
  red: '265,144 260,151 255,144',
  green: '144,335 151,340 144,345',
};

export function ParchisBoardSvg({
  playerOrder,
  activeUid,
  colors,
  tokens,
  legalMoves,
  canAct,
  onTokenClick,
  playerNames,
  highlightedToken = null,
}: ParchisBoardSvgProps) {
  const [hoveredToken, setHoveredToken] = useState<number | null>(null);
  const focusToken = hoveredToken ?? highlightedToken;

  const groupedByKey = new Map<
    string,
    {
      isOuter: boolean;
      w: number;
      h: number;
      cx: number;
      cy: number;
      items: Array<{ uid: string; color: ParchisColor; tokenIndex: 0 | 1 | 2 | 3 }>;
    }
  >();
  const standalone: PlacedToken[] = [];

  const ownerByColor = new Map<ParchisColor, string>();
  for (const uid of playerOrder) {
    const color = colors[uid];
    const list = tokens[uid];
    if (!color || !list) continue;
    ownerByColor.set(color, uid);

    list.forEach((steps, rawIdx) => {
      const tokenIndex = rawIdx as 0 | 1 | 2 | 3;
      if (steps === -1) {
        const [x, y] = PARCHIS_HOUSES[color].slots[tokenIndex]!;
        standalone.push({ uid, color, tokenIndex, x, y });
        return;
      }
      if (steps >= PARCHIS_GOAL_STEPS) {
        const [x, y] = PARCHIS_GOAL_CENTERS[color][tokenIndex]!;
        standalone.push({ uid, color, tokenIndex, x, y });
        return;
      }
      if (steps <= PARCHIS_OUTER_MAX_STEPS) {
        const sq = getOuterSquare(color, steps)!;
        const cell = PARCHIS_OUTER_CELLS[sq]!;
        const key = `o-${sq}`;
        const existing = groupedByKey.get(key) ?? {
          isOuter: true,
          w: cell.w,
          h: cell.h,
          cx: cell.cx,
          cy: cell.cy,
          items: [],
        };
        existing.items.push({ uid, color, tokenIndex });
        groupedByKey.set(key, existing);
        return;
      }
      const cIdx = steps - 64;
      const cell = PARCHIS_CORRIDORS[color][cIdx];
      if (!cell) return;
      const key = `c-${color}-${cIdx}`;
      const existing = groupedByKey.get(key) ?? {
        isOuter: false,
        w: cell.w,
        h: cell.h,
        cx: cell.cx,
        cy: cell.cy,
        items: [],
      };
      existing.items.push({ uid, color, tokenIndex });
      groupedByKey.set(key, existing);
    });
  }

  const placed: PlacedToken[] = [...standalone];
  const barriers: BarrierPill[] = [];

  for (const [key, group] of groupedByKey.entries()) {
    const horiz = group.w > group.h;
    const isBarrier =
      group.isOuter &&
      group.items.length === 2 &&
      group.items[0]!.color === group.items[1]!.color;

    if (isBarrier) {
      const cMeta = PARCHIS_COLORS[group.items[0]!.color];
      barriers.push({
        key: `bar-${key}`,
        x: horiz ? group.cx - 21 : group.cx - 12.5,
        y: horiz ? group.cy - 12.5 : group.cy - 21,
        w: horiz ? 42 : 25,
        h: horiz ? 25 : 42,
        color: cMeta.hex,
      });
    }

    group.items.forEach((item, idx) => {
      let dx = 0;
      let dy = 0;
      if (group.items.length === 2) {
        if (horiz) {
          dx = idx === 0 ? -9 : 9;
        } else {
          dy = idx === 0 ? -9 : 9;
        }
      } else if (group.items.length > 2) {
        dx = idx % 2 === 0 ? -8 : 8;
        dy = idx < 2 ? -8 : 8;
      }
      placed.push({
        uid: item.uid,
        color: item.color,
        tokenIndex: item.tokenIndex,
        x: group.cx + dx,
        y: group.cy + dy,
      });
    });
  }

  // Solo destacar fichas del jugador en turno
  const legalByFrom = (t: PlacedToken) =>
    canAct &&
    t.uid === activeUid &&
    legalMoves.some(
      (m) =>
        m.tokenIndex === t.tokenIndex &&
        tokens[t.uid]?.[t.tokenIndex] === m.fromSteps
    );

  // Destinos legales para vista previa clara
  const destPreviews =
    canAct && activeUid && colors[activeUid]
      ? legalMoves
          .map((m) => {
            const ownerColor = colors[activeUid]!;
            if (m.toSteps === PARCHIS_GOAL_STEPS) {
              return {
                cx: 300,
                cy: 300,
                key: `d-${m.tokenIndex}`,
                tokenIndex: m.tokenIndex,
                willCapture: false,
                willGoal: true,
              };
            }
            if (m.toSteps <= PARCHIS_OUTER_MAX_STEPS) {
              const cell = PARCHIS_OUTER_CELLS[getOuterSquare(ownerColor, m.toSteps)!];
              return cell
                ? {
                    cx: cell.cx,
                    cy: cell.cy,
                    key: `d-${m.tokenIndex}`,
                    tokenIndex: m.tokenIndex,
                    willCapture: m.willCapture,
                    willGoal: m.willGoal,
                  }
                : null;
            }
            const cell = PARCHIS_CORRIDORS[ownerColor][m.toSteps - 64];
            return cell
              ? {
                  cx: cell.cx,
                  cy: cell.cy,
                  key: `d-${m.tokenIndex}`,
                  tokenIndex: m.tokenIndex,
                  willCapture: false,
                  willGoal: m.willGoal,
                }
              : null;
          })
          .filter(
            (
              x
            ): x is {
              cx: number;
              cy: number;
              key: string;
              tokenIndex: 0 | 1 | 2 | 3;
              willCapture: boolean;
              willGoal: boolean;
            } => x !== null
          )
      : [];

  return (
    <svg
      viewBox="-14 -14 628 628"
      className="h-auto w-full max-w-[540px] mx-auto rounded-2xl shadow-2xl select-none"
      role="img"
      aria-label="Tablero artesanal de Parchís español de 68 casillas"
    >
      <defs>
        <linearGradient id="parchis-frame" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#523320" />
          <stop offset="50%" stopColor="#3b2517" />
          <stop offset="100%" stopColor="#26170d" />
        </linearGradient>
        <linearGradient id="parchis-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="50%" stopColor="#d4a64a" />
          <stop offset="100%" stopColor="#92400e" />
        </linearGradient>
        {(Object.keys(HOUSE_GRADIENT_STOPS) as ParchisColor[]).map((c) => {
          const [c0, c1] = HOUSE_GRADIENT_STOPS[c];
          return (
            <radialGradient key={c} id={`house-${c}`} cx="35%" cy="30%" r="80%">
              <stop offset="0%" stopColor={c0} />
              <stop offset="100%" stopColor={c1} />
            </radialGradient>
          );
        })}
      </defs>

      {/* Marco exterior de nogal y filete dorado */}
      <rect x={-14} y={-14} width={628} height={628} rx={24} fill="url(#parchis-frame)" />
      <rect
        x={0}
        y={0}
        width={600}
        height={600}
        rx={8}
        fill="#f7efe0"
        stroke="#d4a64a"
        strokeWidth={2.5}
      />

      {/* 4 Casas ornamentadas */}
      {(Object.keys(PARCHIS_HOUSES) as ParchisColor[]).map((color) => {
        const meta = PARCHIS_COLORS[color];
        const house = PARCHIS_HOUSES[color];
        const [x, y, w, h] = house.box;
        const ownerUid = ownerByColor.get(color);
        const ownerName = ownerUid ? playerNames?.[ownerUid] : null;
        const isBottomHouse = y > 0;
        const badgeY = isBottomHouse ? y + h - 22 : y + 18;

        return (
          <g key={color}>
            <rect
              x={x}
              y={y}
              width={w}
              height={h}
              fill={`url(#house-${color})`}
              stroke="#3b2517"
              strokeWidth={1.6}
            />
            <circle
              cx={x + w / 2}
              cy={y + h / 2}
              r={84}
              fill="#fffdf8"
              stroke="rgba(255,255,255,0.85)"
              strokeWidth={4}
            />
            <circle
              cx={x + w / 2}
              cy={y + h / 2}
              r={77}
              fill="none"
              stroke={meta.hex}
              strokeWidth={3.5}
            />
            {house.slots.map(([sx, sy], i) => (
              <g key={i}>
                <circle
                  cx={sx}
                  cy={sy}
                  r={18}
                  fill="#ede5d4"
                  stroke={meta.hex}
                  strokeWidth={2}
                />
                <circle
                  cx={sx}
                  cy={sy}
                  r={13}
                  fill="#fcf8ef"
                  stroke="rgba(0,0,0,0.08)"
                  strokeWidth={1}
                />
              </g>
            ))}
            {ownerName && (
              <g>
                <rect
                  x={x + w / 2 - 58}
                  y={badgeY - 10}
                  width={116}
                  height={20}
                  rx={10}
                  fill="rgba(28, 25, 23, 0.72)"
                  stroke="rgba(255,255,255,0.5)"
                  strokeWidth={0.8}
                />
                <text
                  x={x + w / 2}
                  y={badgeY + 3.5}
                  fontSize={10}
                  fontWeight={700}
                  textAnchor="middle"
                  fill="#fffdf8"
                >
                  {ownerName.slice(0, 14)}
                </text>
              </g>
            )}
          </g>
        );
      })}

      {/* 68 casillas exteriores */}
      {PARCHIS_OUTER_CELLS.map((cell, sq) => {
        const isSafe = PARCHIS_SAFE_SET.has(sq);
        const startColor = (Object.keys(PARCHIS_COLORS) as ParchisColor[]).find(
          (c) => PARCHIS_COLORS[c].start === sq
        );
        const entryColor = (Object.keys(PARCHIS_COLORS) as ParchisColor[]).find(
          (c) => PARCHIS_COLORS[c].homeEntry === sq
        );
        const fill = startColor
          ? PARCHIS_COLORS[startColor].hex
          : isSafe
          ? '#ede3cc'
          : '#fcf8ef';

        return (
          <g key={sq}>
            <rect
              x={cell.x}
              y={cell.y}
              width={cell.w}
              height={cell.h}
              fill={fill}
              stroke="#5c4a3c"
              strokeWidth={1}
            />
            {startColor && (
              <>
                <circle
                  cx={cell.cx}
                  cy={cell.cy}
                  r={10.5}
                  fill="#fffdf8"
                  stroke="rgba(0,0,0,0.22)"
                  strokeWidth={1}
                />
                <polyline
                  points={START_CHEVRONS[startColor]}
                  fill="none"
                  stroke={PARCHIS_COLORS[startColor].hex}
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </>
            )}
            {isSafe && !startColor && (
              <g opacity={0.82}>
                <circle cx={cell.cx} cy={cell.cy} r={8.2} fill="none" stroke="#a68a5c" strokeWidth={1.6} />
                <circle cx={cell.cx} cy={cell.cy} r={3.6} fill="#a68a5c" />
              </g>
            )}
            {entryColor && (
              <polygon
                points={ENTRY_ARROWS[entryColor]}
                fill={PARCHIS_COLORS[entryColor].hex}
                stroke="#3b2517"
                strokeWidth={0.7}
              />
            )}
            <text
              x={cell.x + 3}
              y={cell.y + 8.5}
              fontSize={7}
              fill={startColor && startColor !== 'yellow' ? 'rgba(255,255,255,0.92)' : '#6e5c4a'}
              fontWeight={700}
            >
              {sq + 1}
            </text>
          </g>
        );
      })}

      {/* Pasillos de color (7 casillas cada uno) */}
      {(Object.keys(PARCHIS_CORRIDORS) as ParchisColor[]).map((color) => {
        const meta = PARCHIS_COLORS[color];
        return PARCHIS_CORRIDORS[color].map((cell, idx) => (
          <g key={`${color}-${idx}`}>
            <rect
              x={cell.x}
              y={cell.y}
              width={cell.w}
              height={cell.h}
              fill={meta.lightHex}
              stroke="#5c4a3c"
              strokeWidth={1}
            />
            <rect
              x={cell.x + 2}
              y={cell.y + 2}
              width={cell.w - 4}
              height={cell.h - 4}
              fill={meta.hex}
              opacity={0.18 + idx * 0.09}
              pointerEvents="none"
            />
          </g>
        ));
      })}

      {/* Meta central (4 triángulos brillantes + medallón dorado) */}
      <polygon points="240,360 360,360 300,300" fill={`url(#house-yellow)`} stroke="#d4a64a" strokeWidth={1.6} />
      <polygon points="360,240 360,360 300,300" fill={`url(#house-blue)`} stroke="#d4a64a" strokeWidth={1.6} />
      <polygon points="240,240 360,240 300,300" fill={`url(#house-red)`} stroke="#d4a64a" strokeWidth={1.6} />
      <polygon points="240,240 240,360 300,300" fill={`url(#house-green)`} stroke="#d4a64a" strokeWidth={1.6} />
      <circle cx={300} cy={300} r={14} fill="url(#parchis-gold)" stroke="#451a03" strokeWidth={1.5} />
      <polygon
        points="300,291 302.5,297 309,297.5 304,301.8 305.5,308 300,304.6 294.5,308 296,301.8 291,297.5 297.5,297"
        fill="#fffdf8"
        stroke="#92400e"
        strokeWidth={0.6}
      />

      {/* Destacados de barreras (puentes) */}
      {barriers.map((b) => (
        <rect
          key={b.key}
          x={b.x}
          y={b.y}
          width={b.w}
          height={b.h}
          rx={12}
          fill={b.color}
          fillOpacity={0.28}
          stroke={b.color}
          strokeWidth={1.8}
          pointerEvents="none"
        />
      ))}

      {/* Vistas previas interactivas de destino */}
      {destPreviews.map((d) => {
        const isFocused = focusToken === d.tokenIndex;
        const color = d.willCapture ? '#ef4444' : d.willGoal ? '#10b981' : '#f59e0b';
        return (
          <g key={d.key} pointerEvents="none">
            <circle
              cx={d.cx}
              cy={d.cy}
              r={isFocused ? 12 : 7.5}
              fill={color}
              fillOpacity={isFocused ? 0.35 : 0.2}
              stroke={color}
              strokeWidth={isFocused ? 2.6 : 1.6}
            />
            {isFocused && (
              <circle cx={d.cx} cy={d.cy} r={4} fill={color} />
            )}
          </g>
        );
      })}

      {/* Fichas 3D */}
      {placed.map((t) => {
        const clickable = legalByFrom(t);
        const isFocused = clickable && focusToken === t.tokenIndex;
        const meta = PARCHIS_COLORS[t.color];
        return (
          <g
            key={`${t.uid}-${t.tokenIndex}`}
            onClick={() => {
              if (clickable) onTokenClick(t.tokenIndex);
            }}
            onMouseEnter={() => {
              if (clickable) setHoveredToken(t.tokenIndex);
            }}
            onMouseLeave={() => {
              if (clickable) setHoveredToken((cur) => (cur === t.tokenIndex ? null : cur));
            }}
            style={{ cursor: clickable ? 'pointer' : 'default' }}
          >
            {clickable && (
              <circle
                cx={t.x}
                cy={t.y}
                r={isFocused ? 16 : 14.5}
                fill="none"
                stroke="#0f172a"
                strokeWidth={isFocused ? 2.8 : 2.2}
                strokeDasharray="3.5 2.2"
              >
                <animate
                  attributeName="stroke-dashoffset"
                  values="0;11.4"
                  dur="1.1s"
                  repeatCount="indefinite"
                />
              </circle>
            )}
            <circle cx={t.x + 1} cy={t.y + 2} r={10.8} fill="rgba(0,0,0,0.34)" />
            <circle
              cx={t.x}
              cy={t.y}
              r={10.8}
              fill={meta.hex}
              stroke={isFocused ? '#fffdf8' : '#1c1917'}
              strokeWidth={isFocused ? 2.4 : 1.7}
            />
            <circle
              cx={t.x}
              cy={t.y}
              r={8.2}
              fill="none"
              stroke="rgba(255,255,255,0.42)"
              strokeWidth={1}
              pointerEvents="none"
            />
            <ellipse
              cx={t.x - 3}
              cy={t.y - 3.6}
              rx={3.4}
              ry={1.9}
              transform={`rotate(-30 ${t.x - 3} ${t.y - 3.6})`}
              fill="rgba(255,255,255,0.48)"
              pointerEvents="none"
            />
            <text
              x={t.x}
              y={t.y + 3.5}
              textAnchor="middle"
              fontSize={9}
              fontWeight={800}
              fill={t.color === 'yellow' ? '#1c1917' : '#ffffff'}
              pointerEvents="none"
            >
              {t.tokenIndex + 1}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
