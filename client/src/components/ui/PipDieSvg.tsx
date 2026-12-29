const PIP_COORDS: Record<number, Array<[number, number]>> = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[28, 28], [50, 50], [72, 72]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
  6: [[28, 25], [72, 25], [28, 50], [72, 50], [28, 75], [72, 75]],
};

interface PipDieSvgProps {
  value: number;
  size?: number;
  className?: string;
}

export function PipDieSvg({ value, size = 48, className = '' }: PipDieSvgProps) {
  const clamped = Math.max(1, Math.min(6, Math.round(value)));
  const pips = PIP_COORDS[clamped] ?? PIP_COORDS[1]!;
  const gradId = `die-face-${clamped}`;
  const bevelId = `die-bevel-${clamped}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={`shrink-0 drop-shadow-md select-none ${className}`}
      role="img"
      aria-label={`Dado: ${clamped}`}
    >
      <defs>
        <linearGradient id={bevelId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fffdf7" />
          <stop offset="55%" stopColor="#efe7d5" />
          <stop offset="100%" stopColor="#c9bca4" />
        </linearGradient>
        <radialGradient id={gradId} cx="32%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="65%" stopColor="#f8f2e4" />
          <stop offset="100%" stopColor="#e2d6be" />
        </radialGradient>
      </defs>
      {/* Sombra base */}
      <rect x="6" y="10" width="88" height="86" rx="20" fill="#1c1917" opacity="0.22" />
      {/* Cuerpo biselado */}
      <rect
        x="5"
        y="4"
        width="90"
        height="90"
        rx="20"
        fill={`url(#${bevelId})`}
        stroke="#85755f"
        strokeWidth="2.5"
      />
      {/* Cara superior brillante */}
      <rect
        x="11"
        y="10"
        width="78"
        height="76"
        rx="15"
        fill={`url(#${gradId})`}
        stroke="rgba(255,255,255,0.65)"
        strokeWidth="1.5"
      />
      {/* Puntos grabados */}
      {pips.map(([cx, cy], idx) => (
        <g key={idx}>
          <circle
            cx={cx}
            cy={cy + 1.2}
            r={clamped === 1 ? 12 : 9.2}
            fill="rgba(255,255,255,0.75)"
          />
          <circle
            cx={cx}
            cy={cy}
            r={clamped === 1 ? 11.4 : 8.8}
            fill={clamped === 1 ? '#b91c1c' : '#1f1c19'}
          />
          <circle
            cx={cx - 2.6}
            cy={cy - 2.6}
            r={clamped === 1 ? 3 : 2.1}
            fill="rgba(255,255,255,0.28)"
          />
        </g>
      ))}
    </svg>
  );
}
