import type { HexRegionDef, HexTerritoryState } from './types.js';

export const HEX_SIZE = 38;

const AXIAL_DIRS: ReadonlyArray<[number, number]> = [
  [1, 0],
  [1, -1],
  [0, -1],
  [-1, 0],
  [-1, 1],
  [0, 1],
];

const REGION_TEMPLATES: ReadonlyArray<{ id: string; name: string; color: string; bonus: number }> = [
  { id: 'r1', name: 'Norte Helado', color: '#38bdf8', bonus: 2 },
  { id: 'r2', name: 'Valle Dorado', color: '#facc15', bonus: 2 },
  { id: 'r3', name: 'Costa Esmeralda', color: '#34d399', bonus: 3 },
  { id: 'r4', name: 'Sierra Carmesí', color: '#fb7185', bonus: 2 },
  { id: 'r5', name: 'Islas del Sur', color: '#a78bfa', bonus: 2 },
];

function hexKey(q: number, r: number): string {
  return `${q},${r}`;
}

function axialToPixel(q: number, r: number): { x: number; y: number } {
  return {
    x: HEX_SIZE * Math.sqrt(3) * (q + r / 2),
    y: HEX_SIZE * 1.5 * r,
  };
}

function distSq(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
}

function hexDistance(q: number, r: number): number {
  return (Math.abs(q) + Math.abs(q + r) + Math.abs(r)) / 2;
}

function buildCoordSet(targetCount: 20 | 28, rng: () => number): Array<{ q: number; r: number }> {
  const candidates: Array<{ q: number; r: number; d: number }> = [];
  const maxR = 3;
  for (let q = -maxR; q <= maxR; q++) {
    for (let r = -maxR; r <= maxR; r++) {
      const d = hexDistance(q, r);
      if (d <= maxR) candidates.push({ q, r, d });
    }
  }

  for (let attempt = 0; attempt < 40; attempt++) {
    const scored = candidates.map((c) => ({
      q: c.q,
      r: c.r,
      score: c.d + (c.d <= 1 ? -1 : rng() * 0.95),
    }));
    scored.sort((a, b) => a.score - b.score);

    const chosen: Array<{ q: number; r: number }> = [];
    const chosenKeys = new Set<string>();
    chosen.push({ q: 0, r: 0 });
    chosenKeys.add(hexKey(0, 0));

    while (chosen.length < targetCount) {
      let picked: { q: number; r: number } | null = null;
      for (const s of scored) {
        const k = hexKey(s.q, s.r);
        if (chosenKeys.has(k)) continue;
        const adjCount = AXIAL_DIRS.filter(([dq, dr]) =>
          chosenKeys.has(hexKey(s.q + dq, s.r + dr))
        ).length;
        if (adjCount >= (chosen.length >= 2 ? 1 : 1)) {
          // Preferir candidatos con >=2 vecinos si ya tenemos anillo inicial
          if (chosen.length >= 7 && adjCount < 2) continue;
          picked = { q: s.q, r: s.r };
          break;
        }
      }
      if (!picked) {
        // Respaldo: cualquier adyacente
        for (const s of scored) {
          const k = hexKey(s.q, s.r);
          if (chosenKeys.has(k)) continue;
          if (AXIAL_DIRS.some(([dq, dr]) => chosenKeys.has(hexKey(s.q + dq, s.r + dr)))) {
            picked = { q: s.q, r: s.r };
            break;
          }
        }
      }
      if (!picked) break;
      chosen.push(picked);
      chosenKeys.add(hexKey(picked.q, picked.r));
    }

    if (chosen.length !== targetCount) continue;

    // Verificar que cada hexágono tiene >= 2 vecinos (sin callejones sin salida)
    const allHaveTwo = chosen.every((c) => {
      const deg = AXIAL_DIRS.filter(([dq, dr]) => chosenKeys.has(hexKey(c.q + dq, c.r + dr))).length;
      return deg >= 2;
    });
    if (allHaveTwo) return chosen;
  }

  // Respaldo determinista orgánico (todo nodo grado >= 2)
  const sorted = candidates
    .sort((a, b) => a.d - b.d || a.r - b.r || a.q - b.q)
    .slice(0, targetCount);
  return sorted.map(({ q, r }) => ({ q, r }));
}

function pickFarthestIndices(
  coords: Array<{ x: number; y: number }>,
  count: number,
  rng: () => number
): number[] {
  const chosen: number[] = [Math.floor(rng() * coords.length)];
  while (chosen.length < count && chosen.length < coords.length) {
    let bestIdx = 0;
    let bestDist = -1;
    for (let i = 0; i < coords.length; i++) {
      if (chosen.includes(i)) continue;
      let minD = Infinity;
      for (const ci of chosen) {
        const d = distSq(coords[i]!, coords[ci]!);
        if (d < minD) minD = d;
      }
      if (minD > bestDist) {
        bestDist = minD;
        bestIdx = i;
      }
    }
    chosen.push(bestIdx);
  }
  return chosen;
}

