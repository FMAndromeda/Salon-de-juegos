import {
  TRIVIAL_BOARD_SPACES,
  TRIVIAL_CATEGORIES,
  TRIVIAL_CATEGORY_META,
  type TrivialBoardTeamState,
  type TrivialCategory,
} from '@salon/shared';

interface TrivialBoardSvgProps {
  teams: TrivialBoardTeamState[];
  validDestinations: string[];
  canChoose: boolean;
  onSelectSpace: (spaceId: string) => void;
}

/** Mini ficha quesito SVG (usada en el tablero y en el marcador de equipos) */
export function QuesitoPieSvg({
  wedges,
  rimColor,
  size = 28,
}: {
  wedges: TrivialCategory[];
  rimColor: string;
  size?: number;
}) {
  const cx = 16;
  const cy = 16;
  const r = 12;

  return (
    <svg width={size} height={size} viewBox="0 0 32 32" className="shrink-0 drop-shadow-sm">
      <circle cx={cx} cy={cy} r={14.5} fill={rimColor} stroke="#ffffff" strokeWidth="1.5" />
      <circle cx={cx} cy={cy} r={r} fill="#181533" />
      {TRIVIAL_CATEGORIES.map((cat, idx) => {
        const start = ((idx * 60 - 90) * Math.PI) / 180;
        const end = (((idx + 1) * 60 - 90) * Math.PI) / 180;
        const x1 = cx + r * Math.cos(start);
        const y1 = cy + r * Math.sin(start);
        const x2 = cx + r * Math.cos(end);
        const y2 = cy + r * Math.sin(end);
        const filled = wedges.includes(cat);
        return (
          <path
            key={cat}
            d={`M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2} Z`}
            fill={filled ? TRIVIAL_CATEGORY_META[cat].color : 'rgba(255,255,255,0.12)'}
            stroke="#0f0e21"
            strokeWidth="0.9"
          />
        );
      })}
    </svg>
  );
}

