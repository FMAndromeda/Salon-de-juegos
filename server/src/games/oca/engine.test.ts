import { describe, expect, it } from 'vitest';
import type { RoomPlayer } from '@salon/shared';
import { ocaEngine } from './engine.js';

function makePlayers(count: number): RoomPlayer[] {
  return Array.from({ length: count }, (_, i) => ({
    uid: `p${i + 1}`,
    displayName: `Jugador ${i + 1}`,
    photoURL: null,
    isGuest: false,
    order: i,
    teamId: null,
    ready: true,
    joinedAtMs: 1000,
  }));
}

function rngForRoll(roll: number): () => number {
  return () => (roll - 1 + 0.1) / 6;
}

describe('ocaEngine', () => {
  it('aplica salto de Oca con turno extra y salto de Puente', () => {
    const players = makePlayers(2);
    let state = ocaEngine.initState(players, ocaEngine.parseConfig({}), { nowMs: 1000, rng: () => 0 });

    // Desde 1 + dado 4 = 5 (Oca) -> salta a 9 y repite turno
    state = ocaEngine.applyMove(state, 'p1', { type: 'roll_dice' }, { nowMs: 2000, rng: rngForRoll(4) });
    expect(state.positions.p1).toBe(9);
    expect(state.currentTurnIndex).toBe(0);

    // Desde 9 + dado 3 = 12 (Puente) -> salta a 6 y repite turno
    state = ocaEngine.applyMove(state, 'p1', { type: 'roll_dice' }, { nowMs: 3000, rng: rngForRoll(3) });
    expect(state.positions.p1).toBe(6);
    expect(state.currentTurnIndex).toBe(0);
  });

  it('libera al atrapado en el Pozo cuando cae otro jugador y evita deadlock con Posada', () => {
    const players = makePlayers(2);
    let state = ocaEngine.initState(players, ocaEngine.parseConfig({ wellMaxTurns: 2 }), { nowMs: 1000, rng: () => 0 });
    state = { ...state, positions: { p1: 27, p2: 29 } };

    // p1 saca 4 -> 31 (Pozo)
    state = ocaEngine.applyMove(state, 'p1', { type: 'roll_dice' }, { nowMs: 2000, rng: rngForRoll(4) });
    expect(state.wellTrappedUid).toBe('p1');
    expect(state.skipTurns.p1).toBe(2);

    // p2 saca 2 -> 31 (Pozo), libera a p1!
    state = ocaEngine.applyMove(state, 'p2', { type: 'roll_dice' }, { nowMs: 3000, rng: rngForRoll(2) });
    expect(state.wellTrappedUid).toBe('p2');
    expect(state.skipTurns.p1).toBe(0);
    expect(state.currentTurnIndex).toBe(0);
  });

  it('resuelve calavera->1, laberinto->30, rebote en 63 y victoria exacta', () => {
    const players = makePlayers(2);
    let state = ocaEngine.initState(players, ocaEngine.parseConfig({}), { nowMs: 1000, rng: () => 0 });

    // Laberinto: 40 + 2 = 42 -> 30
    state = { ...state, positions: { p1: 40, p2: 55 }, currentTurnIndex: 0 };
    state = ocaEngine.applyMove(state, 'p1', { type: 'roll_dice' }, { nowMs: 2000, rng: rngForRoll(2) });
    expect(state.positions.p1).toBe(30);

    // Calavera: 55 + 3 = 58 -> 1
    state = ocaEngine.applyMove(state, 'p2', { type: 'roll_dice' }, { nowMs: 3000, rng: rngForRoll(3) });
    expect(state.positions.p2).toBe(1);

    // Rebote en 63: 61 + 5 = 66 -> 60
    state = { ...state, positions: { p1: 61, p2: 1 }, currentTurnIndex: 0 };
    state = ocaEngine.applyMove(state, 'p1', { type: 'roll_dice' }, { nowMs: 4000, rng: rngForRoll(5) });
    expect(state.positions.p1).toBe(60);

    // Victoria exacta desde 60 + 3 = 63
    state = { ...state, currentTurnIndex: 0 };
    state = ocaEngine.applyMove(state, 'p1', { type: 'roll_dice' }, { nowMs: 5000, rng: rngForRoll(3) });
    expect(state.phase).toBe('finished');
    expect(state.winnerUid).toBe('p1');
  });
});
