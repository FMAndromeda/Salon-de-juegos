import { describe, expect, it } from 'vitest';
import type { RoomPlayer } from '@salon/shared';
import { coopCinemaEngine } from './engine.js';

const PLAYERS: RoomPlayer[] = [
  { uid: 'u1', displayName: 'Ana', photoURL: null, isGuest: false, order: 0, teamId: null, ready: true, joinedAtMs: 1000 },
  { uid: 'u2', displayName: 'Beto', photoURL: null, isGuest: false, order: 1, teamId: null, ready: true, joinedAtMs: 1000 },
];

describe('coopCinemaEngine', () => {
  it('genera lotes sin respuestas repetidas y completa 100 % al emparejar todos los lotes', () => {
    const cfg = coopCinemaEngine.parseConfig({ pack: 'all', challengeType: 'mixed', itemCount: 10, lives: 3 });
    let state = coopCinemaEngine.initState(PLAYERS, cfg, { nowMs: 1000, rng: () => 0.35 });

    for (const [batchIdx, batch] of state.batches.entries()) {
      const uniqueLabels = new Set(batch.answers.map((a) => a.label.toLowerCase()));
      expect(uniqueLabels.size).toBe(batch.answers.length);
      expect(batch.answers.map((a) => a.id)).toEqual(
        batch.items.map((_, i) => `ans-${batchIdx}-${i}`)
      );
      expect(batch.items.every((it, i) => it.answerId === `ans-${batchIdx}-${i}`)).toBe(false);
    }

    // Fallo en el primer ítem
    const firstBatch = state.batches[0]!;
    const wrongAns = firstBatch.answers.find((a) => a.id !== firstBatch.items[0]!.answerId)!;
    state = coopCinemaEngine.applyMove(state, 'u1', { type: 'pair_items', movieId: firstBatch.items[0]!.movie.id, answerId: wrongAns.id }, { nowMs: 2000, rng: () => 0.35 });
    expect(state.lives).toBe(2);

    // Acertar todos los ítems de los 2 lotes
    for (let b = 0; b < 2; b++) {
      const cur = state.batches[b]!;
      for (const it of cur.items) {
        state = coopCinemaEngine.applyMove(state, 'u2', { type: 'pair_items', movieId: it.movie.id, answerId: it.answerId }, { nowMs: 3000, rng: () => 0.35 });
      }
    }

    expect(state.phase).toBe('finished');
    expect(state.perfectClear).toBe(true);
  });

  it('aísla películas en asymmetric_lots y redistribuye al abandonar', () => {
    const cfg = coopCinemaEngine.parseConfig({ distributionMode: 'asymmetric_lots', itemCount: 10 });
    let state = coopCinemaEngine.initState(PLAYERS, cfg, { nowMs: 1000, rng: () => 0.1 });

    expect(coopCinemaEngine.projectPublicState(state).batchMovies).toHaveLength(0);
    const s1 = coopCinemaEngine.projectPlayerSecret(state, 'u1')!;
    const s2 = coopCinemaEngine.projectPlayerSecret(state, 'u2')!;
    expect(s1.hand.length + s2.hand.length).toBe(5);

    state = coopCinemaEngine.onPlayerLeave(state, 'u2', { nowMs: 2000, rng: () => 0.1 });
    expect(coopCinemaEngine.projectPlayerSecret(state, 'u1')!.hand).toHaveLength(5);
  });
});
