import { describe, expect, it } from 'vitest';
import { TRIVIAL_CATEGORIES, type RoomPlayer } from '@salon/shared';
import {
  trivialEngine,
  type TrivialBoardServerState,
  type TrivialQuickQuizServerState,
} from './engine.js';

const players: RoomPlayer[] = [
  { uid: 'p1', displayName: 'Ana', photoURL: null, isGuest: false, order: 0, teamId: 'team_1', ready: true, joinedAtMs: 0 },
  { uid: 'p2', displayName: 'Luis', photoURL: null, isGuest: false, order: 1, teamId: 'team_1', ready: true, joinedAtMs: 0 },
  { uid: 'p3', displayName: 'Eva', photoURL: null, isGuest: false, order: 2, teamId: 'team_2', ready: true, joinedAtMs: 0 },
  { uid: 'p4', displayName: 'Bo', photoURL: null, isGuest: false, order: 3, teamId: 'team_2', ready: true, joinedAtMs: 0 },
];

describe('trivialEngine', () => {
  it('modo tablero: asigna equipos, rota miembro activo, otorga quesito y resuelve pregunta final en el centro', async () => {
    // rng = 0.99 -> dado = 6 desde hub alcanza los 6 quesitos
    const ctx = { nowMs: 1000, rng: () => 0.99 };
    let state = (await trivialEngine.initState(
      players,
      trivialEngine.parseConfig({ gameMode: 'board', teamCount: 2, secondsPerQuestion: 20 }),
      ctx
    )) as TrivialBoardServerState;

    expect(state.teams).toHaveLength(2);
    expect(state.teams[0]!.memberIds).toEqual(['p1', 'p2']);
    expect(state.teams[1]!.memberIds).toEqual(['p3', 'p4']);

    // Solo p1 (activo de team_1) puede tirar
    expect(trivialEngine.validateMove(state, 'p2', { type: 'roll_dice' }, ctx).ok).toBe(false);
    expect(trivialEngine.validateMove(state, 'p3', { type: 'roll_dice' }, ctx).ok).toBe(false);
    expect(trivialEngine.validateMove(state, 'p1', { type: 'roll_dice' }, ctx).ok).toBe(true);

    state = trivialEngine.applyMove(state, 'p1', { type: 'roll_dice' }, ctx) as TrivialBoardServerState;
    expect(state.diceRoll).toBe(6);
    expect(state.validDestinations).toContain('ring_0');

    // Mover al quesito ring_0 (geografia)
    state = trivialEngine.applyMove(
      state,
      'p1',
      { type: 'choose_destination', spaceId: 'ring_0' },
      ctx
    ) as TrivialBoardServerState;
    expect(state.phase).toBe('question');
    expect(state.isWedgeAttempt).toBe(true);

    // Responder correctamente -> gana quesito y rota cursor de team_1 a p2
    const correctIdx = state.currentQuestion!.correctIndex;
    state = trivialEngine.applyMove(
      state,
      'p1',
      { type: 'submit_answer', optionIndex: correctIdx },
      { ...ctx, nowMs: 4000 }
    ) as TrivialBoardServerState;
    expect(state.phase).toBe('reveal');
    expect(state.reveal?.wedgeAwarded).toBe('geografia');
    expect(state.teams[0]!.wedges).toEqual(['geografia']);

    state = trivialEngine.applyMove(state, 'p1', { type: 'continue_turn' }, ctx) as TrivialBoardServerState;
    expect(state.phase).toBe('roll');
    expect(state.activeTeamIndex).toBe(0);
    // Ahora el control del equipo 1 rotó a p2
    expect(trivialEngine.validateMove(state, 'p1', { type: 'roll_dice' }, ctx).ok).toBe(false);
    expect(trivialEngine.validateMove(state, 'p2', { type: 'roll_dice' }, ctx).ok).toBe(true);

    // Simular equipo 1 con los 6 quesitos en casilla spoke_0_1 para entrar al centro con un 1
    state = {
      ...state,
      teams: state.teams.map((t, idx) =>
        idx === 0 ? { ...t, wedges: [...TRIVIAL_CATEGORIES], position: 'spoke_0_1' } : t
      ),
    };
    state = trivialEngine.applyMove(state, 'p2', { type: 'roll_dice' }, { nowMs: 5000, rng: () => 0.0 }) as TrivialBoardServerState;
    expect(state.diceRoll).toBe(1);
    expect(state.validDestinations).toContain('hub');

    state = trivialEngine.applyMove(
      state,
      'p2',
      { type: 'choose_destination', spaceId: 'hub' },
      { nowMs: 5000, rng: () => 0.0 }
    ) as TrivialBoardServerState;
    expect(state.phase).toBe('choose_category');
    expect(state.isFinalQuestion).toBe(true);
    // El rival (team_2 -> p3) elige la categoría final
    expect(state.categoryChooserUid).toBe('p3');
    expect(trivialEngine.validateMove(state, 'p2', { type: 'choose_category', category: 'ciencia' }, ctx).ok).toBe(false);

    state = trivialEngine.applyMove(state, 'p3', { type: 'choose_category', category: 'ciencia' }, ctx) as TrivialBoardServerState;
    state = trivialEngine.applyMove(
      state,
      'p2',
      { type: 'submit_answer', optionIndex: state.currentQuestion!.correctIndex },
      { nowMs: 7000, rng: () => 0.0 }
    ) as TrivialBoardServerState;
    expect(state.reveal?.wonGame).toBe(true);

    state = trivialEngine.applyMove(state, 'p2', { type: 'continue_turn' }, ctx) as TrivialBoardServerState;
    expect(state.phase).toBe('finished');
    const win = trivialEngine.checkWinner(state, ctx);
    expect(win?.winnerIds).toEqual(['p1', 'p2']);
  });

  it('modo tablero: casilla Vuelve a tirar permite repetir turno rotando compañero', async () => {
    // Desde ring_0 con dado 2 -> alcanza ring_2 (roll_again)
    const ctx = { nowMs: 1000, rng: () => 0.2 };
    let state = (await trivialEngine.initState(
      players.slice(0, 2),
      trivialEngine.parseConfig({ gameMode: 'board', teamCount: 2 }),
      ctx
    )) as TrivialBoardServerState;

    state = {
      ...state,
      teams: state.teams.map((t, idx) => (idx === 0 ? { ...t, position: 'ring_0' } : t)),
    };
    state = trivialEngine.applyMove(state, 'p1', { type: 'roll_dice' }, ctx) as TrivialBoardServerState;
    expect(state.diceRoll).toBe(2);
    expect(state.validDestinations).toContain('ring_2');

    state = trivialEngine.applyMove(
      state,
      'p1',
      { type: 'choose_destination', spaceId: 'ring_2' },
      ctx
    ) as TrivialBoardServerState;
    expect(state.phase).toBe('roll');
    expect(state.activeTeamIndex).toBe(0);
    expect(state.lastBanner).toContain('Vuelve a tirar');
  });

  it('modo quick_quiz: puntúa por velocidad y avanza hasta terminar', async () => {
    const ctx = { nowMs: 1000, rng: () => 0.1 };
    let state = (await trivialEngine.initState(
      players.slice(0, 2),
      trivialEngine.parseConfig({ gameMode: 'quick_quiz', questionCount: 3, secondsPerQuestion: 20 }),
      ctx
    )) as TrivialQuickQuizServerState;

    const correctIdx = state.questions[0]!.correctIndex;
    state = trivialEngine.applyMove(state, 'p1', { type: 'submit_answer', optionIndex: correctIdx }, { ...ctx, nowMs: 2000 }) as TrivialQuickQuizServerState;
    state = trivialEngine.applyMove(state, 'p2', { type: 'submit_answer', optionIndex: correctIdx }, { ...ctx, nowMs: 15000 }) as TrivialQuickQuizServerState;

    expect(state.phase).toBe('reveal');
    expect(state.scores.p1!).toBeGreaterThan(state.scores.p2!);

    const timedOut = trivialEngine.resolveTimeout!(
      { ...state, phase: 'question', currentIndex: 1, deadlineAtMs: 5000, answers: {} },
      { ...ctx, nowMs: 6000 }
    ) as TrivialQuickQuizServerState;
    expect(timedOut.phase).toBe('reveal');
  });
});
