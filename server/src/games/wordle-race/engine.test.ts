import { describe, expect, it } from 'vitest';
import type { RoomPlayer } from '@salon/shared';
import { wordleRaceEngine } from './engine.js';

function players(n: number): RoomPlayer[] {
  return Array.from({ length: n }, (_, i) => ({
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

describe('wordleRaceEngine', () => {
  it('mantiene la palabra secreta y las letras de rivales ocultas hasta el final', () => {
    const ps = players(2);
    const ctx = { nowMs: 1000, rng: () => 0.1 };
    let state = wordleRaceEngine.initState(ps, wordleRaceEngine.parseConfig({ strictDictionary: false }), ctx);

    expect(wordleRaceEngine.projectPublicState(state).revealedWord).toBeNull();

    state = wordleRaceEngine.applyMove(state, 'p1', { type: 'submit_guess', word: 'PLAYA' }, { ...ctx, nowMs: 5000 });
    const pub = wordleRaceEngine.projectPublicState(state);
    expect(pub.progress.p1?.rows).toHaveLength(1);
    expect(JSON.stringify(pub)).not.toContain(state.targetWord === 'PLAYA' ? 'NEVER' : 'PLAYA');

    // Secret de p2 no incluye intento de p1
    expect(wordleRaceEngine.projectPlayerSecret(state, 'p2')?.guesses).toHaveLength(0);
    expect(wordleRaceEngine.projectPlayerSecret(state, 'p1')?.guesses).toHaveLength(1);
  });

  it('determina ganador por menos intentos y luego por tiempo', () => {
    const ps = players(2);
    const ctx = { nowMs: 1000, rng: () => 0.25 };
    let state = wordleRaceEngine.initState(ps, wordleRaceEngine.parseConfig({ strictDictionary: false }), ctx);

    state = wordleRaceEngine.applyMove(state, 'p1', { type: 'submit_guess', word: 'CASAS' }, { ...ctx, nowMs: 2000 });
    state = wordleRaceEngine.applyMove(state, 'p1', { type: 'submit_guess', word: state.targetWord }, { ...ctx, nowMs: 6000 });
    state = wordleRaceEngine.applyMove(state, 'p2', { type: 'submit_guess', word: state.targetWord }, { ...ctx, nowMs: 9000 });

    expect(state.phase).toBe('finished');
    const win = wordleRaceEngine.checkWinner(state, { ...ctx, nowMs: 9000 });
    expect(win?.winnerIds).toEqual(['p2']);
    expect(wordleRaceEngine.projectPublicState(state).revealedWord).toBe(state.targetWord);

    const match = wordleRaceEngine.extractMatchResult(state, ps, { ...ctx, nowMs: 9000 });
    expect(match?.kind).toBe('competitive');
    if (match?.kind === 'competitive') {
      expect(match.placements.find((x) => x.uid === 'p2')?.attempts).toBe(1);
      expect(match.placements.find((x) => x.uid === 'p1')?.attempts).toBe(2);
    }
  });
});
