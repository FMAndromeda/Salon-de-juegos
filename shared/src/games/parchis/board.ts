export type ParchisColor = 'yellow' | 'blue' | 'red' | 'green';

export interface ParchisColorMeta {
  id: ParchisColor;
  name: string;
  hex: string;
  lightHex: string;
  start: number; // 0..67
  homeEntry: number; // 0..67
}

export const PARCHIS_COLORS: Record<ParchisColor, ParchisColorMeta> = {
  yellow: {
    id: 'yellow',
    name: 'Amarillo',
    hex: '#eab308',
    lightHex: '#fef08a',
    start: 4,
    homeEntry: 67,
  },
  blue: {
    id: 'blue',
    name: 'Azul',
    hex: '#2563eb',
    lightHex: '#bfdbfe',
    start: 21,
    homeEntry: 16,
  },
  red: {
    id: 'red',
    name: 'Rojo',
    hex: '#dc2626',
    lightHex: '#fecaca',
    start: 38,
    homeEntry: 33,
  },
  green: {
    id: 'green',
    name: 'Verde',
    hex: '#16a34a',
    lightHex: '#bbf7d0',
    start: 55,
    homeEntry: 50,
  },
};

export const PARCHIS_COLOR_ORDER: ParchisColor[] = ['yellow', 'blue', 'red', 'green'];
export const PARCHIS_SAFES = [4, 11, 16, 21, 28, 33, 38, 45, 50, 55, 62, 67] as const;
export const PARCHIS_SAFE_SET = new Set<number>(PARCHIS_SAFES);

export const PARCHIS_OUTER_MAX_STEPS = 63;
export const PARCHIS_GOAL_STEPS = 71;

export function getOuterSquare(color: ParchisColor, steps: number): number | null {
  if (steps < 0 || steps > PARCHIS_OUTER_MAX_STEPS) return null;
  return (PARCHIS_COLORS[color].start + steps) % 68;
}

export function isSafeOuterSquare(sq: number): boolean {
  return PARCHIS_SAFE_SET.has(sq);
}

export function assignParchisColors(playerCount: number): ParchisColor[] {
  if (playerCount === 2) return ['yellow', 'red'];
  if (playerCount === 3) return ['yellow', 'blue', 'red'];
  return ['yellow', 'blue', 'red', 'green'];
}

export interface RectCell {
  x: number;
  y: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
}

function makeCell(x: number, y: number, w: number, h: number): RectCell {
  return { x, y, w, h, cx: x + w / 2, cy: y + h / 2 };
}

/** 68 casillas exteriores en sentido antihorario sobre viewBox 0 0 600 600 */
export function buildOuterCells(): RectCell[] {
  const cells: RectCell[] = [];
  // 0..7: brazo inferior derecho, subiendo hacia el centro
  for (let i = 0; i < 8; i++) cells.push(makeCell(320, 570 - i * 30, 40, 30));
  // 8..15: brazo derecho inferior, hacia la derecha
  for (let i = 0; i < 8; i++) cells.push(makeCell(360 + i * 30, 320, 30, 40));
  // 16: entrada azul
  cells.push(makeCell(570, 280, 30, 40));
  // 17..24: brazo derecho superior, hacia la izquierda
  for (let i = 0; i < 8; i++) cells.push(makeCell(570 - i * 30, 240, 30, 40));
  // 25..32: brazo superior derecho, subiendo
  for (let i = 0; i < 8; i++) cells.push(makeCell(320, 210 - i * 30, 40, 30));
  // 33: entrada roja
  cells.push(makeCell(280, 0, 40, 30));
  // 34..41: brazo superior izquierdo, bajando
  for (let i = 0; i < 8; i++) cells.push(makeCell(240, i * 30, 40, 30));
  // 42..49: brazo izquierdo superior, hacia la izquierda
  for (let i = 0; i < 8; i++) cells.push(makeCell(210 - i * 30, 240, 30, 40));
  // 50: entrada verde
  cells.push(makeCell(0, 280, 30, 40));
  // 51..58: brazo izquierdo inferior, hacia la derecha
  for (let i = 0; i < 8; i++) cells.push(makeCell(i * 30, 320, 30, 40));
  // 59..66: brazo inferior izquierdo, bajando
  for (let i = 0; i < 8; i++) cells.push(makeCell(240, 360 + i * 30, 40, 30));
  // 67: entrada amarilla
  cells.push(makeCell(280, 570, 40, 30));
  return cells;
}

export const PARCHIS_OUTER_CELLS: RectCell[] = buildOuterCells();

export const PARCHIS_CORRIDORS: Record<ParchisColor, RectCell[]> = {
  yellow: Array.from({ length: 7 }, (_, i) => makeCell(280, 540 - i * 30, 40, 30)),
  blue: Array.from({ length: 7 }, (_, i) => makeCell(540 - i * 30, 280, 30, 40)),
  red: Array.from({ length: 7 }, (_, i) => makeCell(280, 30 + i * 30, 40, 30)),
  green: Array.from({ length: 7 }, (_, i) => makeCell(30 + i * 30, 280, 30, 40)),
};

export const PARCHIS_HOUSES: Record<ParchisColor, { box: [number, number, number, number]; slots: Array<[number, number]> }> = {
  yellow: {
    box: [360, 360, 240, 240],
    slots: [
      [440, 440],
      [520, 440],
      [440, 520],
      [520, 520],
    ],
  },
  blue: {
    box: [360, 0, 240, 240],
    slots: [
      [440, 80],
      [520, 80],
      [440, 160],
      [520, 160],
    ],
  },
  red: {
    box: [0, 0, 240, 240],
    slots: [
      [80, 80],
      [160, 80],
      [80, 160],
      [160, 160],
    ],
  },
  green: {
    box: [0, 360, 240, 240],
    slots: [
      [80, 440],
      [160, 440],
      [80, 520],
      [160, 520],
    ],
  },
};

export const PARCHIS_GOAL_CENTERS: Record<ParchisColor, Array<[number, number]>> = {
  yellow: [
    [282, 344],
    [300, 344],
    [318, 344],
    [300, 326],
  ],
  blue: [
    [344, 282],
    [344, 300],
    [344, 318],
    [326, 300],
  ],
  red: [
    [282, 256],
    [300, 256],
    [318, 256],
    [300, 274],
  ],
  green: [
    [256, 282],
    [256, 300],
    [256, 318],
    [274, 300],
  ],
};
