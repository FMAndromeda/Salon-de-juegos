import { describe, expect, it } from 'vitest';
import {
  generateRandomFleet,
  getFleetSpec,
  validateFleetPlacement,
} from './fleet.js';

describe('hundir-flota fleet helpers', () => {
  it('genera flotas aleatorias válidas en 8×8 y 10×10 con y sin adyacencia', () => {
    let seed = 42;
    const rng = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0x100000000;
    };
    for (const size of [8, 10] as const) {
      for (const noAdj of [false, true]) {
        const fleet = generateRandomFleet(size, noAdj, rng);
        expect(fleet).toHaveLength(getFleetSpec(size).length);
        expect(validateFleetPlacement(fleet, size, noAdj)).toEqual({ ok: true });
      }
    }
  });

  it('rechaza barcos solapados, fuera de tablero o adyacentes cuando noAdjacentShips está activo', () => {
    const overlap = validateFleetPlacement(
      [
        { type: 'carrier', row: 0, col: 0, orientation: 'h' },
        { type: 'battleship', row: 0, col: 2, orientation: 'v' },
        { type: 'cruiser', row: 3, col: 0, orientation: 'h' },
        { type: 'submarine', row: 5, col: 0, orientation: 'h' },
        { type: 'destroyer', row: 7, col: 0, orientation: 'h' },
      ],
      10,
      false
    );
    expect(overlap.ok).toBe(false);

    const outOfBounds = validateFleetPlacement(
      [
        { type: 'carrier', row: 0, col: 8, orientation: 'h' },
        { type: 'battleship', row: 2, col: 0, orientation: 'h' },
        { type: 'cruiser', row: 4, col: 0, orientation: 'h' },
        { type: 'submarine', row: 6, col: 0, orientation: 'h' },
        { type: 'destroyer', row: 8, col: 0, orientation: 'h' },
      ],
      10,
      false
    );
    expect(outOfBounds.ok).toBe(false);

    const adjacent = validateFleetPlacement(
      [
        { type: 'battleship', row: 0, col: 0, orientation: 'h' },
        { type: 'cruiser', row: 1, col: 0, orientation: 'h' },
        { type: 'submarine', row: 4, col: 0, orientation: 'h' },
        { type: 'destroyer', row: 6, col: 0, orientation: 'h' },
      ],
      8,
      true
    );
    expect(adjacent.ok).toBe(false);
  });
});
