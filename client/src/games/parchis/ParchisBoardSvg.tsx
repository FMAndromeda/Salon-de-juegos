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
}

interface PlacedToken {
  uid: string;
  color: ParchisColor;
  tokenIndex: 0 | 1 | 2 | 3;
  x: number;
  y: number;
  isLegal: boolean;
}

export function ParchisBoardSvg({
  playerOrder,
  activeUid,
  colors,
  tokens,
  legalMoves,
  canAct,
  onTokenClick,
}: ParchisBoardSvgProps) {
  const legalSet = new Set(legalMoves.map((m) => m.tokenIndex));

  const groupedByKey = new Map<string, Array<{ uid: string; color: ParchisColor; tokenIndex: 0 | 1 | 2 | 3; cx: number; cy: number }>>();
  const standalone: PlacedToken[] = [];

  for (const uid of playerOrder) {
    const color = colors[uid];
    const list = tokens[uid];
    if (!color || !list) continue;
    list.forEach((steps, rawIdx) => {
      const tokenIndex = rawIdx as 0 | 1 | 2 | 3;
      if (steps === -1) {
        const [x, y] = PARCHIS_HOUSES[color].slots[tokenIndex]!;
        standalone.push({
          uid,
          color,
          tokenIndex,
          x,
          y,
          isLegal:
            canAct &&
            uid === activeUid &&
            legalSet.has(tokenIndex) &&
            legalMoves.some((m) => m.tokenIndex === tokenIndex && m.fromSteps === -1),
        });
        return;
      }
      if (steps >= PARCHIS_GOAL_STEPS) {
        const [x, y] = PARCHIS_GOAL_CENTERS[color][tokenIndex]!;
        standalone.push({ uid, color, tokenIndex, x, y, isLegal: false });
        return;
      }
      if (steps <= PARCHIS_OUTER_MAX_STEPS) {
        const sq = getOuterSquare(color, steps)!;
        const cell = PARCHIS_OUTER_CELLS[sq]!;
        const key = `o-${sq}`;
        const arr = groupedByKey.get(key) ?? [];
        arr.push({ uid, color, tokenIndex, cx: cell.cx, cy: cell.cy });
        groupedByKey.set(key, arr);
        return;
      }
      const cIdx = steps - 64;
      const cell = PARCHIS_CORRIDORS[color][cIdx];
      if (!cell) return;
      const key = `c-${color}-${cIdx}`;
      const arr = groupedByKey.get(key) ?? [];
      arr.push({ uid, color, tokenIndex, cx: cell.cx, cy: cell.cy });
      groupedByKey.set(key, arr);
    });
  }

  const placed: PlacedToken[] = [...standalone];
  for (const group of groupedByKey.values()) {
    group.forEach((item, idx) => {
      const dx = group.length === 1 ? 0 : idx % 2 === 0 ? -7 : 7;
      const dy = group.length <= 2 ? 0 : idx < 2 ? -7 : 7;
      placed.push({
        uid: item.uid,
        color: item.color,
        tokenIndex: item.tokenIndex,
        x: item.cx + dx,
        y: item.cy + dy,
        isLegal: canAct && item.uid === activeUid && legalSet.has(item.tokenIndex),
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
  const destDots =
    canAct && activeUid && colors[activeUid]
      ? legalMoves
          .map((m) => {
            const ownerColor = colors[activeUid]!;
            if (m.toSteps === PARCHIS_GOAL_STEPS) return null;
            if (m.toSteps <= PARCHIS_OUTER_MAX_STEPS) {
              const cell = PARCHIS_OUTER_CELLS[getOuterSquare(ownerColor, m.toSteps)!];
              return cell ? { cx: cell.cx, cy: cell.cy, key: `d-${m.tokenIndex}` } : null;
            }
            const cell = PARCHIS_CORRIDORS[ownerColor][m.toSteps - 64];
            return cell ? { cx: cell.cx, cy: cell.cy, key: `d-${m.tokenIndex}` } : null;
          })
          .filter((x): x is { cx: number; cy: number; key: string } => x !== null)
      : [];

  return (
    <svg
      viewBox="0 0 600 600"
      className="h-auto w-full max-w-[460px] mx-auto rounded-2xl border-2 border-[var(--border)] bg-[#f8f4ec] shadow-lg"
      role="img"
      aria-label="Tablero de Parchís español de 68 casillas"
    >
      {/* 4 Casas */}
      {(Object.keys(PARCHIS_HOUSES) as ParchisColor[]).map((color) => {
        const meta = PARCHIS_COLORS[color];
        const house = PARCHIS_HOUSES[color];
        const [x, y, w, h] = house.box;
        return (
          <g key={color}>
            <rect x={x} y={y} width={w} height={h} fill={meta.lightHex} stroke="#44403c" strokeWidth={1.5} />
            <circle cx={x + w / 2} cy={y + h / 2} r={88} fill="#ffffff" stroke={meta.hex} strokeWidth={6} />
            {house.slots.map(([sx, sy], i) => (
              <circle key={i} cx={sx} cy={sy} r={16} fill="#f5f5f4" stroke={meta.hex} strokeWidth={2} />
            ))}
          </g>
        );
      })}

      {/* 68 casillas exteriores */}
      {PARCHIS_OUTER_CELLS.map((cell, sq) => {
        const isSafe = PARCHIS_SAFE_SET.has(sq);
        const startColor = (Object.keys(PARCHIS_COLORS) as ParchisColor[]).find(
          (c) => PARCHIS_COLORS[c].start === sq
        );
        const fill = startColor ? PARCHIS_COLORS[startColor].lightHex : isSafe ? '#e7e5e4' : '#ffffff';
        return (
          <g key={sq}>
            <rect
              x={cell.x}
              y={cell.y}
              width={cell.w}
              height={cell.h}
              fill={fill}
              stroke="#57534e"
              strokeWidth={1}
            />
            {isSafe && !startColor && (
              <circle cx={cell.cx} cy={cell.cy} r={5} fill="#a8a29e" opacity={0.6} />
            )}
            <text
              x={cell.x + 3}
              y={cell.y + 9}
              fontSize={7.5}
              fill="#78716c"
              fontWeight={600}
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
          <rect
            key={`${color}-${idx}`}
            x={cell.x}
            y={cell.y}
            width={cell.w}
            height={cell.h}
            fill={meta.lightHex}
            stroke="#57534e"
            strokeWidth={1}
          />
        ));
      })}

      {/* Meta central (4 triángulos) */}
      <polygon points="240,360 360,360 300,300" fill={PARCHIS_COLORS.yellow.hex} stroke="#44403c" strokeWidth={1.2} />
      <polygon points="360,240 360,360 300,300" fill={PARCHIS_COLORS.blue.hex} stroke="#44403c" strokeWidth={1.2} />
      <polygon points="240,240 360,240 300,300" fill={PARCHIS_COLORS.red.hex} stroke="#44403c" strokeWidth={1.2} />
      <polygon points="240,240 240,360 300,300" fill={PARCHIS_COLORS.green.hex} stroke="#44403c" strokeWidth={1.2} />
      <circle cx={300} cy={300} r={10} fill="#ffffff" stroke="#44403c" strokeWidth={1.5} />

      {/* Puntos guía de destino */}
      {destDots.map((d) => (
        <circle
          key={d.key}
          cx={d.cx}
          cy={d.cy}
          r={6}
          fill="#111827"
          opacity={0.35}
        />
      ))}

      {/* Fichas */}
      {placed.map((t) => {
        const clickable = legalByFrom(t);
        const meta = PARCHIS_COLORS[t.color];
        return (
          <g
            key={`${t.uid}-${t.tokenIndex}`}
            onClick={() => {
              if (clickable) onTokenClick(t.tokenIndex);
            }}
            style={{ cursor: clickable ? 'pointer' : 'default' }}
          >
            {clickable && (
              <circle
                cx={t.x}
                cy={t.y}
                r={14}
                fill="none"
                stroke="#0f172a"
                strokeWidth={2.5}
                strokeDasharray="3 2"
              />
            )}
            <circle
              cx={t.x}
              cy={t.y}
              r={10.5}
              fill={meta.hex}
              stroke="#1c1917"
              strokeWidth={1.8}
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
