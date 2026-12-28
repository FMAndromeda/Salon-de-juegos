export type SudokuDifficulty = 'easy' | 'medium' | 'hard';

const TARGET_BLANKS: Record<SudokuDifficulty, number> = {
  easy: 38,
  medium: 47,
  hard: 53,
};

/** PRNG determinista Mulberry32 para semillas compartidas */
export function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function boxIndex(r: number, c: number): number {
  return Math.floor(r / 3) * 3 + Math.floor(c / 3);
}

function shuffleWithRng<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i]!;
    arr[i] = arr[j]!;
    arr[j] = tmp;
  }
  return arr;
}

function buildSolvedBoard(rng: () => number): number[] {
  const grid = new Array<number>(81).fill(0);
  const rows = new Int32Array(9);
  const cols = new Int32Array(9);
  const boxes = new Int32Array(9);

  function fill(pos: number): boolean {
    if (pos === 81) return true;
    const r = Math.floor(pos / 9);
    const c = pos % 9;
    const b = boxIndex(r, c);
    const used = rows[r]! | cols[c]! | boxes[b]!;
    const candidates = shuffleWithRng([1, 2, 3, 4, 5, 6, 7, 8, 9], rng);

    for (const num of candidates) {
      const bit = 1 << num;
      if ((used & bit) !== 0) continue;
      grid[pos] = num;
      rows[r]! |= bit;
      cols[c]! |= bit;
      boxes[b]! |= bit;
      if (fill(pos + 1)) return true;
      grid[pos] = 0;
      rows[r]! &= ~bit;
      cols[c]! &= ~bit;
      boxes[b]! &= ~bit;
    }
    return false;
  }

  fill(0);
  return grid;
}

/** Cuenta soluciones con poda MRV y máscaras de bits hasta `limit` */
export function countSudokuSolutions(grid: number[], limit = 2): number {
  const rows = new Int32Array(9);
  const cols = new Int32Array(9);
  const boxes = new Int32Array(9);

  for (let pos = 0; pos < 81; pos++) {
    const val = grid[pos] ?? 0;
    if (val === 0) continue;
    const r = Math.floor(pos / 9);
    const c = pos % 9;
    const b = boxIndex(r, c);
    const bit = 1 << val;
    if (((rows[r]! | cols[c]! | boxes[b]!) & bit) !== 0) return 0;
    rows[r]! |= bit;
    cols[c]! |= bit;
    boxes[b]! |= bit;
  }

  let solutions = 0;

  function search(): void {
    if (solutions >= limit) return;

    let bestPos = -1;
    let bestCount = 10;
    let bestMask = 0;

    for (let pos = 0; pos < 81; pos++) {
      if ((grid[pos] ?? 0) !== 0) continue;
      const r = Math.floor(pos / 9);
      const c = pos % 9;
      const b = boxIndex(r, c);
      const available = 0x3fe & ~(rows[r]! | cols[c]! | boxes[b]!);
      let count = 0;
      let tmp = available;
      while (tmp) {
        tmp &= tmp - 1;
        count++;
      }
      if (count === 0) return;
      if (count < bestCount) {
        bestCount = count;
        bestPos = pos;
        bestMask = available;
        if (count === 1) break;
      }
    }

    if (bestPos === -1) {
      solutions += 1;
      return;
    }

    const r = Math.floor(bestPos / 9);
    const c = bestPos % 9;
    const b = boxIndex(r, c);

    for (let num = 1; num <= 9; num++) {
      const bit = 1 << num;
      if ((bestMask & bit) === 0) continue;
      grid[bestPos] = num;
      rows[r]! |= bit;
      cols[c]! |= bit;
      boxes[b]! |= bit;
      search();
      grid[bestPos] = 0;
      rows[r]! &= ~bit;
      cols[c]! &= ~bit;
      boxes[b]! &= ~bit;
      if (solutions >= limit) return;
    }
  }

  search();
  return solutions;
}

export function generateSudoku(
  seed: number,
  difficulty: SudokuDifficulty
): { puzzle: string; solution: string; totalBlanks: number } {
  const rng = createSeededRng(seed);
  const solved = buildSolvedBoard(rng);
  const puzzle = [...solved];
  const indices = shuffleWithRng(
    Array.from({ length: 81 }, (_, i) => i),
    rng
  );

  const target = TARGET_BLANKS[difficulty];
  let blanks = 0;

  for (const idx of indices) {
    if (blanks >= target) break;
    const backup = puzzle[idx]!;
    puzzle[idx] = 0;
    if (countSudokuSolutions([...puzzle], 2) === 1) {
      blanks += 1;
    } else {
      puzzle[idx] = backup;
    }
  }

  return {
    puzzle: puzzle.join(''),
    solution: solved.join(''),
    totalBlanks: blanks,
  };
}

/** Devuelve los índices (0..80) que tienen conflicto en su fila, columna o caja 3x3 */
export function findSudokuConflicts(board: string): number[] {
  const conflicts = new Set<number>();

  const checkGroup = (indices: number[]) => {
    const seen = new Map<string, number[]>();
    for (const idx of indices) {
      const ch = board[idx];
      if (!ch || ch === '0') continue;
      const list = seen.get(ch) ?? [];
      list.push(idx);
      seen.set(ch, list);
    }
    for (const list of seen.values()) {
      if (list.length > 1) {
        for (const idx of list) conflicts.add(idx);
      }
    }
  };

  for (let r = 0; r < 9; r++) {
    checkGroup(Array.from({ length: 9 }, (_, c) => r * 9 + c));
  }
  for (let c = 0; c < 9; c++) {
    checkGroup(Array.from({ length: 9 }, (_, r) => r * 9 + c));
  }
  for (let br = 0; br < 3; br++) {
    for (let bc = 0; bc < 3; bc++) {
      const box: number[] = [];
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          box.push((br * 3 + r) * 9 + (bc * 3 + c));
        }
      }
      checkGroup(box);
    }
  }

  return Array.from(conflicts).sort((a, b) => a - b);
}

export function countFilledBlanks(board: string, puzzle: string): number {
  let filled = 0;
  for (let i = 0; i < 81; i++) {
    if (puzzle[i] === '0' && board[i] && board[i] !== '0') {
      filled += 1;
    }
  }
  return filled;
}

export function isValidSudokuBoardString(board: string, puzzle: string): boolean {
  if (!/^[0-9]{81}$/.test(board)) return false;
  for (let i = 0; i < 81; i++) {
    if (puzzle[i] !== '0' && board[i] !== puzzle[i]) {
      return false;
    }
  }
  return true;
}

export function hashDateToSeed(dateStr: string): number {
  let h = 2166136261;
  for (let i = 0; i < dateStr.length; i++) {
    h ^= dateStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0) || 42;
}
