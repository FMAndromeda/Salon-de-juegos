import { describe, expect, it } from 'vitest';
import type { RoomPlayer } from '@salon/shared';
import { sudokuRaceEngine } from './engine.js';

const players: RoomPlayer[] = [
  { uid: 'a', displayName: 'Ana', photoURL: null, isGuest: false, order: 0, teamId: null, ready: true, joinedAtMs: 0 },
  { uid: 'b', displayName: 'Beto', photoURL: null, isGuest: false, order: 1, teamId: null, ready: true, joinedAtMs: 0 },
];

describe('sudokuRaceEngine', () => {
  it('protege la solución y valida progreso y errores', () => {
    const ctx = { nowMs: 1000, rng: () => 0.42 };
    let state = sudokuRaceEngine.initState(players, sudokuRaceEngine.parseConfig({ difficulty: 'easy' }), ctx);

    const pub = sudokuRaceEngine.projectPublicState(state);
    expect(JSON.stringify(pub)).not.toContain(state.solution);

    // Intento modificar pista inicial -> rechazado
    const tampered = (state.puzzle[0] === '0' ? '1' : state.puzzle[0] === '1' ? '2' : '1') + state.puzzle.slice(1);
    const firstGiven = state.puzzle.split('').findIndex((c) => c !== '0');
    const badBoard = state.puzzle.slice(0, firstGiven) + (state.puzzle[firstGiven] === '1' ? '2' : '1') + state.puzzle.slice(firstGiven + 1);
    expect(sudokuRaceEngine.validateMove(state, 'a', { type: 'report_progress', board: badBoard }, ctx).ok).toBe(false);
    expect(tampered.length).toBe(81);

    // Solución errónea incrementa mistakes
    const wrongBoard = state.solution.slice(0, -1) + (state.puzzle.at(-1) === '0' ? (state.solution.at(-1) === '9' ? '8' : '9') : state.solution.at(-1));
    if (wrongBoard !== state.solution) {
      state = sudokuRaceEngine.applyMove(state, 'a', { type: 'submit_solution', board: wrongBoard }, { ...ctx, nowMs: 5000 });
      expect(state.mistakesByUser.a).toBe(1);
    }

    // Solución exacta de a, luego de b
    state = sudokuRaceEngine.applyMove(state, 'a', { type: 'submit_solution', board: state.solution }, { ...ctx, nowMs: 12000 });
    expect(state.phase).toBe('playing');
    state = sudokuRaceEngine.applyMove(state, 'b', { type: 'submit_solution', board: state.solution }, { ...ctx, nowMs: 18000 });
    expect(state.phase).toBe('finished');
    expect(sudokuRaceEngine.checkWinner(state, { ...ctx, nowMs: 18000 })?.winnerIds).toEqual(['a']);
  });
});
