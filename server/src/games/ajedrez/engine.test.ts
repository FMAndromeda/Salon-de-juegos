import { describe, expect, it } from 'vitest';
import type { RoomPlayer } from '@salon/shared';
import { ajedrezEngine } from './engine.js';

const PLAYERS: RoomPlayer[] = [
  { uid: 'w', displayName: 'Ana', photoURL: null, isGuest: false, order: 0, teamId: null, ready: true, joinedAtMs: 1000 },
  { uid: 'b', displayName: 'Beto', photoURL: null, isGuest: false, order: 1, teamId: null, ready: true, joinedAtMs: 1000 },
];

describe('ajedrezEngine', () => {
  it('detecta jaque mate del pastor y genera MatchResult competitivo', () => {
    const cfg = ajedrezEngine.parseConfig({ timeControl: '10+5', whiteAssignment: 'host_white' });
    let state = ajedrezEngine.initState(PLAYERS, cfg, { nowMs: 1000, rng: () => 0.1 });

    const seq: Array<[string, string, string]> = [
      ['w', 'e2', 'e4'],
      ['b', 'e7', 'e5'],
      ['w', 'd1', 'h5'],
      ['b', 'b8', 'c6'],
      ['w', 'f1', 'c4'],
      ['b', 'g8', 'f6'],
      ['w', 'h5', 'f7'],
    ];

    let t = 2000;
    for (const [uid, from, to] of seq) {
      const v = ajedrezEngine.validateMove(state, uid, { type: 'make_move', from, to }, { nowMs: t, rng: () => 0.1 });
      expect(v.ok).toBe(true);
      state = ajedrezEngine.applyMove(state, uid, { type: 'make_move', from, to }, { nowMs: t, rng: () => 0.1 });
      t += 1000;
    }

    expect(state.phase).toBe('finished');
    expect(state.winnerUid).toBe('w');
    const win = ajedrezEngine.checkWinner(state, { nowMs: t, rng: () => 0.1 });
    expect(win?.winnerIds).toEqual(['w']);
    const mr = ajedrezEngine.extractMatchResult(state, PLAYERS, { nowMs: t, rng: () => 0.1 });
    expect(mr?.kind).toBe('competitive');
    if (mr?.kind === 'competitive') {
      expect(mr.placements.find((p) => p.uid === 'w')?.won).toBe(true);
      expect(mr.placements.find((p) => p.uid === 'b')?.won).toBe(false);
    }
  });

  it('soporta oferta y aceptación de tablas marcando drew=true', () => {
    const cfg = ajedrezEngine.parseConfig({ timeControl: 'none', whiteAssignment: 'host_white' });
    let state = ajedrezEngine.initState(PLAYERS, cfg, { nowMs: 1000, rng: () => 0.1 });

    state = ajedrezEngine.applyMove(state, 'w', { type: 'offer_draw' }, { nowMs: 2000, rng: () => 0.1 });
    expect(state.drawOfferBy).toBe('w');
    expect(ajedrezEngine.validateMove(state, 'w', { type: 'respond_draw', accept: true }, { nowMs: 2500, rng: () => 0.1 }).ok).toBe(false);

    state = ajedrezEngine.applyMove(state, 'b', { type: 'respond_draw', accept: true }, { nowMs: 3000, rng: () => 0.1 });
    expect(state.phase).toBe('finished');
    expect(state.isDraw).toBe(true);
    const mr = ajedrezEngine.extractMatchResult(state, PLAYERS, { nowMs: 3000, rng: () => 0.1 });
    if (mr?.kind === 'competitive') {
      expect(mr.placements.every((p) => p.drew && !p.won)).toBe(true);
    }
  });

  it('detecta triple repetición y caída de bandera con resolveTimeout', () => {
    const cfg = ajedrezEngine.parseConfig({ timeControl: '5+3', whiteAssignment: 'host_white' });
    let state = ajedrezEngine.initState(PLAYERS, cfg, { nowMs: 1000, rng: () => 0.1 });

    const dance: Array<[string, string, string]> = [
      ['w', 'g1', 'f3'], ['b', 'g8', 'f6'],
      ['w', 'f3', 'g1'], ['b', 'f6', 'g8'],
      ['w', 'g1', 'f3'], ['b', 'g8', 'f6'],
      ['w', 'f3', 'g1'], ['b', 'f6', 'g8'],
    ];
    let t = 2000;
    for (const [uid, from, to] of dance) {
      state = ajedrezEngine.applyMove(state, uid, { type: 'make_move', from, to }, { nowMs: t, rng: () => 0.1 });
      t += 500;
    }
    expect(state.phase).toBe('finished');
    expect(state.isDraw).toBe(true);

    // Timeout en modo 5+3
    const fresh = ajedrezEngine.initState(PLAYERS, cfg, { nowMs: 1000, rng: () => 0.1 });
    expect(ajedrezEngine.resolveTimeout(fresh, { nowMs: 60_000, rng: () => 0.1 })).toBeNull();
    const expired = ajedrezEngine.resolveTimeout(fresh, { nowMs: 1000 + 5 * 60_000 + 100, rng: () => 0.1 });
    expect(expired?.phase).toBe('finished');
    expect(expired?.winnerUid).toBe('b');

    // En modo async normaliza reloj corto a async_24h
    const asyncState = ajedrezEngine.initState(PLAYERS, cfg, { nowMs: 1000, rng: () => 0.1, playMode: 'async' });
    expect(asyncState.timeControl).toBe('async_24h');
    expect(asyncState.clockMode).toBe('per_move');
  });
});
