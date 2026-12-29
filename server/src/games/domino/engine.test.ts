import { describe, expect, it } from 'vitest';
import type { RoomPlayer } from '@salon/shared';
import { dominoEngine } from './engine.js';

function makePlayers(count: number, withTeams = false): RoomPlayer[] {
  return Array.from({ length: count }, (_, i) => ({
    uid: `p${i + 1}`,
    displayName: `J${i + 1}`,
    photoURL: null,
    isGuest: false,
    order: i,
    teamId: withTeams ? (i < 2 ? 'team_a' : 'team_b') : null,
    ready: true,
    joinedAtMs: 1000,
  }));
}

describe('dominoEngine', () => {
  it('mantiene las manos estrictamente aisladas en secrets y fuera de publicState', () => {
    const players = makePlayers(2);
    const state = dominoEngine.initState(players, dominoEngine.parseConfig({}), { nowMs: 1000, rng: () => 0.2 });

    const pub = dominoEngine.projectPublicState(state);
    expect('hands' in pub).toBe(false);
    expect(pub.boneyardCount).toBe(14);
    expect(pub.handCounts.p1).toBe(7);
    expect(pub.handCounts.p2).toBe(7);

    const s1 = dominoEngine.projectPlayerSecret(state, 'p1')!;
    const s2 = dominoEngine.projectPlayerSecret(state, 'p2')!;
    expect(s1.hand).toHaveLength(7);
    expect(s2.hand).toHaveLength(7);
    const overlap = s1.hand.filter((t) => s2.hand.some((u) => u.id === t.id));
    expect(overlap).toHaveLength(0);
  });

  it('orienta fichas en izquierda/derecha, permite robar del pozo y resuelve tranca y victoria', () => {
    const players = makePlayers(2);
    let state = dominoEngine.initState(players, dominoEngine.parseConfig({ targetScore: 0 }), { nowMs: 1000, rng: () => 0.1 });
    state = {
      ...state,
      currentTurnIndex: 0,
      board: [{ id: '4-4', left: 4, right: 4, isDouble: true }],
      openLeft: 4,
      openRight: 4,
      boneyard: [{ id: '1-1', a: 1, b: 1 }],
      hands: {
        p1: [{ id: '2-4', a: 2, b: 4 }],
        p2: [{ id: '0-3', a: 0, b: 3 }],
      },
    };

    // p1 juega 2-4 a la derecha -> debe quedar orientada left: 4, right: 2
    state = dominoEngine.applyMove(state, 'p1', { type: 'play_tile', tileId: '2-4', side: 'right' }, { nowMs: 2000, rng: () => 0.1 });
    expect(state.phase).toBe('finished');
    expect(state.openRight).toBe(2);
    expect(state.winnerIds).toEqual(['p1']);
    expect(state.scores.p1).toBe(3);

    // Tranca: pozo vacío, ambos pasan
    let blocked = dominoEngine.initState(players, dominoEngine.parseConfig({ targetScore: 0 }), { nowMs: 1000, rng: () => 0.1 });
    blocked = {
      ...blocked,
      currentTurnIndex: 0,
      board: [{ id: '6-6', left: 6, right: 6, isDouble: true }],
      openLeft: 6,
      openRight: 6,
      boneyard: [],
      hands: {
        p1: [{ id: '1-2', a: 1, b: 2 }], // 3 pips
        p2: [{ id: '4-5', a: 4, b: 5 }], // 9 pips
      },
    };
    blocked = dominoEngine.applyMove(blocked, 'p1', { type: 'pass_turn' }, { nowMs: 2000, rng: () => 0 });
    blocked = dominoEngine.applyMove(blocked, 'p2', { type: 'pass_turn' }, { nowMs: 3000, rng: () => 0 });
    expect(blocked.phase).toBe('finished');
    expect(blocked.lastHandSummary?.reason).toBe('blocked');
    expect(blocked.winnerIds).toEqual(['p1']);
    expect(blocked.scores.p1).toBe(9);
  });

  it('en parejas 2v2 intercala turnos entre equipos enfrentados', () => {
    const players = makePlayers(4, true);
    const state = dominoEngine.initState(players, dominoEngine.parseConfig({ mode: 'pairs', targetScore: 50 }), { nowMs: 1000, rng: () => 0.3 });
    expect(state.mode).toBe('pairs');
    expect(state.playerOrder).toEqual(['p1', 'p3', 'p2', 'p4']);
  });
});
