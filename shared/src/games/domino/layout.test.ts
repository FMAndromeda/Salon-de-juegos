import { describe, expect, it } from 'vitest';
import type { PlacedDominoTile } from './types.js';
import { computeDominoSnakeLayout } from './layout.js';

function buildFullDoubleSixChain(): PlacedDominoTile[] {
  // Cadena de 28 fichas con las 7 dobles repartidas en posiciones variadas
  const pairs: Array<[number, number]> = [
    [6, 6], [6, 5], [5, 5], [5, 4], [4, 4], [4, 3], [3, 3],
    [3, 2], [2, 2], [2, 1], [1, 1], [1, 0], [0, 0], [0, 6],
    [6, 4], [4, 2], [2, 0], [0, 5], [5, 3], [3, 1], [1, 6],
    [6, 3], [3, 0], [0, 4], [4, 1], [1, 5], [5, 2], [2, 6],
  ];
  return pairs.map(([left, right], i) => ({
    id: `t-${i}`,
    left,
    right,
    isDouble: left === right,
  }));
}

function overlaps(
  a: { cx: number; cy: number; w: number; h: number },
  b: { cx: number; cy: number; w: number; h: number }
): boolean {
  const ax1 = a.cx - a.w / 2;
  const ax2 = a.cx + a.w / 2;
  const ay1 = a.cy - a.h / 2;
  const ay2 = a.cy + a.h / 2;
  const bx1 = b.cx - b.w / 2;
  const bx2 = b.cx + b.w / 2;
  const by1 = b.cy - b.h / 2;
  const by2 = b.cy + b.h / 2;
  return ax1 < bx2 && ax2 > bx1 && ay1 < by2 && ay2 > by1;
}

describe('computeDominoSnakeLayout', () => {
  it('devuelve un layout vacío centrado y válido cuando la mesa no tiene fichas', () => {
    const layout = computeDominoSnakeLayout([]);
    expect(layout.tiles).toHaveLength(0);
    expect(layout.width).toBeGreaterThanOrEqual(440);
    expect(layout.height).toBeGreaterThanOrEqual(150);
  });

  it('distribuye las 28 fichas (incluidas las 7 dobles) sin solapamientos ni saltos bruscos', () => {
    const chain = buildFullDoubleSixChain();
    const layout = computeDominoSnakeLayout(chain);

    expect(layout.tiles).toHaveLength(28);
    expect(layout.tiles.some((r) => r.isTurn)).toBe(true);

    // Ningún par de fichas debe solaparse
    for (let i = 0; i < layout.tiles.length; i++) {
      for (let j = i + 1; j < layout.tiles.length; j++) {
        expect(
          overlaps(layout.tiles[i]!, layout.tiles[j]!),
          `Solapamiento entre ficha ${i} (${layout.tiles[i]!.tile.id}) y ${j} (${layout.tiles[j]!.tile.id})`
        ).toBe(false);
      }
    }

    // Continuidad razonable entre fichas adyacentes
    for (let i = 1; i < layout.tiles.length; i++) {
      const prev = layout.tiles[i - 1]!;
      const cur = layout.tiles[i]!;
      const dx = Math.abs(cur.cx - prev.cx);
      const dy = Math.abs(cur.cy - prev.cy);
      expect(dx).toBeLessThanOrEqual(75);
      expect(dy).toBeLessThanOrEqual(75);
    }

    // Los huecos de extremo no deben solaparse con ninguna ficha puesta
    for (const r of layout.tiles) {
      expect(overlaps(layout.leftSlot, r)).toBe(false);
      expect(overlaps(layout.rightSlot, r)).toBe(false);
    }
  });
});