export function generateHexMap(
  mapSize: 'compact' | 'standard',
  playerOrder: string[],
  rng: () => number = Math.random
): {
  regions: HexRegionDef[];
  territories: Record<string, HexTerritoryState>;
  viewBox: string;
} {
  const targetCount: 20 | 28 = mapSize === 'compact' ? 20 : 28;
  const regionCount = mapSize === 'compact' ? 4 : 5;
  const rawCoords = buildCoordSet(targetCount, rng);

  const nodes = rawCoords.map((c, idx) => {
    const px = axialToPixel(c.q, c.r);
    return {
      id: `h${idx + 1}`,
      q: c.q,
      r: c.r,
      x: Math.round(px.x * 10) / 10,
      y: Math.round(px.y * 10) / 10,
    };
  });

  const byKey = new Map(nodes.map((n) => [hexKey(n.q, n.r), n.id]));
  const neighborsById = new Map<string, string[]>();
  for (const n of nodes) {
    const adj: string[] = [];
    for (const [dq, dr] of AXIAL_DIRS) {
      const nid = byKey.get(hexKey(n.q + dq, n.r + dr));
      if (nid) adj.push(nid);
    }
    neighborsById.set(n.id, adj);
  }

  // Particionar en regiones contiguas por BFS equilibrado desde semillas lejanas
  const seedIndices = pickFarthestIndices(nodes, regionCount, rng);
  const regionOf = new Map<string, number>();
  const queues: string[][] = seedIndices.map((idx, rIdx) => {
    const id = nodes[idx]!.id;
    regionOf.set(id, rIdx);
    return [id];
  });

  let assigned = seedIndices.length;
  while (assigned < nodes.length) {
    let progressed = false;
    for (let rIdx = 0; rIdx < regionCount; rIdx++) {
      const q = queues[rIdx]!;
      while (q.length > 0) {
        const cur = q[0]!;
        const freeNbs = (neighborsById.get(cur) ?? []).filter((nid) => !regionOf.has(nid));
        if (freeNbs.length === 0) {
          q.shift();
          continue;
        }
        const pick = freeNbs[Math.floor(rng() * freeNbs.length)]!;
        regionOf.set(pick, rIdx);
        q.push(pick);
        assigned++;
        progressed = true;
        break;
      }
    }
    if (!progressed) {
      for (const n of nodes) {
        if (!regionOf.has(n.id)) {
          const adjReg = (neighborsById.get(n.id) ?? [])
            .map((nid) => regionOf.get(nid))
            .find((r) => r !== undefined);
          regionOf.set(n.id, adjReg ?? 0);
          assigned++;
        }
      }
    }
  }

  const regions: HexRegionDef[] = Array.from({ length: regionCount }, (_, i) => {
    const tpl = REGION_TEMPLATES[i]!;
    const hexIds = nodes.filter((n) => regionOf.get(n.id) === i).map((n) => n.id);
    return {
      id: tpl.id,
      name: tpl.name,
      color: tpl.color,
      bonus: hexIds.length >= 6 ? 3 : 2,
      hexIds,
    };
  });

  // Elegir capitales máximamente separadas
  const capIndices = pickFarthestIndices(nodes, playerOrder.length, rng);
  const ownerOf = new Map<string, string | null>();
  const isCapitalMap = new Set<string>();
  const ownedCount = new Map<string, number>();

  playerOrder.forEach((uid, pIdx) => {
    const capNode = nodes[capIndices[pIdx]!]!;
    ownerOf.set(capNode.id, uid);
    isCapitalMap.add(capNode.id);
    ownedCount.set(uid, 1);
  });

  const quota = Math.floor(nodes.length / playerOrder.length);
  const remainingIds = nodes
    .map((n) => n.id)
    .filter((id) => !ownerOf.has(id));

  // Mezcla rápida para repartir los restantes de forma justa
  for (let i = remainingIds.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = remainingIds[i]!;
    remainingIds[i] = remainingIds[j]!;
    remainingIds[j] = tmp;
  }

  let rCursor = 0;
  for (const uid of playerOrder) {
    while ((ownedCount.get(uid) ?? 0) < quota && rCursor < remainingIds.length) {
      ownerOf.set(remainingIds[rCursor++]!, uid);
      ownedCount.set(uid, (ownedCount.get(uid) ?? 0) + 1);
    }
  }
  while (rCursor < remainingIds.length) {
    ownerOf.set(remainingIds[rCursor++]!, null);
  }

  const territories: Record<string, HexTerritoryState> = {};
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const n of nodes) {
    const rIdx = regionOf.get(n.id) ?? 0;
    const isCapital = isCapitalMap.has(n.id);
    const ownerId = ownerOf.get(n.id) ?? null;
    territories[n.id] = {
      id: n.id,
      q: n.q,
      r: n.r,
      x: n.x,
      y: n.y,
      regionId: REGION_TEMPLATES[rIdx]!.id,
      neighbors: neighborsById.get(n.id) ?? [],
      ownerId,
      troops: isCapital ? 4 : 2,
      isCapital,
    };
    minX = Math.min(minX, n.x - HEX_SIZE);
    maxX = Math.max(maxX, n.x + HEX_SIZE);
    minY = Math.min(minY, n.y - HEX_SIZE);
    maxY = Math.max(maxY, n.y + HEX_SIZE);
  }

  const pad = 34;
  const viewBox = `${(minX - pad).toFixed(1)} ${(minY - pad).toFixed(1)} ${(maxX - minX + pad * 2).toFixed(1)} ${(maxY - minY + pad * 2).toFixed(1)}`;

  return { regions, territories, viewBox };
}

export function areFriendlyHexesConnected(
  territories: Record<string, HexTerritoryState>,
  ownerId: string,
  fromId: string,
  toId: string
): boolean {
  if (fromId === toId) return false;
  const start = territories[fromId];
  const end = territories[toId];
  if (!start || !end || start.ownerId !== ownerId || end.ownerId !== ownerId) return false;

  const visited = new Set<string>([fromId]);
  const queue: string[] = [fromId];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const nb of territories[cur]?.neighbors ?? []) {
      if (nb === toId) return true;
      if (visited.has(nb)) continue;
      if (territories[nb]?.ownerId === ownerId) {
        visited.add(nb);
        queue.push(nb);
      }
    }
  }
  return false;
}
