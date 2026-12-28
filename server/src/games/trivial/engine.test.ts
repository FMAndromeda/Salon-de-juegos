import { describe, expect, it } from 'vitest';
import type { RoomPlayer } from '@salon/shared';
import { trivialEngine } from './engine.js';

const players: RoomPlayer[] = [
  { uid: 'u1', displayName: 'Ana', photoURL: null, isGuest: false, order: 0, teamId: null, ready: true, joinedAtMs: 0 },
  { uid: 'u2', displayName: 'Beto', photoURL: null, isGuest: false, order: 1, teamId: null, ready: true, joinedAtMs: 0 },
];

describe('trivialEngine', () => {
  it('oculta la opción correcta durante la pregunta y resuelve por timeout', async () => {
    const ctx = { nowMs: 10_000, rng: () => 0.1 };
    let state = await trivialEngine.initState(
      players,
      trivialEngine.parseConfig({ questionCount: 3, secondsPerQuestion: 15 }),
      ctx
    );

    const pubQ = trivialEngine.projectPublicState(state);
    expect(pubQ.reveal).toBeNull();
    expect(trivialEngine.resolveTimeout!(state, { nowMs: 15_000, rng: () => 0.1 })).toBeNull();

    // Solo u1 responde antes del límite
    const correctIdx = state.questions[0]!.correctIndex;
    state = trivialEngine.applyMove(state, 'u1', { type: 'submit_answer', optionIndex: correctIdx }, { ...ctx, nowMs: 12_000 });
    expect(state.phase).toBe('question');

    // Timeout cierra la pregunta
    const timedOut = trivialEngine.resolveTimeout!(state, { nowMs: 26_000, rng: () => 0.1 });
    expect(timedOut).not.toBeNull();
    expect(timedOut!.phase).toBe('reveal');
    expect(timedOut!.scores.u1).toBeGreaterThan(0);
    expect(timedOut!.scores.u2).toBe(0);
  });

  it('soporta banco personalizado mediante ctx.loadPack', async () => {
    const ctx = {
      nowMs: 1000,
      rng: () => 0.5,
      loadPack: async () => ({
        id: 'p1',
        gameType: 'trivial' as const,
        title: 'Pack Amigos',
        description: '',
        authorUid: 'u1',
        authorName: 'Ana',
        visibility: 'public' as const,
        updatedAtMs: 1000,
        itemCount: 3,
        items: [
          { id: '1', prompt: '¿Pregunta 1?', metadata: { options: ['A', 'B', 'C', 'D'], correctIndex: 1 } },
          { id: '2', prompt: '¿Pregunta 2?', metadata: { options: ['A', 'B', 'C', 'D'], correctIndex: 0 } },
          { id: '3', prompt: '¿Pregunta 3?', metadata: { options: ['A', 'B', 'C', 'D'], correctIndex: 2 } },
        ],
      }),
    };

    const state = await trivialEngine.initState(
      players,
      trivialEngine.parseConfig({ packSource: 'custom', customPackId: 'p1', questionCount: 3 }),
      ctx
    );
    expect(state.packTitle).toBe('Pack Amigos');
    expect(state.questions).toHaveLength(3);
  });
});
