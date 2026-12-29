import { describe, expect, it } from 'vitest';
import type { RoomPlayer } from '@salon/shared';
import { quienSoyEngine } from './engine.js';

function makePlayers(count: number): RoomPlayer[] {
  return Array.from({ length: count }, (_, i) => ({
    uid: `u${i + 1}`,
    displayName: `Amigo ${i + 1}`,
    photoURL: null,
    isGuest: false,
    order: i,
    teamId: null,
    ready: true,
    joinedAtMs: 1000,
  }));
}

describe('quienSoyEngine', () => {
  it('garantiza asimetría invertida estricta: nadie ve su propia identidad en secrets ni en publicState', async () => {
    const players = makePlayers(4);
    const state = await quienSoyEngine.initState(
      players,
      quienSoyEngine.parseConfig({ assignmentMode: 'deck', category: 'cifras' }),
      { nowMs: 1000, rng: () => 0.25 }
    );

    const pub = quienSoyEngine.projectPublicState(state);
    expect(pub.revealedIdentities).toEqual({});

    for (const p of players) {
      const secret = quienSoyEngine.projectPlayerSecret(state, p.uid)!;
      expect(secret.othersIdentities[p.uid]).toBeUndefined();
      expect(Object.keys(secret.othersIdentities)).toHaveLength(players.length - 1);
      for (const other of players) {
        if (other.uid !== p.uid) {
          expect(secret.othersIdentities[other.uid]?.label).toBe(state.identities[other.uid]!.label);
        }
      }
    }
  });

  it('en modo manual_postit nadie se asigna a sí mismo y pasa a playing al enviar todos', async () => {
    const players = makePlayers(3);
    const ctx = { nowMs: 1000, rng: () => 0.5 };
    let state = await quienSoyEngine.initState(
      players,
      quienSoyEngine.parseConfig({ assignmentMode: 'manual_postit', finishMode: 'full_podium' }),
      ctx
    );

    expect(state.phase).toBe('assigning');
    for (const p of players) {
      const target = state.assignTargets[p.uid]!;
      expect(target).not.toBe(p.uid);
      state = quienSoyEngine.applyMove(
        state,
        p.uid,
        { type: 'assign_identity', label: `Secreto para ${target}`, categoryHint: 'Amigos' },
        ctx
      );
    }

    expect(state.phase).toBe('playing');
    for (const p of players) {
      const secret = quienSoyEngine.projectPlayerSecret(state, p.uid)!;
      expect(secret.othersIdentities[p.uid]).toBeUndefined();
      expect(Object.keys(secret.othersIdentities)).toHaveLength(2);
    }

    // Intento escrito desactivado en manual_postit
    expect(
      quienSoyEngine.validateMove(state, 'u1', { type: 'submit_text_guess', guess: 'algo' }, ctx).ok
    ).toBe(false);
  });

  it('soporta intento escrito con tolerancia a tildes y termina con full_podium al quedar 1', async () => {
    const players = makePlayers(3);
    const ctx = { nowMs: 1000, rng: () => 0.1 };
    let state = await quienSoyEngine.initState(
      players,
      quienSoyEngine.parseConfig({ assignmentMode: 'deck', category: 'personajes', finishMode: 'full_podium' }),
      ctx
    );

    // Fallo de u1
    state = quienSoyEngine.applyMove(state, 'u1', { type: 'submit_text_guess', guess: 'No existe xyz' }, ctx);
    expect(state.solvedOrder).toHaveLength(0);
    expect(state.attemptCounts.u1).toBe(1);

    // Acierto de u1
    const u1Card = state.identities.u1!.label;
    state = quienSoyEngine.applyMove(state, 'u1', { type: 'submit_text_guess', guess: u1Card.toLowerCase() }, ctx);
    expect(state.phase).toBe('playing');
    expect(state.solvedOrder).toHaveLength(1);
    expect(quienSoyEngine.projectPublicState(state).revealedIdentities.u1?.label).toBe(u1Card);
    expect(quienSoyEngine.projectPublicState(state).revealedIdentities.u2).toBeUndefined();

    // Acierto de u2 -> solo queda u3 sin resolver -> fin de partida
    const u2Card = state.identities.u2!.label;
    state = quienSoyEngine.applyMove(state, 'u2', { type: 'submit_text_guess', guess: u2Card }, ctx);
    expect(state.phase).toBe('finished');
    const win = quienSoyEngine.checkWinner(state, ctx);
    expect(win?.winnerIds).toEqual(['u1']);
    expect(win?.placements?.map((x) => x.uid)).toEqual(['u1', 'u2', 'u3']);
  });

  it('soporta confirmación por voz del grupo y fin en modo first_winner', async () => {
    const players = makePlayers(3);
    const ctx = { nowMs: 1000, rng: () => 0.2 };
    let state = await quienSoyEngine.initState(
      players,
      quienSoyEngine.parseConfig({ assignmentMode: 'deck', finishMode: 'first_winner' }),
      ctx
    );

    state = quienSoyEngine.applyMove(state, 'u2', { type: 'request_guess_check', spokenGuess: '¿Soy yo?' }, ctx);
    expect(quienSoyEngine.validateMove(state, 'u2', { type: 'confirm_guess', correct: true }, ctx).ok).toBe(false);

    // Host u1 confirma acierto
    state = quienSoyEngine.applyMove(state, 'u1', { type: 'confirm_guess', correct: true }, ctx);
    expect(state.phase).toBe('finished');
    expect(quienSoyEngine.checkWinner(state, ctx)?.winnerIds).toEqual(['u2']);
  });

  it('usa un banco personalizado de tarjetas y cae al mazo integrado si falta', async () => {
    const players = makePlayers(3);
    const config = quienSoyEngine.parseConfig({
      assignmentMode: 'deck',
      packSource: 'custom',
      customPackId: 'pack-abcdef123456',
    });

    const customState = await quienSoyEngine.initState(players, config, {
      nowMs: 1000,
      rng: () => 0.3,
      loadPack: async () => ({
        id: 'pack-abcdef123456',
        gameType: 'quien-soy',
        title: 'Grupo de amigos',
        description: '',
        authorUid: 'u1',
        authorName: 'Ana',
        visibility: 'public',
        itemCount: 3,
        updatedAtMs: 1000,
        items: [
          { id: 'w-1', prompt: 'Ibai Llanos', answer: 'Ibai Llanos', aliases: ['Ibai'], category: 'Streaming' },
          { id: 'w-2', prompt: 'Rosalía', answer: 'Rosalía', category: 'Música' },
          { id: 'w-3', prompt: 'Fernando Alonso', answer: 'Fernando Alonso', aliases: ['Alonso'] },
        ],
      }),
    });

    const assignedLabels = players.map((p) => customState.identities[p.uid]!.label).sort();
    expect(assignedLabels).toEqual(['Fernando Alonso', 'Ibai Llanos', 'Rosalía']);
    const alonsoEntry = Object.values(customState.identities).find((e) => e.label === 'Fernando Alonso');
    expect(alonsoEntry?.categoryLabel).toBe('Grupo de amigos');

    const fallbackState = await quienSoyEngine.initState(players, config, {
      nowMs: 1000,
      rng: () => 0.2,
      loadPack: async () => null,
    });
    expect(fallbackState.identities.u1?.label.length).toBeGreaterThan(0);
    expect(
      ['Fernando Alonso', 'Ibai Llanos', 'Rosalía'].includes(fallbackState.identities.u1!.label)
    ).toBe(false);
  });
});
