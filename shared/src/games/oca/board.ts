export type OcaCellKind =
  | 'normal'
  | 'goose'
  | 'bridge'
  | 'inn'
  | 'dice'
  | 'well'
  | 'labyrinth'
  | 'prison'
  | 'skull'
  | 'goal';

export interface OcaBoardCell {
  number: number; // 1..63
  kind: OcaCellKind;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export const OCA_GOAL = 63;
export const OCA_GEESE = [5, 9, 14, 18, 23, 27, 32, 36, 41, 45, 50, 54, 59] as const;
export const OCA_BRIDGES: Record<number, number> = { 6: 12, 12: 6 };
export const OCA_DICE: Record<number, number> = { 26: 53, 53: 26 };
export const OCA_INN = 19;
export const OCA_WELL = 31;
export const OCA_LABYRINTH = 42;
export const OCA_LABYRINTH_TO = 30;
export const OCA_PRISON = 56;
export const OCA_SKULL = 58;

export const OCA_PLAYER_COLORS = [
  '#f59e0b',
  '#3b82f6',
  '#ef4444',
  '#22c55e',
  '#a855f7',
  '#ec4899',
];

export function getOcaCellKind(n: number): OcaCellKind {
  if (n === OCA_GOAL) return 'goal';
  if ((OCA_GEESE as readonly number[]).includes(n)) return 'goose';
  if (n === 6 || n === 12) return 'bridge';
  if (n === OCA_INN) return 'inn';
  if (n === 26 || n === 53) return 'dice';
  if (n === OCA_WELL) return 'well';
  if (n === OCA_LABYRINTH) return 'labyrinth';
  if (n === OCA_PRISON) return 'prison';
  if (n === OCA_SKULL) return 'skull';
  return 'normal';
}

export function getOcaCellLabel(kind: OcaCellKind): string {
  switch (kind) {
    case 'goose': return 'Oca';
    case 'bridge': return 'Puente';
    case 'inn': return 'Posada';
    case 'dice': return 'Dados';
    case 'well': return 'Pozo';
    case 'labyrinth': return 'Laberinto';
    case 'prison': return 'Cárcel';
    case 'skull': return 'Calavera';
    case 'goal': return 'Jardín';
    default: return '';
  }
}

export function getNextGoose(n: number): number | null {
  const idx = (OCA_GEESE as readonly number[]).indexOf(n);
  if (idx === -1) return null;
  return OCA_GEESE[idx + 1] ?? OCA_GOAL;
}

/** Genera las 63 casillas en espiral rectangular perfecta (9 columnas × 7 filas) */
export function buildOcaBoard(): OcaBoardCell[] {
  const cols = 9;
  const rows = 7;
  const cellW = 64;
  const cellH = 64;
  const padX = 12;
  const padY = 12;

  const visited = Array.from({ length: rows }, () => Array<boolean>(cols).fill(false));
  const dirs: Array<[number, number]> = [
    [0, 1], // derecha
    [-1, 0], // arriba
    [0, -1], // izquierda
    [1, 0], // abajo
  ];

  let r = rows - 1;
  let c = 0;
  let dir = 0;
  const cells: OcaBoardCell[] = [];

  for (let n = 1; n <= OCA_GOAL; n++) {
    visited[r]![c] = true;
    const kind = getOcaCellKind(n);
    cells.push({
      number: n,
      kind,
      label: getOcaCellLabel(kind),
      x: padX + c * cellW,
      y: padY + r * cellH,
      w: cellW - 2,
      h: cellH - 2,
    });

    if (n === OCA_GOAL) break;

    const [dr, dc] = dirs[dir]!;
    const nr = r + dr;
    const nc = c + dc;
    if (nr < 0 || nr >= rows || nc < 0 || nc >= cols || visited[nr]![nc]) {
      dir = (dir + 1) % 4;
      const [ndr, ndc] = dirs[dir]!;
      r += ndr;
      c += ndc;
    } else {
      r = nr;
      c = nc;
    }
  }

  return cells;
}

export const OCA_BOARD_CELLS: OcaBoardCell[] = buildOcaBoard();
export const OCA_BOARD_VIEWBOX = '0 0 600 472';
