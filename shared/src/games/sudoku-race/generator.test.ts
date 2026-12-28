import { describe, expect, it } from 'vitest';
import {
  countFilledBlanks,
  countSudokuSolutions,
  findSudokuConflicts,
  generateSudoku,
  isValidSudokuBoardString,
} from './generator.js';

describe('sudoku-race generator', () => {
  it('es determinista para la misma semilla y genera solución única', () => {
    const a = generateSudoku(123456, 'easy');
    const b = generateSudoku(123456, 'easy');
    expect(a.puzzle).toBe(b.puzzle);
    expect(a.solution).toBe(b.solution);
    expect(a.puzzle).toHaveLength(81);
    expect(a.solution).toHaveLength(81);
    expect(findSudokuConflicts(a.solution)).toEqual([]);
    expect(
      countSudokuSolutions(
        a.puzzle.split('').map(Number),
        2
      )
    ).toBe(1);
    expect(isValidSudokuBoardString(a.solution, a.puzzle)).toBe(true);
    expect(countFilledBlanks(a.solution, a.puzzle)).toBe(a.totalBlanks);
  });

  it('genera niveles medio y difícil rápidamente con solución única', () => {
    const t0 = Date.now();
    const med = generateSudoku(9988, 'medium');
    const hard = generateSudoku(7766, 'hard');
    const elapsed = Date.now() - t0;

    expect(elapsed).toBeLessThan(1500);
    expect(med.totalBlanks).toBeGreaterThanOrEqual(40);
    expect(hard.totalBlanks).toBeGreaterThanOrEqual(45);
    expect(countSudokuSolutions(hard.puzzle.split('').map(Number), 2)).toBe(1);
  });

  it('detecta conflictos de fila, columna y caja 3x3', () => {
    const board = '55' + '0'.repeat(79);
    expect(findSudokuConflicts(board)).toEqual([0, 1]);
  });
});
