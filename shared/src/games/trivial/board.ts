export const TRIVIAL_CATEGORIES = [
  'geografia',
  'entretenimiento',
  'historia',
  'arte_literatura',
  'ciencia',
  'deportes',
] as const;

export type TrivialCategory = (typeof TRIVIAL_CATEGORIES)[number];

export const TRIVIAL_CATEGORY_META: Record<
  TrivialCategory,
  { label: string; shortLabel: string; color: string }
> = {
  geografia: { label: 'Geografía', shortLabel: 'Geo', color: '#2563eb' },
  entretenimiento: { label: 'Entretenimiento', shortLabel: 'Entret.', color: '#ec4899' },
  historia: { label: 'Historia', shortLabel: 'Hist.', color: '#eab308' },
  arte_literatura: { label: 'Arte y Literatura', shortLabel: 'Arte', color: '#9333ea' },
  ciencia: { label: 'Ciencia y Naturaleza', shortLabel: 'Ciencia', color: '#16a34a' },
  deportes: { label: 'Deportes y Pasatiempos', shortLabel: 'Dep.', color: '#f97316' },
};

export const TRIVIAL_TEAM_IDS = ['team_1', 'team_2', 'team_3', 'team_4'] as const;
export type TrivialTeamId = (typeof TRIVIAL_TEAM_IDS)[number];

export const TRIVIAL_TEAM_META: Record<TrivialTeamId, { name: string; color: string }> = {
  team_1: { name: 'Equipo Rojo', color: '#ef4444' },
  team_2: { name: 'Equipo Azul', color: '#3b82f6' },
  team_3: { name: 'Equipo Verde', color: '#10b981' },
  team_4: { name: 'Equipo Dorado', color: '#f59e0b' },
};

export type TrivialSpaceKind = 'hub' | 'wedge' | 'normal' | 'roll_again';

export interface TrivialBoardSpace {
  id: string;
  kind: TrivialSpaceKind;
  category: TrivialCategory | null;
  neighbors: string[];
  spokeIndex: number | null;
  ringIndex: number | null;
  spokeStep: number | null;
  x: number;
  y: number;
}

const RING_RADIUS = 85;
const SPOKE_START_RADIUS = 22;
const SPOKE_STEP_RADIUS = 12.2;
const RING_COUNT = 42;

function roundCoord(n: number): number {
  return Math.round(n * 100) / 100;
}

function buildBoard(): TrivialBoardSpace[] {
  const spaces: TrivialBoardSpace[] = [];
  const byId = new Map<string, TrivialBoardSpace>();

  const add = (space: TrivialBoardSpace) => {
    spaces.push(space);
    byId.set(space.id, space);
  };

  // 1. Casilla central (hub)
  add({
    id: 'hub',
    kind: 'hub',
    category: null,
    neighbors: [],
    spokeIndex: null,
    ringIndex: null,
    spokeStep: null,
    x: 0,
    y: 0,
  });

  // 2. 6 radios de 5 casillas cada uno (30 casillas)
  for (let s = 0; s < 6; s++) {
    const theta = ((s * 60 - 90) * Math.PI) / 180;
    for (let k = 1; k <= 5; k++) {
      const r = SPOKE_START_RADIUS + (k - 1) * SPOKE_STEP_RADIUS;
      add({
        id: `spoke_${s}_${k}`,
        kind: 'normal',
        category: TRIVIAL_CATEGORIES[(s + k) % 6]!,
        neighbors: [],
        spokeIndex: s,
        ringIndex: null,
        spokeStep: k,
        x: roundCoord(Math.cos(theta) * r),
        y: roundCoord(Math.sin(theta) * r),
      });
    }
  }

  // 3. Anillo exterior de 42 casillas (6 quesitos + 12 vuelve a tirar + 24 normales)
  for (let s = 0; s < 6; s++) {
    const pattern: Array<{ kind: TrivialSpaceKind; category: TrivialCategory | null }> = [
      { kind: 'wedge', category: TRIVIAL_CATEGORIES[s]! },
      { kind: 'normal', category: TRIVIAL_CATEGORIES[(s + 1) % 6]! },
      { kind: 'roll_again', category: null },
      { kind: 'normal', category: TRIVIAL_CATEGORIES[(s + 2) % 6]! },
      { kind: 'normal', category: TRIVIAL_CATEGORIES[(s + 4) % 6]! },
      { kind: 'roll_again', category: null },
      { kind: 'normal', category: TRIVIAL_CATEGORIES[(s + 5) % 6]! },
    ];

    for (let offset = 0; offset < 7; offset++) {
      const ringIndex = s * 7 + offset;
      const theta = ((ringIndex * (360 / RING_COUNT) - 90) * Math.PI) / 180;
      const spec = pattern[offset]!;
      add({
        id: `ring_${ringIndex}`,
        kind: spec.kind,
        category: spec.category,
        neighbors: [],
        spokeIndex: offset === 0 ? s : null,
        ringIndex,
        spokeStep: null,
        x: roundCoord(Math.cos(theta) * RING_RADIUS),
        y: roundCoord(Math.sin(theta) * RING_RADIUS),
      });
    }
  }

  const connect = (a: string, b: string) => {
    const sa = byId.get(a);
    const sb = byId.get(b);
    if (!sa || !sb) return;
    if (!sa.neighbors.includes(b)) sa.neighbors.push(b);
    if (!sb.neighbors.includes(a)) sb.neighbors.push(a);
  };

  // Conexiones de los radios
  for (let s = 0; s < 6; s++) {
    connect('hub', `spoke_${s}_1`);
    for (let k = 1; k < 5; k++) {
      connect(`spoke_${s}_${k}`, `spoke_${s}_${k + 1}`);
    }
    connect(`spoke_${s}_5`, `ring_${s * 7}`);
  }

  // Conexiones del anillo exterior
  for (let i = 0; i < RING_COUNT; i++) {
    connect(`ring_${i}`, `ring_${(i + 1) % RING_COUNT}`);
  }

  return spaces;
}

export const TRIVIAL_BOARD_SPACES: readonly TrivialBoardSpace[] = buildBoard();

export const TRIVIAL_BOARD_MAP: ReadonlyMap<string, TrivialBoardSpace> = new Map(
  TRIVIAL_BOARD_SPACES.map((space) => [space.id, space])
);

/**
 * Devuelve todos los destinos alcanzables en exactamente `steps` movimientos
 * mediante caminos simples (sin retroceder sobre una casilla ya visitada en esta tirada).
 */
export function getReachableTrivialSpaces(startId: string, steps: number): string[] {
  if (steps <= 0 || !TRIVIAL_BOARD_MAP.has(startId)) return [];
  const results = new Set<string>();
  const visited = new Set<string>([startId]);

  function dfs(currentId: string, remaining: number): void {
    if (remaining === 0) {
      results.add(currentId);
      return;
    }
    const space = TRIVIAL_BOARD_MAP.get(currentId);
    if (!space) return;
    for (const nextId of space.neighbors) {
      if (visited.has(nextId)) continue;
      visited.add(nextId);
      dfs(nextId, remaining - 1);
      visited.delete(nextId);
    }
  }

  dfs(startId, steps);
  return Array.from(results).sort();
}
