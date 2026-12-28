import { describe, expect, it } from 'vitest';
import type { RoomPlayer } from '@salon/shared';
import { pasapalabraEngine } from './engine.js';

const players: RoomPlayer[] = [
  { uid: 'host', displayName: 'Presentador', photoURL: null, isGuest: false, order: 0, teamId: null, ready: true, joinedAtMs: 0 },
  { uid: 'c1', displayName: 'Ana', photoURL: null, isGuest: false, order: 1, teamId: null, ready: true, joinedAtMs: 0 },
  { uid: 'c2', displayName: 'Luis', photoURL: null, isGuest: false, order: 2, teamId: null, ready: true, joinedAtMs: 0 },
];

describe('pasapalabraEngine', () => {
  it('en modo presenter solo el presentador ve respuestas y controla Acierto/Fallo/Pasapalabra', async () => {
    const ctx = { nowMs: 1000, rng: () => 0.1 };
    let state = await pasapalabraEngine.initState(
      players,
      pasapalabraEngine.parseConfig({ controlMode: 'presenter', builtinRoscoId: 'clasico-1', secondsPerPlayer: 60 }),
      ctx
    );

    const pSecret = pasapalabraEngine.projectPlayerSecret(state, 'host');
    const cSecret = pasapalabraEngine.projectPlayerSecret(state, 'c1');
    expect(pSecret?.role).toBe('presenter');
    expect(pSecret?.currentEntry?.answer).toBe('Almendra');
    expect(cSecret?.currentEntry).toBeNull();

    expect(pasapalabraEngine.validateMove(state, 'c1', { type: 'judge_correct' }, ctx).ok).toBe(false);

    // Acierto mantiene turno
    state = pasapalabraEngine.applyMove(state, 'host', { type: 'judge_correct' }, { ...ctx, nowMs: 6000 });
    expect(state.activeContestantUid).toBe('c1');
    expect(state.contestants.c1?.correctCount).toBe(1);
    expect(state.contestants.c1?.remainingMs).toBe(55000);

    // Pasapalabra rota turno
    state = pasapalabraEngine.applyMove(state, 'host', { type: 'judge_pass' }, { ...ctx, nowMs: 10000 });
    expect(state.activeContestantUid).toBe('c2');
    expect(state.contestants.c1?.remainingMs).toBe(51000);
  });

  it('en modo auto oculta respuestas, acepta sin tildes y resuelve timeout', async () => {
    const ctx = { nowMs: 1000, rng: () => 0.1 };
    let state = await pasapalabraEngine.initState(
      players.slice(1, 2),
      pasapalabraEngine.parseConfig({ controlMode: 'auto', builtinRoscoId: 'clasico-1', secondsPerPlayer: 60 }),
      ctx
    );

    const secret = pasapalabraEngine.projectPlayerSecret(state, 'c1');
    expect(secret?.currentEntry?.answer).toBeUndefined();

    state = pasapalabraEngine.applyMove(state, 'c1', { type: 'submit_answer', answer: 'almendra' }, { ...ctx, nowMs: 3000 });
    expect(state.contestants.c1?.correctCount).toBe(1);
    expect(pasapalabraEngine.projectPublicState(state).lastAction?.answerRevealed).toBeUndefined();
    expect(pasapalabraEngine.projectPlayerSecret(state, 'c1')?.lastFeedback?.answerRevealed).toBe('Almendra');

    const expired = pasapalabraEngine.resolveTimeout!(state, { nowMs: 62000, rng: () => 0.1 });
    expect(expired?.phase).toBe('finished');
  });
});
