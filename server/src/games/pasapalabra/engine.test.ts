import { describe, expect, it } from 'vitest';
import type { RoomPlayer } from '@salon/shared';
import { pasapalabraEngine } from './engine.js';

const players: RoomPlayer[] = [
  { uid: 'b1', displayName: 'Azul 1', photoURL: null, isGuest: false, order: 0, teamId: 'blue', ready: true, joinedAtMs: 0 },
  { uid: 'b2', displayName: 'Azul 2', photoURL: null, isGuest: false, order: 1, teamId: 'blue', ready: true, joinedAtMs: 0 },
  { uid: 'o1', displayName: 'Naranja 1', photoURL: null, isGuest: false, order: 2, teamId: 'orange', ready: true, joinedAtMs: 0 },
  { uid: 'o2', displayName: 'Naranja 2', photoURL: null, isGuest: false, order: 3, teamId: 'orange', ready: true, joinedAtMs: 0 },
];

describe('pasapalabraEngine (formato TV)', () => {
  it('recorre pruebas previas rotando compañeros, acumula segundos, usa 2 roscos independientes y pausa entre turnos', async () => {
    const ctx = { nowMs: 1000, rng: () => 0.1 };
    let state = await pasapalabraEngine.initState(
      players,
      pasapalabraEngine.parseConfig({
        controlMode: 'auto',
        minigameCount: 2,
        selectedMinigames: ['una_de_cuatro', 'donde_estan'],
        baseSeconds: 80,
        turnTransitionSeconds: 5,
        captains: { blue: 'b2', orange: 'o2' },
      }),
      ctx
    );

    expect(state.phase).toBe('minigame_intro');
    expect(state.teams.blue?.captainUid).toBe('b2');
    expect(state.teams.orange?.captainUid).toBe('o2');
    // Dos roscos distintos
    expect(state.teams.blue?.roscoLabel).not.toBe(state.teams.orange?.roscoLabel);

    // Iniciar Una de Cuatro
    state = pasapalabraEngine.applyMove(state, 'b1', { type: 'start_minigame' }, ctx);
    expect(state.phase).toBe('minigame_playing');
    expect(state.minigame?.kind).toBe('una_de_cuatro');

    // En equipo azul empieza b1; b2 no puede controlar
    expect(pasapalabraEngine.validateMove(state, 'b2', { type: 'mg_start_team_turn' }, ctx).ok).toBe(false);
    state = pasapalabraEngine.applyMove(state, 'b1', { type: 'mg_start_team_turn' }, ctx);

    // Responder una correcta (+2 s) y luego timeout
    if (state.minigame?.kind === 'una_de_cuatro') {
      const correctIdx = state.minigame.setByTeam.blue!.clues[0]!.correctIndex;
      state = pasapalabraEngine.applyMove(state, 'b1', { type: 'mg_pick_option', optionIndex: correctIdx }, { ...ctx, nowMs: 2000 });
    }
    state = pasapalabraEngine.resolveTimeout!(state, { ...ctx, nowMs: 70_000 })!;
    expect(state.teams.blue?.bonusSeconds).toBe(2);
    // Rotó el miembro activo del equipo azul a b2
    expect(state.teams.blue?.memberCursor).toBe(1);

    // Equipo naranja juega y agota tiempo sin aciertos
    state = pasapalabraEngine.applyMove(state, 'o1', { type: 'mg_start_team_turn' }, { ...ctx, nowMs: 71_000 });
    state = pasapalabraEngine.resolveTimeout!(state, { ...ctx, nowMs: 140_000 })!;
    expect(state.phase).toBe('minigame_summary');

    // Pasar a ¿Dónde Están? y verificar que NO filtra palabras en fase solving
    state = pasapalabraEngine.applyMove(state, 'b1', { type: 'advance_stage' }, ctx);
    expect(state.phase).toBe('minigame_intro');
    state = pasapalabraEngine.applyMove(state, 'b1', { type: 'start_minigame' }, ctx);
    if (state.minigame?.kind === 'donde_estan') {
      const panelId = state.minigame.panelChoices[0]!.id;
      // Ahora controla b2 (rotado!)
      expect(pasapalabraEngine.validateMove(state, 'b1', { type: 'mg_pick_panel', panelId }, ctx).ok).toBe(false);
      state = pasapalabraEngine.applyMove(state, 'b2', { type: 'mg_pick_panel', panelId }, ctx);
      state = pasapalabraEngine.applyMove(state, 'b2', { type: 'mg_skip_memorize' }, ctx);
      const pub = pasapalabraEngine.projectPublicState(state);
      if (pub.minigame?.kind === 'donde_estan') {
        expect(pub.minigame.tiles.every((t) => t.word === null)).toBe(true);
      }
      // Terminar ambos turnos por timeout -> resumen -> rosco_intro
      state = pasapalabraEngine.resolveTimeout!(state, { ...ctx, nowMs: 250_000 })!;
      const o2PanelId = state.minigame!.kind === 'donde_estan' ? state.minigame!.panelChoices[0]!.id : '';
      state = pasapalabraEngine.applyMove(state, 'o2', { type: 'mg_pick_panel', panelId: o2PanelId }, { ...ctx, nowMs: 251_000 });
      state = pasapalabraEngine.applyMove(state, 'o2', { type: 'mg_skip_memorize' }, { ...ctx, nowMs: 252_000 });
      state = pasapalabraEngine.resolveTimeout!(state, { ...ctx, nowMs: 320_000 })!;
    }

    expect(state.phase).toBe('minigame_summary');
    state = pasapalabraEngine.applyMove(state, 'b1', { type: 'advance_stage' }, ctx);
    expect(state.phase).toBe('rosco_intro');

    // Iniciar El Rosco Final -> Azul arranca con 80 + 2 = 82s
    state = pasapalabraEngine.applyMove(state, 'b2', { type: 'start_rosco' }, { ...ctx, nowMs: 1000 });
    expect(state.phase).toBe('rosco_playing');
    expect(state.activeTeamId).toBe('blue');
    expect(state.teams.blue?.remainingMs).toBe(82_000);
    // Solo el capitán azul (b2) puede responder
    expect(pasapalabraEngine.validateMove(state, 'b1', { type: 'pass_letter' }, { ...ctx, nowMs: 2000 }).ok).toBe(false);

    // Pasapalabra entra en transición de 5 s pausable
    state = pasapalabraEngine.applyMove(state, 'b2', { type: 'pass_letter' }, { ...ctx, nowMs: 3000 });
    expect(state.phase).toBe('rosco_transition');
    expect(state.activeTeamId).toBe('orange');
    expect(state.transitionRemainingMs).toBe(5000);

    // Pausar transición impide que resolveTimeout dispare
    state = pasapalabraEngine.applyMove(state, 'b2', { type: 'toggle_pause_transition' }, { ...ctx, nowMs: 5000 });
    expect(state.transitionPaused).toBe(true);
    expect(pasapalabraEngine.resolveTimeout!(state, { ...ctx, nowMs: 20_000 })).toBeNull();

    // Reanudar y dejar que venza -> empieza turno de capitán naranja (o2)
    state = pasapalabraEngine.applyMove(state, 'b2', { type: 'toggle_pause_transition' }, { ...ctx, nowMs: 20_000 });
    expect(state.transitionPaused).toBe(false);
    state = pasapalabraEngine.resolveTimeout!(state, { ...ctx, nowMs: 25_000 })!;
    expect(state.phase).toBe('rosco_playing');
    expect(state.activeTeamId).toBe('orange');
    expect(state.teams.orange?.captainUid).toBe('o2');
  });

  it('soporta minigameCount 0 (directo a rosco) y modo presentador', async () => {
    const withPresenter: RoomPlayer[] = [
      { uid: 'pres', displayName: 'Presentador', photoURL: null, isGuest: false, order: 0, teamId: 'presenter', ready: true, joinedAtMs: 0 },
      players[0]!,
      players[2]!,
    ];
    const ctx = { nowMs: 1000, rng: () => 0.1 };
    let state = await pasapalabraEngine.initState(
      withPresenter,
      pasapalabraEngine.parseConfig({ controlMode: 'presenter', minigameCount: 0, builtinRoscoId: 'clasico-1' }),
      ctx
    );
    expect(state.phase).toBe('rosco_intro');
    state = pasapalabraEngine.applyMove(state, 'pres', { type: 'start_rosco' }, ctx);
    const pSecret = pasapalabraEngine.projectPlayerSecret(state, 'pres');
    const cSecret = pasapalabraEngine.projectPlayerSecret(state, 'b1');
    expect(pSecret?.role).toBe('presenter');
    expect(pSecret?.presenterRoscoEntry?.answer).toBe('Almendra');
    expect(cSecret?.presenterRoscoEntry).toBeUndefined();
    expect(pasapalabraEngine.validateMove(state, 'b1', { type: 'judge_correct' }, ctx).ok).toBe(false);
  });
});
