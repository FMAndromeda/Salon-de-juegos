import { describe, expect, it } from 'vitest';
import { getShipCells, type HundirShipPlacement, type RoomPlayer } from '@salon/shared';
import { hundirFlotaEngine } from './engine.js';

const PLAYERS: RoomPlayer[] = [
  { uid: 'u1', displayName: 'Ana', photoURL: null, isGuest: false, order: 0, teamId: null, ready: true, joinedAtMs: 1000 },
  { uid: 'u2', displayName: 'Beto', photoURL: null, isGuest: false, order: 1, teamId: null, ready: true, joinedAtMs: 1000 },
];

const FLEET_8: HundirShipPlacement[] = [
  { type: 'battleship', row: 0, col: 0, orientation: 'h' },
  { type: 'cruiser', row: 2, col: 0, orientation: 'h' },
  { type: 'submarine', row: 4, col: 0, orientation: 'h' },
  { type: 'destroyer', row: 6, col: 0, orientation: 'h' },
];

describe('hundirFlotaEngine', () => {
  it('aísla flotas y pings de sonar, resuelve fuego/turno extra y permite Sonar, Salva y Reparación', () => {
    const cfg = hundirFlotaEngine.parseConfig({
      boardSize: 8,
      abilitiesEnabled: true,
      bonusTurnOnHit: true,
      noAdjacentShips: false,
    });
    // rng = 0 -> turno inicial u1
    let state = hundirFlotaEngine.initState(PLAYERS, cfg, { nowMs: 1000, rng: () => 0 });
    expect(state.phase).toBe('deploy');

    state = hundirFlotaEngine.applyMove(state, 'u1', { type: 'place_fleet', ships: FLEET_8 }, { nowMs: 1100, rng: () => 0 });
    state = hundirFlotaEngine.applyMove(state, 'u2', { type: 'place_fleet', ships: FLEET_8 }, { nowMs: 1200, rng: () => 0 });
    expect(state.phase).toBe('battle');

    const pub = hundirFlotaEngine.projectPublicState(state);
    expect(pub.revealedFleets).toBeNull();
    expect(pub.energyByPlayer.u1).toBe(2);

    // u1 usa Sonar en (1,1): zona 3x3 cubre filas 0..2, cols 0..2 -> battleship (3) + cruiser (3) = 6 casillas
    state = hundirFlotaEngine.applyMove(state, 'u1', { type: 'use_sonar', row: 1, col: 1 }, { nowMs: 1300, rng: () => 0 });
    expect(hundirFlotaEngine.projectPlayerSecret(state, 'u1')?.sonarPings[0]?.count).toBe(6);
    expect(hundirFlotaEngine.projectPlayerSecret(state, 'u2')?.sonarPings).toHaveLength(0);
    expect(state.currentTurnIndex).toBe(1);

    // u2 acierta en (0,0) -> bonus turn y mantiene el turno, sin filtrar shipType
    state = hundirFlotaEngine.applyMove(state, 'u2', { type: 'fire', row: 0, col: 0 }, { nowMs: 1400, rng: () => 0 });
    expect(state.currentTurnIndex).toBe(1);
    const hitPub = hundirFlotaEngine.projectPublicState(state).shotsByAttacker.u2?.find((s) => s.row === 0 && s.col === 0);
    expect(hitPub?.result).toBe('hit');
    expect('shipType' in (hitPub ?? {})).toBe(false);
    // u2 falla en (7,7) -> turno vuelve a u1 (y u1 gana +1 energía -> 1)
    state = hundirFlotaEngine.applyMove(state, 'u2', { type: 'fire', row: 7, col: 7 }, { nowMs: 1500, rng: () => 0 });
    expect(state.currentTurnIndex).toBe(0);

    // Dar energía para probar Reparación en (0,0)
    state = { ...state, energyByPlayer: { ...state.energyByPlayer, u1: 4 } };
    expect(hundirFlotaEngine.validateMove(state, 'u1', { type: 'use_repair', row: 0, col: 0 }).ok).toBe(true);
    state = hundirFlotaEngine.applyMove(state, 'u1', { type: 'use_repair', row: 0, col: 0 }, { nowMs: 1600, rng: () => 0 });
    expect(state.fleetsByPlayer.u1![0]!.hits).toHaveLength(0);
    expect(state.fleetsByPlayer.u1![0]!.repairedOnce).toBe(true);
    expect(state.shotsByAttacker.u2!.some((s) => s.row === 0 && s.col === 0)).toBe(false);

    // u2 lanza Salva en (4,1) sobre submarino de u1 (fila 4, cols 0..2) -> 3 impactos y hundido
    state = { ...state, energyByPlayer: { ...state.energyByPlayer, u2: 5 }, cooldownsByPlayer: { ...state.cooldownsByPlayer, u2: { sonar: 0, salvo: 0, repair: 0 } } };
    state = hundirFlotaEngine.applyMove(state, 'u2', { type: 'use_salvo', row: 4, col: 1 }, { nowMs: 1700, rng: () => 0 });
    expect(hundirFlotaEngine.projectPublicState(state).sunkShipsByOwner.u1?.map((s) => s.type)).toEqual(['submarine']);
  });

  it('finaliza la partida al hundir todos los barcos y expone revealedFleets al terminar', () => {
    const cfg = hundirFlotaEngine.parseConfig({ boardSize: 8, abilitiesEnabled: false, bonusTurnOnHit: true });
    let state = hundirFlotaEngine.initState(PLAYERS, cfg, { nowMs: 1000, rng: () => 0 });
    state = hundirFlotaEngine.applyMove(state, 'u1', { type: 'place_fleet', ships: FLEET_8 }, { nowMs: 1100, rng: () => 0 });
    state = hundirFlotaEngine.applyMove(state, 'u2', { type: 'place_fleet', ships: FLEET_8 }, { nowMs: 1200, rng: () => 0 });

    const allCells = state.fleetsByPlayer.u2!.flatMap((s) => getShipCells(s, s.length));
    for (const c of allCells) {
      state = hundirFlotaEngine.applyMove(state, 'u1', { type: 'fire', row: c.row, col: c.col }, { nowMs: 2000, rng: () => 0 });
    }
    expect(state.phase).toBe('finished');
    expect(state.winnerUid).toBe('u1');
    expect(hundirFlotaEngine.projectPublicState(state).revealedFleets?.u2).toHaveLength(4);
    const mr = hundirFlotaEngine.extractMatchResult(state, PLAYERS, { nowMs: 2000, rng: () => 0 });
    expect(mr?.kind).toBe('competitive');
    if (mr?.kind === 'competitive') {
      expect(mr.scoringCategory).toBe('duel');
      expect(mr.placements.find((p) => p.uid === 'u1')?.won).toBe(true);
    }
  });
});
