import { describe, expect, it } from 'vitest';
import { normalizeSpanish, type RoomPlayer } from '@salon/shared';
import { CONNECTIONS_PUZZLES } from './puzzles.js';
import { connectionsRaceEngine } from './engine.js';

const PLAYERS: RoomPlayer[] = [
  { uid: 'u1', displayName: 'Ana', photoURL: null, isGuest: false, order: 0, teamId: null, ready: true, joinedAtMs: 1000 },
  { uid: 'u2', displayName: 'Beto', photoURL: null, isGuest: false, order: 1, teamId: null, ready: true, joinedAtMs: 1000 },
];

describe('connectionsRaceEngine', () => {
  it('valida los 24 tableros curados (4 dificultades, IDs únicos y 16 palabras únicas)', () => {
    expect(CONNECTIONS_PUZZLES).toHaveLength(24);
    const puzzleIds = new Set<string>();
    for (const p of CONNECTIONS_PUZZLES) {
      expect(puzzleIds.has(p.id), `ID duplicado: ${p.id}`).toBe(false);
      puzzleIds.add(p.id);
      expect(p.groups).toHaveLength(4);
      expect(p.groups.map((g) => g.difficulty).sort()).toEqual([0, 1, 2, 3]);

      const words = new Set<string>();
      for (const g of p.groups) {
        expect(g.title.trim().length).toBeGreaterThan(2);
        expect(g.items).toHaveLength(4);
        for (const w of g.items) {
          const norm = normalizeSpanish(w);
          expect(norm.length, `Palabra vacía en ${p.id}`).toBeGreaterThan(0);
          expect(words.has(norm), `Palabra repetida "${w}" en ${p.id}`).toBe(false);
          words.add(norm);
        }
      }
      expect(words.size).toBe(16);
    }
  });

  it('oculta grupos sin resolver en publicState, da pista one_away y no penaliza duplicados', () => {
    const cfg = connectionsRaceEngine.parseConfig({ maxMistakes: 4, timeLimitSec: 300 });
    let state = connectionsRaceEngine.initState(PLAYERS, cfg, { nowMs: 1000, rng: () => 0 });

    // Aislamiento: nunca filtra categorías mientras se juega
    const pub = connectionsRaceEngine.projectPublicState(state);
    expect(pub.revealedGroups).toBeNull();
    expect(pub.tiles).toHaveLength(16);

    const g0 = state.groups[0]!;
    const g1 = state.groups[1]!;

    // 3 de g0 + 1 de g1 -> one_away
    const oneAwayMove = {
      type: 'submit_group' as const,
      words: [g0.items[0], g0.items[1], g0.items[2], g1.items[0]] as [string, string, string, string],
    };
    expect(connectionsRaceEngine.validateMove(state, 'u1', oneAwayMove, { nowMs: 2000, rng: () => 0 }).ok).toBe(true);
    state = connectionsRaceEngine.applyMove(state, 'u1', oneAwayMove, { nowMs: 2000, rng: () => 0 });
    expect(connectionsRaceEngine.projectPlayerSecret(state, 'u1')?.lastHint).toBe('one_away');
    expect(connectionsRaceEngine.projectPlayerSecret(state, 'u1')?.mistakes).toBe(1);

    // Repetir la misma combinación no suma fallo
    state = connectionsRaceEngine.applyMove(state, 'u1', oneAwayMove, { nowMs: 3000, rng: () => 0 });
    expect(connectionsRaceEngine.projectPlayerSecret(state, 'u1')?.lastHint).toBe('duplicate');
    expect(connectionsRaceEngine.projectPlayerSecret(state, 'u1')?.mistakes).toBe(1);

    // Rival no ve el grupo resuelto de u1 en su secret
    state = connectionsRaceEngine.applyMove(
      state,
      'u1',
      { type: 'submit_group', words: [...g0.items] as [string, string, string, string] },
      { nowMs: 4000, rng: () => 0 }
    );
    expect(connectionsRaceEngine.projectPlayerSecret(state, 'u1')?.solvedGroups).toHaveLength(1);
    expect(connectionsRaceEngine.projectPlayerSecret(state, 'u2')?.solvedGroups).toHaveLength(0);
    expect(connectionsRaceEngine.projectPublicState(state).revealedGroups).toBeNull();
  });

  it('finaliza la carrera al resolver 4/4, agotar fallos o expirar el reloj', () => {
    const cfg = connectionsRaceEngine.parseConfig({ maxMistakes: 4, timeLimitSec: 180 });
    let state = connectionsRaceEngine.initState(PLAYERS, cfg, { nowMs: 1000, rng: () => 0 });

    // u1 resuelve los 4 grupos
    for (const g of state.groups) {
      state = connectionsRaceEngine.applyMove(
        state,
        'u1',
        { type: 'submit_group', words: [...g.items] as [string, string, string, string] },
        { nowMs: 10_000, rng: () => 0 }
      );
    }
    expect(state.wonAtByUser.u1).toBe(10_000);
    expect(state.phase).toBe('playing');

    // validateMove bloquea jugadas tras vencer timeLimitSec aunque no se haya llamado a tick
    expect(
      connectionsRaceEngine.validateMove(
        state,
        'u2',
        { type: 'submit_group', words: [...state.groups[0]!.items] as [string, string, string, string] },
        { nowMs: 182_000, rng: () => 0 }
      )
    ).toMatchObject({ ok: false, code: 'TIME_UP' });

    // u2 agota por timeout
    const timed = connectionsRaceEngine.resolveTimeout(state, { nowMs: 182_000, rng: () => 0 });
    expect(timed?.phase).toBe('finished');
    expect(connectionsRaceEngine.projectPublicState(timed!).revealedGroups).toHaveLength(4);
    const result = connectionsRaceEngine.extractMatchResult(timed!, PLAYERS, { nowMs: 62_000, rng: () => 0 });
    expect(result?.kind).toBe('competitive');
    if (result?.kind === 'competitive') {
      expect(result.placements[0]?.uid).toBe('u1');
      expect(result.placements[0]?.won).toBe(true);
      expect(result.placements[1]?.won).toBe(false);
    }

    // Camino alternativo: u2 se rinde -> también termina
    const gaveUp = connectionsRaceEngine.applyMove(state, 'u2', { type: 'give_up' }, { nowMs: 12_000, rng: () => 0 });
    expect(gaveUp.phase).toBe('finished');
  });
});
