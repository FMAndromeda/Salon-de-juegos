import { describe, expect, it } from 'vitest';
import { PARCHIS_GOAL_STEPS, type RoomPlayer } from '@salon/shared';
import { computeLegalMoves, parchisEngine } from './engine.js';

const P2: RoomPlayer[] = [
  { uid: 'y', displayName: 'Amarillo', photoURL: null, isGuest: false, order: 0, teamId: null, ready: true, joinedAtMs: 1000 },
  { uid: 'r', displayName: 'Rojo', photoURL: null, isGuest: false, order: 1, teamId: null, ready: true, joinedAtMs: 1000 },
];

const rngForRoll = (roll: number) => () => (roll - 1 + 0.1) / 6;

describe('parchisEngine', () => {
  it('obliga a sacar ficha con 5 y bloquea el paso por barrera', () => {
    let state = parchisEngine.initState(P2, parchisEngine.parseConfig({ startWithOneOut: true }), { nowMs: 1000, rng: () => 0 });
    state = parchisEngine.applyMove(state, 'y', { type: 'roll_dice' }, { nowMs: 2000, rng: rngForRoll(5) });
    expect(state.phase).toBe('choose_move');
    expect(computeLegalMoves(state, 'y', 5, true)).toHaveLength(1);
    expect(computeLegalMoves(state, 'y', 5, true)[0]?.isExit).toBe(true);

    // Confirmar salida
    state = parchisEngine.applyMove(state, 'y', { type: 'move_token', tokenIndex: 1 }, { nowMs: 2500, rng: () => 0 });
    expect(state.tokens.y).toEqual([0, 0, -1, -1]);

    // Con barrera propia en salida (yellow start=4), rojo en steps=32 (sq=2 -> +2 = 4) no puede atravesar ni caer encima
    const blocked = computeLegalMoves(
      { ...state, tokens: { y: [0, 0, -1, -1], r: [32, -1, -1, -1] }, currentTurnIndex: 1 },
      'r',
      3,
      true
    );
    expect(blocked).toHaveLength(0);
  });

  it('vale 7 el seis cuando todas están fuera y obliga a abrir barrera', () => {
    const state = parchisEngine.initState(P2, parchisEngine.parseConfig({ sixCountsSevenWhenAllOut: true }), { nowMs: 1000, rng: () => 0 });
    const withBarrier = {
      ...state,
      phase: 'choose_move' as const,
      tokens: { y: [10, 10, 20, 30] as [number, number, number, number], r: [-1, -1, -1, -1] as [number, number, number, number] },
    };
    const legal = computeLegalMoves(withBarrier, 'y', 7, true);
    expect(legal.every((m) => m.tokenIndex === 0 || m.tokenIndex === 1)).toBe(true);
  });

  it('aplica captura con +20, penalización de 3 seises (fuera vs pasillo), meta con +10 y victoria con 4 fichas', () => {
    let state = parchisEngine.initState(P2, parchisEngine.parseConfig({ startWithOneOut: true }), { nowMs: 1000, rng: () => 0 });
    // Amarillo en steps=2 (sq=6), rojo en steps=36 -> sq=(38+36)%68 = 6 (no seguro)
    state = {
      ...state,
      phase: 'roll',
      currentTurnIndex: 0,
      tokens: { y: [0, -1, -1, -1], r: [36, -1, -1, -1] },
    };
    state = parchisEngine.applyMove(state, 'y', { type: 'roll_dice' }, { nowMs: 2000, rng: rngForRoll(2) });
    state = parchisEngine.applyMove(state, 'y', { type: 'move_token', tokenIndex: 0 }, { nowMs: 2500, rng: () => 0 });
    expect(state.tokens.r[0]).toBe(-1);
    expect(state.pendingBonus).toBe(20);
    expect(state.phase).toBe('choose_move');

    // Tres seises envían última ficha exterior a casa
    state = {
      ...state,
      phase: 'roll',
      currentTurnIndex: 0,
      consecutiveSixes: 2,
      lastMovedTokenIndex: 0,
      pendingBonus: null,
      tokens: { y: [15, -1, -1, -1], r: [0, -1, -1, -1] },
    };
    state = parchisEngine.applyMove(state, 'y', { type: 'roll_dice' }, { nowMs: 3000, rng: rngForRoll(6) });
    expect(state.tokens.y[0]).toBe(-1);
    expect(state.currentTurnIndex).toBe(1);

    // Tres seises con última ficha en pasillo (65) -> a salvo
    state = {
      ...state,
      phase: 'roll',
      currentTurnIndex: 0,
      consecutiveSixes: 2,
      lastMovedTokenIndex: 0,
      tokens: { y: [65, -1, -1, -1], r: [0, -1, -1, -1] },
    };
    state = parchisEngine.applyMove(state, 'y', { type: 'roll_dice' }, { nowMs: 4000, rng: rngForRoll(6) });
    expect(state.tokens.y[0]).toBe(65);

    // Victoria al meter la 4ª ficha en 71
    state = {
      ...state,
      phase: 'roll',
      currentTurnIndex: 0,
      consecutiveSixes: 0,
      tokens: { y: [PARCHIS_GOAL_STEPS, PARCHIS_GOAL_STEPS, PARCHIS_GOAL_STEPS, 69], r: [0, -1, -1, -1] },
    };
    state = parchisEngine.applyMove(state, 'y', { type: 'roll_dice' }, { nowMs: 5000, rng: rngForRoll(2) });
    state = parchisEngine.applyMove(state, 'y', { type: 'move_token', tokenIndex: 3 }, { nowMs: 5500, rng: () => 0 });
    expect(state.phase).toBe('finished');
    expect(state.winnerUid).toBe('y');
  });
});