export function TrivialBoardSvg({
  teams,
  validDestinations,
  canChoose,
  onSelectSpace,
}: TrivialBoardSvgProps) {
  const validSet = new Set(validDestinations);

  // Agrupar equipos por casilla para desplazar fichas si coinciden
  const teamsBySpace = new Map<string, TrivialBoardTeamState[]>();
  for (const t of teams) {
    const list = teamsBySpace.get(t.position) ?? [];
    list.push(t);
    teamsBySpace.set(t.position, list);
  }

  return (
    <div className="mx-auto w-full max-w-[420px] select-none">
      <svg
        viewBox="-106 -106 212 212"
        className="h-auto w-full drop-shadow-xl"
        role="img"
        aria-label="Tablero circular de Trivial con quesitos"
      >
        {/* Fondo estilo rueda de la caja clásica */}
        <circle cx="0" cy="0" r="102" fill="#171433" stroke="#d4a017" strokeWidth="2.5" />
        <circle cx="0" cy="0" r="96" fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="1" />

        {/* Guía del anillo y radios */}
        <circle cx="0" cy="0" r="85" fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="10.5" />
        {[0, 1, 2, 3, 4, 5].map((s) => {
          const theta = ((s * 60 - 90) * Math.PI) / 180;
          const x2 = Math.cos(theta) * 85;
          const y2 = Math.sin(theta) * 85;
          return (
            <line
              key={s}
              x1="0"
              y1="0"
              x2={x2}
              y2={y2}
              stroke="rgba(255,255,255,0.18)"
              strokeWidth="10"
              strokeLinecap="round"
            />
          );
        })}

        {/* Casillas */}
        {TRIVIAL_BOARD_SPACES.map((space) => {
          const isValid = validSet.has(space.id);
          const color = space.category ? TRIVIAL_CATEGORY_META[space.category].color : '#1f2347';

          const handleClick = () => {
            if (isValid && canChoose) onSelectSpace(space.id);
          };

          if (space.kind === 'hub') {
            return (
              <g
                key={space.id}
                onClick={handleClick}
                className={isValid && canChoose ? 'cursor-pointer' : undefined}
              >
                {isValid && (
                  <circle
                    cx="0"
                    cy="0"
                    r="17.5"
                    fill="none"
                    stroke="#fef08a"
                    strokeWidth="2.5"
                    className="animate-pulse"
                  />
                )}
                <circle cx="0" cy="0" r="14.5" fill="#0f0d24" stroke="#f59e0b" strokeWidth="1.6" />
                {TRIVIAL_CATEGORIES.map((cat, idx) => {
                  const start = ((idx * 60 - 90) * Math.PI) / 180;
                  const end = (((idx + 1) * 60 - 90) * Math.PI) / 180;
                  const r = 12.2;
                  const x1 = r * Math.cos(start);
                  const y1 = r * Math.sin(start);
                  const x2 = r * Math.cos(end);
                  const y2 = r * Math.sin(end);
                  return (
                    <path
                      key={cat}
                      d={`M 0 0 L ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2} Z`}
                      fill={TRIVIAL_CATEGORY_META[cat].color}
                      stroke="#0f0d24"
                      strokeWidth="0.9"
                    />
                  );
                })}
                <circle cx="0" cy="0" r="3.4" fill="#fef3c7" stroke="#0f0d24" strokeWidth="0.7" />
              </g>
            );
          }

          if (space.kind === 'wedge') {
            return (
              <g
                key={space.id}
                onClick={handleClick}
                className={isValid && canChoose ? 'cursor-pointer' : undefined}
              >
                {isValid && (
                  <circle
                    cx={space.x}
                    cy={space.y}
                    r="11.2"
                    fill="none"
                    stroke="#fef08a"
                    strokeWidth="2.5"
                    className="animate-pulse"
                  />
                )}
                <circle
                  cx={space.x}
                  cy={space.y}
                  r="8.4"
                  fill={color}
                  stroke="#ffffff"
                  strokeWidth="1.6"
                />
                <polygon
                  points={`${space.x},${space.y - 4.3} ${space.x - 4},${space.y + 3.2} ${space.x + 4},${space.y + 3.2}`}
                  fill="rgba(255,255,255,0.9)"
                />
              </g>
            );
          }

          if (space.kind === 'roll_again') {
            return (
              <g
                key={space.id}
                onClick={handleClick}
                className={isValid && canChoose ? 'cursor-pointer' : undefined}
              >
                {isValid && (
                  <circle
                    cx={space.x}
                    cy={space.y}
                    r="8.6"
                    fill="none"
                    stroke="#fef08a"
                    strokeWidth="2.2"
                    className="animate-pulse"
                  />
                )}
                <circle
                  cx={space.x}
                  cy={space.y}
                  r="5.6"
                  fill="#262b54"
                  stroke="#f59e0b"
                  strokeWidth="1.1"
                />
                <text
                  x={space.x}
                  y={space.y + 2.2}
                  textAnchor="middle"
                  fontSize="6"
                  fill="#fde68a"
                  fontWeight="700"
                >
                  ↺
                </text>
              </g>
            );
          }

          return (
            <g
              key={space.id}
              onClick={handleClick}
              className={isValid && canChoose ? 'cursor-pointer' : undefined}
            >
              {isValid && (
                <circle
                  cx={space.x}
                  cy={space.y}
                  r="8"
                  fill="none"
                  stroke="#fef08a"
                  strokeWidth="2.2"
                  className="animate-pulse"
                />
              )}
              <circle
                cx={space.x}
                cy={space.y}
                r="5.1"
                fill={color}
                stroke="#0f0e21"
                strokeWidth="0.9"
              />
            </g>
          );
        })}

        {/* Fichas de los equipos (quesito en miniatura) */}
        {Array.from(teamsBySpace.entries()).map(([spaceId, occupants]) => {
          const base = TRIVIAL_BOARD_SPACES.find((s) => s.id === spaceId);
          if (!base) return null;
          return occupants.map((team, idx) => {
            const total = occupants.length;
            const angle = total === 1 ? 0 : (idx / total) * 2 * Math.PI - Math.PI / 2;
            const offset = total === 1 ? 0 : 6.2;
            const tx = base.x + Math.cos(angle) * offset;
            const ty = base.y + Math.sin(angle) * offset;
            const r = 6.3;

            return (
              <g key={team.id} transform={`translate(${tx}, ${ty})`} className="pointer-events-none">
                <circle cx="0" cy="0" r={r + 1.5} fill={team.color} stroke="#ffffff" strokeWidth="1.2" />
                <circle cx="0" cy="0" r={r} fill="#181533" />
                {TRIVIAL_CATEGORIES.map((cat, wIdx) => {
                  const start = ((wIdx * 60 - 90) * Math.PI) / 180;
                  const end = (((wIdx + 1) * 60 - 90) * Math.PI) / 180;
                  const x1 = r * Math.cos(start);
                  const y1 = r * Math.sin(start);
                  const x2 = r * Math.cos(end);
                  const y2 = r * Math.sin(end);
                  return (
                    <path
                      key={cat}
                      d={`M 0 0 L ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2} Z`}
                      fill={team.wedges.includes(cat) ? TRIVIAL_CATEGORY_META[cat].color : 'rgba(255,255,255,0.16)'}
                      stroke="#0f0e21"
                      strokeWidth="0.45"
                    />
                  );
                })}
              </g>
            );
          });
        })}
      </svg>
    </div>
  );
}
