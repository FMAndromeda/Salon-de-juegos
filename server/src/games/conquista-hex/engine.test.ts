import { describe, expect, it } from 'vitest';
import type { RoomPlayer } from '@salon/shared';
import { computeReinforcements, conquistaHexEngine } from './engine.js';

const PLAYERS: RoomPlayer[] = [
  { uid: 'u1', displayName: 'Ana', photoURL: null, isGuest: false, order: 0, teamId: null, ready: true, joinedAtMs: 1000 },
  { uid: 'u2', displayName: 'Beto', photoURL: null, isGuest: false, order: 1, teamId: null, ready: true, joinedAtMs: 1000 },
];

describe('conquistaHexEngine', () => {
  it('calcula refuerzos y bonus de región completa, despliega y pasa a fase attack', () => {
    const cfg = conquistaHexEngine.parseConfig({ mapSize: 'compact', winCondition: 'majority', turnLimit: 12 });
    let state = conquistaHexEngine.initState(PLAYERS, cfg, { nowMs: 1000, rng: () => 0.25 });

    expect(state.phase).toBe('reinforce');
    expect(state.reinforcementsLeft).toBeGreaterThanOrEqual(3);

    // Bonus al controlar una región entera
    const r0 = state.regions[0]!;
    const boostedTerr = { ...state.territories };
    for (const id of r0.hexIds) boostedTerr[id] = { ...boostedTerr[id]!, ownerId: 'u1' };
    const bonusCheck = computeReinforcements(boostedTerr, state.regions, 'u1');
    expect(bonusCheck).toBeGreaterThanOrEqual(3 + r0.bonus);

    const myHex = Object.values(state.territories).find((t) => t.ownerId === 'u1')!;
    state = conquistaHexEngine.applyMove(
      state,
      'u1',
      { type: 'deploy', hexId: myHex.id, amount: state.reinforcementsLeft },
      { nowMs: 2000, rng: () => 0.25 }
    );
    expect(state.phase).toBe('attack');
    expect(state.reinforcementsLeft).toBe(0);
  });

  it('resuelve combates, conquista, reagrupado BFS, paso de turno y abandono', () => {
    const cfg = conquistaHexEngine.parseConfig({ mapSize: 'compact', winCondition: 'majority', turnLimit: 12 });
    let state = conquistaHexEngine.initState(PLAYERS, cfg, { nowMs: 1000, rng: () => 0.1 });

    // Encontrar un hex propio adyacente a uno rival/neutral
    const pair = (() => {
      for (const t of Object.values(state.territories)) {
        if (t.ownerId !== 'u1') continue;
        const nb = t.neighbors.find((id) => state.territories[id]?.ownerId !== 'u1');
        if (nb) return { fromId: t.id, toId: nb };
      }
      throw new Error('No adjacent pair');
    })();

    // Dar tropas altas para asegurar conquista con rng = 0.99 (dados 6) vs defensor con 1 tropa
    state = {
      ...state,
      phase: 'attack',
      reinforcementsLeft: 0,
      territories: {
        ...state.territories,
        [pair.fromId]: { ...state.territories[pair.fromId]!, troops: 8 },
        [pair.toId]: { ...state.territories[pair.toId]!, troops: 1, ownerId: 'u2' },
      },
    };
    state = conquistaHexEngine.applyMove(
      state,
      'u1',
      { type: 'attack', fromId: pair.fromId, toId: pair.toId, diceCount: 3 },
      { nowMs: 3000, rng: () => 0.99 }
    );
    // Empate 6 vs 6 favorece defensor -> probar ataque con atacante > defensor no ocurre con rng constante
    expect(state.lastBattle).toBeTruthy();

    // Conquistar con dados alternados: atacante 6,6,6 y defensor 1
    let seqIdx = 0;
    const seq = [0.95, 0.95, 0.95, 0.01];
    state = {
      ...state,
      territories: {
        ...state.territories,
        [pair.fromId]: { ...state.territories[pair.fromId]!, troops: 8 },
        [pair.toId]: { ...state.territories[pair.toId]!, troops: 1, ownerId: 'u2' },
      },
    };
    state = conquistaHexEngine.applyMove(
      state,
      'u1',
      { type: 'attack', fromId: pair.fromId, toId: pair.toId, diceCount: 3 },
      { nowMs: 3500, rng: () => seq[seqIdx++ % seq.length]! }
    );
    expect(state.lastBattle?.conquered).toBe(true);
    expect(state.territories[pair.toId]?.ownerId).toBe('u1');

    // Pasar a fortify y mover 1 tropa entre los dos hexágonos ahora conectados
    state = conquistaHexEngine.applyMove(state, 'u1', { type: 'end_attacks' }, { nowMs: 4000, rng: () => 0.2 });
    expect(state.phase).toBe('fortify');
    expect(conquistaHexEngine.validateMove(state, 'u1', { type: 'fortify', fromId: pair.toId, toId: pair.fromId, amount: 1 }).ok).toBe(true);
    state = conquistaHexEngine.applyMove(state, 'u1', { type: 'fortify', fromId: pair.toId, toId: pair.fromId, amount: 1 }, { nowMs: 4500, rng: () => 0.2 });
    expect(state.currentTurnIndex).toBe(1);
    expect(state.phase).toBe('reinforce');

    // Abandono de u2 otorga victoria a u1
    state = conquistaHexEngine.onPlayerLeave(state, 'u2', { nowMs: 5000, rng: () => 0.2 });
    expect(state.phase).toBe('finished');
    expect(state.winnerUid).toBe('u1');
  });
});
