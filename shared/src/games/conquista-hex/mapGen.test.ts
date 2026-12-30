import { describe, expect, it } from 'vitest';
import { areFriendlyHexesConnected, generateHexMap } from './mapGen.js';

function makeRng(seedStart: number) {
  let seed = seedStart;
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
}

describe('conquista-hex mapGen', () => {
  it('genera mapas conexos de 20 y 28 hexágonos con vecinos simétricos y reparto justo', () => {
    for (const mapSize of ['compact', 'standard'] as const) {
      const expectedCount = mapSize === 'compact' ? 20 : 28;
      for (const playerCount of [2, 3, 4]) {
        const players = Array.from({ length: playerCount }, (_, i) => `u${i + 1}`);
        for (let seed = 1; seed <= 5; seed++) {
          const map = generateHexMap(mapSize, players, makeRng(seed * 97 + playerCount));
          const list = Object.values(map.territories);
          expect(list).toHaveLength(expectedCount);

          // Simetría de vecinos y grado >= 1
          for (const t of list) {
            expect(t.neighbors.length).toBeGreaterThanOrEqual(2);
            for (const nb of t.neighbors) {
              expect(map.territories[nb]?.neighbors).toContain(t.id);
            }
          }

          // Una sola componente conexa
          const visited = new Set<string>([list[0]!.id]);
          const q = [list[0]!.id];
          while (q.length > 0) {
            const cur = q.shift()!;
            for (const nb of map.territories[cur]!.neighbors) {
              if (!visited.has(nb)) {
                visited.add(nb);
                q.push(nb);
              }
            }
          }
          expect(visited.size).toBe(expectedCount);

          // Regiones cubren todos los hexágonos
          const regHexes = map.regions.flatMap((r) => r.hexIds);
          expect(new Set(regHexes).size).toBe(expectedCount);

          // Reparto equitativo
          const expectedEach = Math.floor(expectedCount / playerCount);
          for (const uid of players) {
            const owned = list.filter((t) => t.ownerId === uid);
            expect(owned).toHaveLength(expectedEach);
            expect(owned.filter((t) => t.isCapital)).toHaveLength(1);
          }
        }
      }
    }
  });

  it('valida conectividad BFS solo a través de hexágonos propios', () => {
    const t = {
      a: { id: 'a', q: 0, r: 0, x: 0, y: 0, regionId: 'r1', neighbors: ['b'], ownerId: 'u1', troops: 3, isCapital: false },
      b: { id: 'b', q: 1, r: 0, x: 1, y: 0, regionId: 'r1', neighbors: ['a', 'c'], ownerId: 'u1', troops: 2, isCapital: false },
      c: { id: 'c', q: 2, r: 0, x: 2, y: 0, regionId: 'r1', neighbors: ['b'], ownerId: 'u1', troops: 2, isCapital: false },
    };
    expect(areFriendlyHexesConnected(t, 'u1', 'a', 'c')).toBe(true);
    const broken = { ...t, b: { ...t.b, ownerId: 'u2' } };
    expect(areFriendlyHexesConnected(broken, 'u1', 'a', 'c')).toBe(false);
  });
});
