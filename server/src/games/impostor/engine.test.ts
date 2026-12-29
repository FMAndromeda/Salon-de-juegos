import { describe, expect, it } from 'vitest';
import type { RoomPlayer } from '@salon/shared';
import { impostorEngine } from './engine.js';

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

describe('impostorEngine', () => {
  it('mantiene la palabra oculta al impostor en secrets y fuera de publicState', async () => {
    const players = makePlayers(4);
    const config = impostorEngine.parseConfig({ category: 'lugares', impostorCount: 1, showCategoryToImpostor: true });
    const state = await impostorEngine.initState(players, config, { nowMs: 1000, rng: () => 0.1 });

    const pub = impostorEngine.projectPublicState(state);
    expect(pub.revealedWord).toBeNull();
    expect(pub.revealedImpostorIds).toEqual([]);

    let impostorCount = 0;
    let crewCount = 0;
    for (const p of players) {
      const secret = impostorEngine.projectPlayerSecret(state, p.uid);
      expect(secret).not.toBeNull();
      if (secret!.role === 'impostor') {
        impostorCount++;
        expect(secret!.word).toBeNull();
        expect(secret!.categoryLabel).toBe('Lugares');
      } else {
        crewCount++;
        expect(secret!.word).toBe(state.word);
      }
    }
    expect(impostorCount).toBe(1);
    expect(crewCount).toBe(3);
  });

  it('soporta 2 impostores solo con 6+ jugadores', async () => {
    const small = await impostorEngine.initState(
      makePlayers(4),
      impostorEngine.parseConfig({ impostorCount: 2 }),
      { nowMs: 1000, rng: () => 0.2 }
    );
    expect(small.impostorIds).toHaveLength(1);

    const large = await impostorEngine.initState(
      makePlayers(6),
      impostorEngine.parseConfig({ impostorCount: 2 }),
      { nowMs: 1000, rng: () => 0.2 }
    );
    expect(large.impostorIds).toHaveLength(2);
  });

  it('flujo completo en modo texto: pistas -> votos ocultos -> última oportunidad -> victoria impostor', async () => {
    const players = makePlayers(4);
    const ctx = { nowMs: 1000, rng: () => 0.3 };
    let state = await impostorEngine.initState(
      players,
      impostorEngine.parseConfig({
        category: 'lugares',
        clueMode: 'text',
        allowLastChanceGuess: true,
        eliminationMode: 'multi_round',
      }),
      ctx
    );

    // Dar pistas en orden
    for (const speaker of [...state.turnOrder]) {
      const v = impostorEngine.validateMove(state, speaker, { type: 'submit_clue', text: 'Pista' }, ctx);
      expect(v.ok).toBe(true);
      state = impostorEngine.applyMove(state, speaker, { type: 'submit_clue', text: 'Pista' }, ctx);
    }
    expect(state.phase).toBe('voting');

    const impostorUid = state.impostorIds[0]!;
    const crewUids = players.map((p) => p.uid).filter((id) => id !== impostorUid);

    // Votos parciales NO se revelan en publicState
    state = impostorEngine.applyMove(state, crewUids[0]!, { type: 'cast_vote', targetUid: impostorUid }, ctx);
    expect(impostorEngine.projectPublicState(state).votedIds).toEqual([crewUids[0]]);
    expect(impostorEngine.projectPublicState(state).lastVoteResult).toBeNull();

    // Resto votan al impostor y el impostor vota a un inocente
    state = impostorEngine.applyMove(state, crewUids[1]!, { type: 'cast_vote', targetUid: impostorUid }, ctx);
    state = impostorEngine.applyMove(state, crewUids[2]!, { type: 'cast_vote', targetUid: impostorUid }, ctx);
    state = impostorEngine.applyMove(state, impostorUid, { type: 'cast_vote', targetUid: crewUids[0]! }, ctx);

    expect(state.phase).toBe('last_chance');
    expect(state.lastChanceImpostorUid).toBe(impostorUid);

    // Un inocente no puede adivinar
    expect(
      impostorEngine.validateMove(state, crewUids[0]!, { type: 'impostor_guess', guess: state.word }, ctx).ok
    ).toBe(false);

    // El impostor roba la victoria escribiendo sin tildes / minúsculas
    state = impostorEngine.applyMove(
      state,
      impostorUid,
      { type: 'impostor_guess', guess: state.word.toLowerCase() },
      { ...ctx, nowMs: 9000 }
    );
    const win = impostorEngine.checkWinner(state, { ...ctx, nowMs: 9000 });
    expect(win?.finished).toBe(true);
    expect(win?.winnerIds).toEqual([impostorUid]);
    expect(impostorEngine.projectPublicState(state).revealedWord).toBe(state.word);
  });

  it('maneja empate en votación multi_round abriendo una nueva ronda de pistas', async () => {
    const players = makePlayers(4);
    const ctx = { nowMs: 1000, rng: () => 0.4 };
    let state = await impostorEngine.initState(
      players,
      impostorEngine.parseConfig({ clueMode: 'voice', eliminationMode: 'multi_round' }),
      ctx
    );

    state = impostorEngine.applyMove(state, 'p1', { type: 'start_voting' }, ctx);
    state = impostorEngine.applyMove(state, 'p1', { type: 'cast_vote', targetUid: 'p2' }, ctx);
    state = impostorEngine.applyMove(state, 'p2', { type: 'cast_vote', targetUid: 'p1' }, ctx);
    state = impostorEngine.applyMove(state, 'p3', { type: 'cast_vote', targetUid: 'p2' }, ctx);
    state = impostorEngine.applyMove(state, 'p4', { type: 'cast_vote', targetUid: 'p1' }, ctx);

    expect(state.phase).toBe('clues');
    expect(state.round).toBe(2);
    expect(state.lastVoteResult?.isTie).toBe(true);
    expect(state.lastVoteResult?.eliminatedUid).toBeNull();
  });

  it('usa un banco personalizado de palabras y cae al mazo integrado si falta', async () => {
    const players = makePlayers(3);
    const config = impostorEngine.parseConfig({
      packSource: 'custom',
      customPackId: 'pack-123456abcdef',
      showCategoryToImpostor: true,
    });

    const customState = await impostorEngine.initState(players, config, {
      nowMs: 1000,
      rng: () => 0,
      loadPack: async () => ({
        id: 'pack-123456abcdef',
        gameType: 'impostor',
        title: 'Viajes del grupo',
        description: '',
        authorUid: 'p1',
        authorName: 'Ana',
        visibility: 'public',
        itemCount: 1,
        updatedAtMs: 1000,
        items: [
          {
            id: 'w-1',
            prompt: 'Sagrada Familia',
            answer: 'Sagrada Familia',
            aliases: ['Templo Expiatorio'],
            category: 'Barcelona',
          },
        ],
      }),
    });
    expect(customState.word).toBe('Sagrada Familia');
    expect(customState.categoryLabel).toBe('Barcelona');
    expect(customState.aliases).toEqual(['Templo Expiatorio']);

    const fallbackState = await impostorEngine.initState(players, config, {
      nowMs: 1000,
      rng: () => 0.1,
      loadPack: async () => null,
    });
    expect(fallbackState.word.length).toBeGreaterThan(0);
    expect(fallbackState.word).not.toBe('Sagrada Familia');
  });
});
