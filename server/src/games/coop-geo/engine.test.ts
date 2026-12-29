import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { COOP_GEO_COUNTRIES, type RoomPlayer } from '@salon/shared';
import { coopGeoEngine } from './engine.js';

const PLAYERS: RoomPlayer[] = [
  { uid: 'u1', displayName: 'Ana', photoURL: null, isGuest: false, order: 0, teamId: null, ready: true, joinedAtMs: 1000 },
  { uid: 'u2', displayName: 'Beto', photoURL: null, isGuest: false, order: 1, teamId: null, ready: true, joinedAtMs: 1000 },
];

describe('coopGeoEngine', () => {
  it('verifica que todos los países de countries.ts tienen path válido en worldPaths.json', () => {
    const jsonPath = path.resolve(
      path.dirname(fileURLToPath(import.meta.url)),
      '../../../../client/src/games/coop-geo/worldPaths.json'
    );
    const atlas = JSON.parse(fs.readFileSync(jsonPath, 'utf8')) as {
      paths: Record<string, string>;
      centers: Record<string, [number, number]>;
    };
    for (const c of COOP_GEO_COUNTRIES) {
      expect(atlas.paths[c.iso2], `Falta path para ${c.iso2}`).toBeTruthy();
      expect(atlas.centers[c.iso2], `Falta center para ${c.iso2}`).toHaveLength(2);
    }
  });

  it('verifica que todos los países de countries.ts tienen bandera SVG válida en flagSvgs.json', () => {
    const flagsPath = path.resolve(
      path.dirname(fileURLToPath(import.meta.url)),
      '../../../../client/src/games/coop-geo/flagSvgs.json'
    );
    const flags = JSON.parse(fs.readFileSync(flagsPath, 'utf8')) as Record<string, string>;
    expect(Object.keys(flags)).toHaveLength(COOP_GEO_COUNTRIES.length);
    for (const c of COOP_GEO_COUNTRIES) {
      const svg = flags[c.iso2];
      expect(svg, `Falta bandera SVG para ${c.iso2}`).toBeTruthy();
      expect(svg!.startsWith('<svg'), `Bandera inválida para ${c.iso2}`).toBe(true);
      expect(svg!.endsWith('</svg>'), `Bandera truncada para ${c.iso2}`).toBe(true);
      expect(svg!.includes('flag-icons-'), `ID residual flag-icons- en ${c.iso2}`).toBe(false);
    }
  });

  it('resuelve modo shared (acierto, fallo restando vida y perfectClear 100%)', () => {
    const cfg = coopGeoEngine.parseConfig({ region: 'europe', mode: 'capitals', itemCount: 12, lives: 3 });
    let state = coopGeoEngine.initState(PLAYERS, cfg, { nowMs: 1000, rng: () => 0.1 });

    // Fallo con un país distinto
    const pubBefore = coopGeoEngine.projectPublicState(state);
    expect(pubBefore.currentTarget).toBeTruthy();
    expect('iso2' in (pubBefore.currentTarget ?? {})).toBe(false);
    const first = state.sharedQueue[0]!;
    const wrong = state.sharedQueue[1]!;
    state = coopGeoEngine.applyMove(state, 'u1', { type: 'select_country', iso2: wrong }, { nowMs: 2000, rng: () => 0.1 });
    expect(state.lives).toBe(2);
    expect(state.lastFeedback?.correct).toBe(false);
    expect(state.sharedQueue[0]).toBe(first);

    // Completar los 12
    for (const iso of [...state.sharedQueue]) {
      state = coopGeoEngine.applyMove(state, 'u2', { type: 'select_country', iso2: iso }, { nowMs: 3000, rng: () => 0.1 });
    }
    expect(state.phase).toBe('finished');
    expect(state.perfectClear).toBe(true);
    const mr = coopGeoEngine.extractMatchResult(state, PLAYERS, { nowMs: 4000, rng: () => 0.1 });
    expect(mr?.kind).toBe('cooperative');
    if (mr?.kind === 'cooperative') {
      expect(mr.completedPct).toBe(100);
      expect(mr.perfectClear).toBe(true);
    }
  });

  it('en asymmetric_lots aísla objetivos en secrets y redistribuye al salir un jugador', () => {
    const cfg = coopGeoEngine.parseConfig({ distributionMode: 'asymmetric_lots', itemCount: 12 });
    let state = coopGeoEngine.initState(PLAYERS, cfg, { nowMs: 1000, rng: () => 0.2 });

    const pub = coopGeoEngine.projectPublicState(state);
    expect(pub.currentTarget).toBeNull();
    const s1 = coopGeoEngine.projectPlayerSecret(state, 'u1')!;
    const s2 = coopGeoEngine.projectPlayerSecret(state, 'u2')!;
    expect('iso2' in (s1.currentTarget ?? {})).toBe(false);
    expect(s1.currentTarget?.label).not.toBe(s2.currentTarget?.label);

    state = coopGeoEngine.onPlayerLeave(state, 'u2', { nowMs: 2000, rng: () => 0.2 });
    expect(state.lotsByPlayer.u1).toHaveLength(12);

    // Timeout
    const timed = coopGeoEngine.resolveTimeout(state, { nowMs: 1000 + 480_000 + 1, rng: () => 0.2 });
    expect(timed?.phase).toBe('finished');
    expect(timed?.perfectClear).toBe(false);
  });
});
