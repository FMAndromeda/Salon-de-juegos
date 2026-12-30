import {
  getFleetSpec,
  getShipCells,
  hundirFlotaManifest,
  HundirFlotaConfigSchema,
  HundirFlotaMoveSchema,
  MAX_ENERGY,
  MAX_REPAIRS,
  REPAIR_CD,
  REPAIR_COST,
  SALVO_CD,
  SALVO_COST,
  SHIP_LABELS,
  SONAR_CD,
  SONAR_COST,
  START_ENERGY,
  validateFleetPlacement,
  type HundirCooldowns,
  type HundirFlotaConfig,
  type HundirFlotaMove,
  type HundirFlotaPlayerSecret,
  type HundirFlotaPublicState,
  type HundirShipState,
  type HundirShotCell,
  type HundirSonarPing,
  type HundirSunkShip,
  type MatchResult,
  type RoomPlayer,
  type TurnSummary,
  type WinnerCheckResult,
} from '@salon/shared';
import type { EngineContext, GameEngine, ValidationResult } from '../engine.js';

export interface HundirFlotaServerState {
  phase: 'deploy' | 'battle' | 'finished';
  startedAtMs: number;
  finishedAtMs: number | null;
  config: HundirFlotaConfig;
  playerOrder: [string, string];
  currentTurnIndex: 0 | 1;
  fleetsByPlayer: Record<string, HundirShipState[]>;
  readyByPlayer: Record<string, boolean>;
  shotsByAttacker: Record<string, HundirShotCell[]>;
  sonarPingsByPlayer: Record<string, HundirSonarPing[]>;
  energyByPlayer: Record<string, number>;
  cooldownsByPlayer: Record<string, HundirCooldowns>;
  repairsUsedByPlayer: Record<string, number>;
  turnNumber: number;
  lastAction: string | null;
  winnerUid: string | null;
  log: Array<{ id: string; uid: string; text: string }>;
}

const COL_LETTERS = 'ABCDEFGHIJ';

function coordLabel(row: number, col: number): string {
  return `${COL_LETTERS[col] ?? col}${row + 1}`;
}

function getOpponent(state: HundirFlotaServerState, uid: string): string {
  return state.playerOrder[0] === uid ? state.playerOrder[1] : state.playerOrder[0];
}

function isShipSunk(ship: HundirShipState): boolean {
  return ship.hits.length >= ship.length;
}

function findShipAt(ships: HundirShipState[], row: number, col: number): HundirShipState | null {
  for (const s of ships) {
    const cells = getShipCells(s, s.length);
    if (cells.some((c) => c.row === row && c.col === col)) return s;
  }
  return null;
}

function toPublicShip(ship: HundirShipState): HundirSunkShip {
  return {
    type: ship.type,
    row: ship.row,
    col: ship.col,
    orientation: ship.orientation,
    length: ship.length,
  };
}

function addLog(
  log: Array<{ id: string; uid: string; text: string }>,
  uid: string,
  text: string,
  turn: number
): Array<{ id: string; uid: string; text: string }> {
  const prevSeq = log.length > 0 ? Number(log[log.length - 1]!.id.split('-').pop() || 0) : 0;
  const nextSeq = Number.isFinite(prevSeq) ? prevSeq + 1 : log.length + 1;
  return [...log.slice(-24), { id: `hf-${turn}-${nextSeq}`, uid, text }];
}

function tickNextPlayer(
  state: HundirFlotaServerState,
  nextUid: string
): { energy: number; cooldowns: HundirCooldowns } {
  const prevEnergy = state.energyByPlayer[nextUid] ?? 0;
  const energy = state.config.abilitiesEnabled ? Math.min(MAX_ENERGY, prevEnergy + 1) : 0;
  const cd = state.cooldownsByPlayer[nextUid] ?? { sonar: 0, salvo: 0, repair: 0 };
  return {
    energy,
    cooldowns: {
      sonar: Math.max(0, cd.sonar - 1),
      salvo: Math.max(0, cd.salvo - 1),
      repair: Math.max(0, cd.repair - 1),
    },
  };
}

function resolveSingleShot(
  shots: HundirShotCell[],
  enemyFleet: HundirShipState[],
  row: number,
  col: number
): {
  shots: HundirShotCell[];
  enemyFleet: HundirShipState[];
  outcome: 'already' | 'miss' | 'hit' | 'sunk';
  sunkShipType: HundirShipState['type'] | null;
} {
  if (shots.some((s) => s.row === row && s.col === col)) {
    return { shots, enemyFleet, outcome: 'already', sunkShipType: null };
  }

  const targetShip = findShipAt(enemyFleet, row, col);
  if (!targetShip) {
    return {
      shots: [...shots, { row, col, result: 'miss' }],
      enemyFleet,
      outcome: 'miss',
      sunkShipType: null,
    };
  }

  const updatedFleet = enemyFleet.map((s) => {
    if (s.type !== targetShip.type) return s;
    const alreadyHit = s.hits.some((h) => h.row === row && h.col === col);
    return alreadyHit ? s : { ...s, hits: [...s.hits, { row, col }] };
  });

  const afterShip = updatedFleet.find((s) => s.type === targetShip.type)!;
  if (isShipSunk(afterShip)) {
    const sunkCellSet = new Set(getShipCells(afterShip, afterShip.length).map((c) => `${c.row},${c.col}`));
    const updatedShots: HundirShotCell[] = [
      ...shots.map((s) =>
        sunkCellSet.has(`${s.row},${s.col}`)
          ? { row: s.row, col: s.col, result: 'sunk' as const, shipType: afterShip.type }
          : s
      ),
      { row, col, result: 'sunk', shipType: afterShip.type },
    ];
    return {
      shots: updatedShots,
      enemyFleet: updatedFleet,
      outcome: 'sunk',
      sunkShipType: afterShip.type,
    };
  }

  return {
    shots: [...shots, { row, col, result: 'hit' }],
    enemyFleet: updatedFleet,
    outcome: 'hit',
    sunkShipType: null,
  };
}

export const hundirFlotaEngine: GameEngine<
  HundirFlotaConfig,
  HundirFlotaServerState,
  HundirFlotaPublicState,
  HundirFlotaPlayerSecret,
  HundirFlotaMove
> = {
  manifest: hundirFlotaManifest,

  parseConfig(rawConfig: unknown): HundirFlotaConfig {
    return HundirFlotaConfigSchema.parse(rawConfig ?? {});
  },

  parseMove(rawMove: unknown): HundirFlotaMove {
    return HundirFlotaMoveSchema.parse(rawMove);
  },

  initState(players: RoomPlayer[], config: HundirFlotaConfig, ctx: EngineContext): HundirFlotaServerState {
    const ordered = [...players].sort((a, b) => a.order - b.order);
    const p0 = ordered[0]!.uid;
    const p1 = ordered[1]!.uid;
    const firstIdx: 0 | 1 = ctx.rng() < 0.5 ? 0 : 1;

    return {
      phase: 'deploy',
      startedAtMs: ctx.nowMs,
      finishedAtMs: null,
      config,
      playerOrder: [p0, p1],
      currentTurnIndex: firstIdx,
      fleetsByPlayer: { [p0]: [], [p1]: [] },
      readyByPlayer: { [p0]: false, [p1]: false },
      shotsByAttacker: { [p0]: [], [p1]: [] },
      sonarPingsByPlayer: { [p0]: [], [p1]: [] },
      energyByPlayer: { [p0]: 0, [p1]: 0 },
      cooldownsByPlayer: {
        [p0]: { sonar: 0, salvo: 0, repair: 0 },
        [p1]: { sonar: 0, salvo: 0, repair: 0 },
      },
      repairsUsedByPlayer: { [p0]: 0, [p1]: 0 },
      turnNumber: 1,
      lastAction: 'Despliega tu flota para comenzar la batalla.',
      winnerUid: null,
      log: [],
    };
  },

  validateMove(state, userId, move): ValidationResult {
    if (state.phase === 'finished') {
      return { ok: false, code: 'GAME_FINISHED', message: 'La partida ya terminó.' };
    }
    if (!state.playerOrder.includes(userId)) {
      return { ok: false, code: 'NOT_PLAYER', message: 'No participas en este duelo.' };
    }
    if (move.type === 'resign') return { ok: true };

    if (state.phase === 'deploy') {
      if (move.type !== 'place_fleet') {
        return { ok: false, code: 'WRONG_PHASE', message: 'Primero debes desplegar tu flota.' };
      }
      if (state.readyByPlayer[userId]) {
        return { ok: false, code: 'ALREADY_READY', message: 'Ya confirmaste tu flota.' };
      }
      const check = validateFleetPlacement(move.ships, state.config.boardSize, state.config.noAdjacentShips);
      if (!check.ok) {
        return { ok: false, code: 'INVALID_FLEET', message: check.message };
      }
      return { ok: true };
    }

    // Fase battle
    if (move.type === 'place_fleet') {
      return { ok: false, code: 'WRONG_PHASE', message: 'La batalla ya ha comenzado.' };
    }
    const activeUid = state.playerOrder[state.currentTurnIndex];
    if (userId !== activeUid) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'No es tu turno.' };
    }

    const size = state.config.boardSize;
    if (move.row >= size || move.col >= size) {
      return { ok: false, code: 'OUT_OF_BOUNDS', message: 'Coordenada fuera del tablero.' };
    }

    const energy = state.energyByPlayer[userId] ?? 0;
    const cd = state.cooldownsByPlayer[userId] ?? { sonar: 0, salvo: 0, repair: 0 };
    const myShots = state.shotsByAttacker[userId] ?? [];

    if (move.type === 'fire') {
      if (myShots.some((s) => s.row === move.row && s.col === move.col)) {
        return { ok: false, code: 'ALREADY_SHOT', message: 'Ya disparaste a esa casilla.' };
      }
      return { ok: true };
    }

    if (!state.config.abilitiesEnabled) {
      return { ok: false, code: 'ABILITIES_DISABLED', message: 'Las habilidades están desactivadas en esta sala.' };
    }

    if (move.type === 'use_sonar') {
      if (energy < SONAR_COST) return { ok: false, code: 'NO_ENERGY', message: `Necesitas ${SONAR_COST} de energía para Sonar.` };
      if (cd.sonar > 0) return { ok: false, code: 'ON_COOLDOWN', message: `Sonar en recarga (${cd.sonar} turnos).` };
      return { ok: true };
    }

    if (move.type === 'use_salvo') {
      if (energy < SALVO_COST) return { ok: false, code: 'NO_ENERGY', message: `Necesitas ${SALVO_COST} de energía para Salva.` };
      if (cd.salvo > 0) return { ok: false, code: 'ON_COOLDOWN', message: `Salva en recarga (${cd.salvo} turnos).` };
      const cross = [
        [move.row, move.col],
        [move.row - 1, move.col],
        [move.row + 1, move.col],
        [move.row, move.col - 1],
        [move.row, move.col + 1],
      ].filter(([r, c]) => r! >= 0 && c! >= 0 && r! < size && c! < size);
      const hasUnshot = cross.some(([r, c]) => !myShots.some((s) => s.row === r && s.col === c));
      if (!hasUnshot) {
        return { ok: false, code: 'NO_TARGETS', message: 'Todas las casillas de esa cruz ya fueron atacadas.' };
      }
      return { ok: true };
    }

    if (move.type === 'use_repair') {
      if (energy < REPAIR_COST) return { ok: false, code: 'NO_ENERGY', message: `Necesitas ${REPAIR_COST} de energía para Reparar.` };
      if (cd.repair > 0) return { ok: false, code: 'ON_COOLDOWN', message: `Reparación en recarga (${cd.repair} turnos).` };
      if ((state.repairsUsedByPlayer[userId] ?? 0) >= MAX_REPAIRS) {
        return { ok: false, code: 'MAX_REPAIRS', message: `Límite alcanzado (${MAX_REPAIRS} reparaciones por partida).` };
      }
      const myFleet = state.fleetsByPlayer[userId] ?? [];
      const ship = findShipAt(myFleet, move.row, move.col);
      if (!ship) return { ok: false, code: 'NO_SHIP', message: 'No tienes ningún barco en esa casilla.' };
      if (isShipSunk(ship)) return { ok: false, code: 'SHIP_SUNK', message: 'No puedes reparar un barco ya hundido.' };
      if (ship.repairedOnce) return { ok: false, code: 'ALREADY_REPAIRED', message: 'Ese barco ya fue reparado una vez.' };
      if (!ship.hits.some((h) => h.row === move.row && h.col === move.col)) {
        return { ok: false, code: 'NOT_DAMAGED', message: 'Esa sección del barco no tiene daños.' };
      }
      return { ok: true };
    }

    return { ok: false, code: 'UNKNOWN_MOVE', message: 'Acción no reconocida.' };
  },

  applyMove(state, userId, move, ctx): HundirFlotaServerState {
    const oppUid = getOpponent(state, userId);

    if (move.type === 'resign') {
      return {
        ...state,
        phase: 'finished',
        finishedAtMs: ctx.nowMs,
        winnerUid: oppUid,
        lastAction: 'Partida decidida por rendición.',
        log: addLog(state.log, userId, 'se ha rendido.', state.turnNumber),
      };
    }

    if (move.type === 'place_fleet') {
      const specByType = new Map(getFleetSpec(state.config.boardSize).map((s) => [s.type, s.length]));
      const fleet: HundirShipState[] = move.ships.map((p) => ({
        ...p,
        length: specByType.get(p.type)!,
        hits: [],
        repairedOnce: false,
      }));
      const nextReady = { ...state.readyByPlayer, [userId]: true };
      const bothReady = state.playerOrder.every((u) => nextReady[u]);
      const startEnergy = state.config.abilitiesEnabled ? START_ENERGY : 0;

      return {
        ...state,
        fleetsByPlayer: { ...state.fleetsByPlayer, [userId]: fleet },
        readyByPlayer: nextReady,
        phase: bothReady ? 'battle' : 'deploy',
        energyByPlayer: bothReady
          ? { [state.playerOrder[0]]: startEnergy, [state.playerOrder[1]]: startEnergy }
          : state.energyByPlayer,
        lastAction: bothReady
          ? '¡Flotas listas! Comienza el combate.'
          : 'Un jugador ya ha desplegado su flota.',
      };
    }

    const nextTurnIndex: 0 | 1 = state.currentTurnIndex === 0 ? 1 : 0;

    if (move.type === 'fire') {
      const res = resolveSingleShot(
        state.shotsByAttacker[userId] ?? [],
        state.fleetsByPlayer[oppUid] ?? [],
        move.row,
        move.col
      );
      const label = coordLabel(move.row, move.col);
      const enemyAllSunk = res.enemyFleet.every(isShipSunk);
      let myEnergy = state.energyByPlayer[userId] ?? 0;

      let msg = `Disparo en ${label}: ¡agua!`;
      if (res.outcome === 'hit') msg = `Disparo en ${label}: ¡tocado!`;
      if (res.outcome === 'sunk' && res.sunkShipType) {
        msg = `Disparo en ${label}: ¡tocado y hundido (${SHIP_LABELS[res.sunkShipType]})!`;
        if (state.config.abilitiesEnabled) myEnergy = Math.min(MAX_ENERGY, myEnergy + 1);
      }

      if (enemyAllSunk) {
        return {
          ...state,
          phase: 'finished',
          finishedAtMs: ctx.nowMs,
          winnerUid: userId,
          shotsByAttacker: { ...state.shotsByAttacker, [userId]: res.shots },
          fleetsByPlayer: { ...state.fleetsByPlayer, [oppUid]: res.enemyFleet },
          energyByPlayer: { ...state.energyByPlayer, [userId]: myEnergy },
          lastAction: `${msg} ¡Flota enemiga destruida!`,
          log: addLog(state.log, userId, msg, state.turnNumber),
        };
      }

      const keepTurn = state.config.bonusTurnOnHit && (res.outcome === 'hit' || res.outcome === 'sunk');
      if (keepTurn) {
        return {
          ...state,
          shotsByAttacker: { ...state.shotsByAttacker, [userId]: res.shots },
          fleetsByPlayer: { ...state.fleetsByPlayer, [oppUid]: res.enemyFleet },
          energyByPlayer: { ...state.energyByPlayer, [userId]: myEnergy },
          turnNumber: state.turnNumber + 1,
          lastAction: `${msg} Vuelves a disparar.`,
          log: addLog(state.log, userId, `${msg} (turno extra)`, state.turnNumber),
        };
      }

      const nextTick = tickNextPlayer(state, oppUid);
      return {
        ...state,
        currentTurnIndex: nextTurnIndex,
        shotsByAttacker: { ...state.shotsByAttacker, [userId]: res.shots },
        fleetsByPlayer: { ...state.fleetsByPlayer, [oppUid]: res.enemyFleet },
        energyByPlayer: { ...state.energyByPlayer, [userId]: myEnergy, [oppUid]: nextTick.energy },
        cooldownsByPlayer: { ...state.cooldownsByPlayer, [oppUid]: nextTick.cooldowns },
        turnNumber: state.turnNumber + 1,
        lastAction: msg,
        log: addLog(state.log, userId, msg, state.turnNumber),
      };
    }

    if (move.type === 'use_sonar') {
      const enemyFleet = state.fleetsByPlayer[oppUid] ?? [];
      let count = 0;
      for (const ship of enemyFleet) {
        const cells = getShipCells(ship, ship.length);
        for (const c of cells) {
          const inZone = Math.abs(c.row - move.row) <= 1 && Math.abs(c.col - move.col) <= 1;
          const isHit = ship.hits.some((h) => h.row === c.row && h.col === c.col);
          if (inZone && !isHit) count++;
        }
      }
      const ping: HundirSonarPing = {
        centerRow: move.row,
        centerCol: move.col,
        count,
        turn: state.turnNumber,
      };
      const label = coordLabel(move.row, move.col);
      const nextTick = tickNextPlayer(state, oppUid);
      const myEnergy = Math.max(0, (state.energyByPlayer[userId] ?? 0) - SONAR_COST);
      const myCd = { ...(state.cooldownsByPlayer[userId] ?? { sonar: 0, salvo: 0, repair: 0 }), sonar: SONAR_CD };

      return {
        ...state,
        currentTurnIndex: nextTurnIndex,
        sonarPingsByPlayer: {
          ...state.sonarPingsByPlayer,
          [userId]: [...(state.sonarPingsByPlayer[userId] ?? []), ping],
        },
        energyByPlayer: { ...state.energyByPlayer, [userId]: myEnergy, [oppUid]: nextTick.energy },
        cooldownsByPlayer: { ...state.cooldownsByPlayer, [userId]: myCd, [oppUid]: nextTick.cooldowns },
        turnNumber: state.turnNumber + 1,
        lastAction: `Sonar lanzado alrededor de ${label} (informe privado).`,
        log: addLog(state.log, userId, `lanzó un Sonar en ${label}.`, state.turnNumber),
      };
    }

    if (move.type === 'use_salvo') {
      const size = state.config.boardSize;
      const targets = [
        [move.row, move.col],
        [move.row - 1, move.col],
        [move.row + 1, move.col],
        [move.row, move.col - 1],
        [move.row, move.col + 1],
      ].filter(([r, c]) => r! >= 0 && c! >= 0 && r! < size && c! < size) as Array<[number, number]>;

      let shots = state.shotsByAttacker[userId] ?? [];
      let enemyFleet = state.fleetsByPlayer[oppUid] ?? [];
      let hits = 0;
      const sunkNames: string[] = [];

      for (const [r, c] of targets) {
        const res = resolveSingleShot(shots, enemyFleet, r, c);
        shots = res.shots;
        enemyFleet = res.enemyFleet;
        if (res.outcome === 'hit' || res.outcome === 'sunk') hits++;
        if (res.outcome === 'sunk' && res.sunkShipType) sunkNames.push(SHIP_LABELS[res.sunkShipType]);
      }

      const label = coordLabel(move.row, move.col);
      const summary =
        sunkNames.length > 0
          ? `Salva en ${label}: ${hits} impacto(s), hundido ${sunkNames.join(', ')}!`
          : hits > 0
          ? `Salva en ${label}: ${hits} impacto(s)!`
          : `Salva en ${label}: agua en toda la cruz.`;

      let myEnergy = Math.max(0, (state.energyByPlayer[userId] ?? 0) - SALVO_COST);
      if (sunkNames.length > 0) myEnergy = Math.min(MAX_ENERGY, myEnergy + sunkNames.length);
      const myCd = { ...(state.cooldownsByPlayer[userId] ?? { sonar: 0, salvo: 0, repair: 0 }), salvo: SALVO_CD };
      const enemyAllSunk = enemyFleet.every(isShipSunk);

      if (enemyAllSunk) {
        return {
          ...state,
          phase: 'finished',
          finishedAtMs: ctx.nowMs,
          winnerUid: userId,
          shotsByAttacker: { ...state.shotsByAttacker, [userId]: shots },
          fleetsByPlayer: { ...state.fleetsByPlayer, [oppUid]: enemyFleet },
          energyByPlayer: { ...state.energyByPlayer, [userId]: myEnergy },
          cooldownsByPlayer: { ...state.cooldownsByPlayer, [userId]: myCd },
          lastAction: `${summary} ¡Flota enemiga destruida!`,
          log: addLog(state.log, userId, summary, state.turnNumber),
        };
      }

      const nextTick = tickNextPlayer(state, oppUid);
      return {
        ...state,
        currentTurnIndex: nextTurnIndex,
        shotsByAttacker: { ...state.shotsByAttacker, [userId]: shots },
        fleetsByPlayer: { ...state.fleetsByPlayer, [oppUid]: enemyFleet },
        energyByPlayer: { ...state.energyByPlayer, [userId]: myEnergy, [oppUid]: nextTick.energy },
        cooldownsByPlayer: { ...state.cooldownsByPlayer, [userId]: myCd, [oppUid]: nextTick.cooldowns },
        turnNumber: state.turnNumber + 1,
        lastAction: summary,
        log: addLog(state.log, userId, summary, state.turnNumber),
      };
    }

    // use_repair
    const myFleet = (state.fleetsByPlayer[userId] ?? []).map((ship) => {
      const hasHit = ship.hits.some((h) => h.row === move.row && h.col === move.col);
      if (!hasHit) return ship;
      return {
        ...ship,
        hits: ship.hits.filter((h) => !(h.row === move.row && h.col === move.col)),
        repairedOnce: true,
      };
    });
    const oppShots = (state.shotsByAttacker[oppUid] ?? []).filter(
      (s) => !(s.row === move.row && s.col === move.col)
    );
    const nextTick = tickNextPlayer(state, oppUid);
    const myEnergy = Math.max(0, (state.energyByPlayer[userId] ?? 0) - REPAIR_COST);
    const myCd = { ...(state.cooldownsByPlayer[userId] ?? { sonar: 0, salvo: 0, repair: 0 }), repair: REPAIR_CD };

    return {
      ...state,
      currentTurnIndex: nextTurnIndex,
      fleetsByPlayer: { ...state.fleetsByPlayer, [userId]: myFleet },
      shotsByAttacker: { ...state.shotsByAttacker, [oppUid]: oppShots },
      energyByPlayer: { ...state.energyByPlayer, [userId]: myEnergy, [oppUid]: nextTick.energy },
      cooldownsByPlayer: { ...state.cooldownsByPlayer, [userId]: myCd, [oppUid]: nextTick.cooldowns },
      repairsUsedByPlayer: {
        ...state.repairsUsedByPlayer,
        [userId]: (state.repairsUsedByPlayer[userId] ?? 0) + 1,
      },
      turnNumber: state.turnNumber + 1,
      lastAction: '¡Un barco ha sido reparado de urgencia!',
      log: addLog(state.log, userId, 'reparó una sección dañada de su flota.', state.turnNumber),
    };
  },

  onPlayerLeave(state, userId, ctx): HundirFlotaServerState {
    if (state.phase === 'finished' || !state.playerOrder.includes(userId)) return state;
    const oppUid = getOpponent(state, userId);
    return {
      ...state,
      phase: 'finished',
      finishedAtMs: ctx.nowMs,
      winnerUid: oppUid,
      lastAction: 'Partida finalizada por abandono del rival.',
      log: addLog(state.log, userId, 'abandonó la batalla.', state.turnNumber),
    };
  },

  checkWinner(state): WinnerCheckResult | null {
    if (state.phase !== 'finished' || !state.winnerUid) return null;
    const oppUid = getOpponent(state, state.winnerUid);
    return {
      finished: true,
      winnerIds: [state.winnerUid],
      placements: [
        { uid: state.winnerUid, rank: 1, label: 'Victoria naval' },
        { uid: oppUid, rank: 2, label: 'Flota hundida / rendida' },
      ],
      summary: '¡Victoria naval!',
    };
  },

  projectPublicState(state): HundirFlotaPublicState {
    const [p0, p1] = state.playerOrder;
    const sunkShipsByOwner: Record<string, HundirSunkShip[]> = {};
    const remainingShipsByOwner: Record<string, number> = {};
    const specLen = getFleetSpec(state.config.boardSize).length;

    for (const uid of [p0, p1]) {
      const fleet = state.fleetsByPlayer[uid] ?? [];
      const sunk = fleet.filter(isShipSunk).map(toPublicShip);
      sunkShipsByOwner[uid] = sunk;
      remainingShipsByOwner[uid] = fleet.length > 0 ? fleet.length - sunk.length : specLen;
    }

    const revealedFleets =
      state.phase === 'finished'
        ? {
            [p0]: (state.fleetsByPlayer[p0] ?? []).map(toPublicShip),
            [p1]: (state.fleetsByPlayer[p1] ?? []).map(toPublicShip),
          }
        : null;

    const publicShotsByAttacker: Record<string, HundirShotCell[]> = {};
    for (const [uid, shots] of Object.entries(state.shotsByAttacker)) {
      publicShotsByAttacker[uid] = shots.map((s) =>
        s.result === 'sunk' && s.shipType
          ? { row: s.row, col: s.col, result: s.result, shipType: s.shipType }
          : { row: s.row, col: s.col, result: s.result }
      );
    }

    return {
      phase: state.phase,
      boardSize: state.config.boardSize,
      abilitiesEnabled: state.config.abilitiesEnabled,
      bonusTurnOnHit: state.config.bonusTurnOnHit,
      noAdjacentShips: state.config.noAdjacentShips,
      playerOrder: state.playerOrder,
      currentTurnIndex: state.currentTurnIndex,
      readyByPlayer: state.readyByPlayer,
      shotsByAttacker: publicShotsByAttacker,
      sunkShipsByOwner,
      remainingShipsByOwner,
      energyByPlayer: state.energyByPlayer,
      cooldownsByPlayer: state.cooldownsByPlayer,
      repairsUsedByPlayer: state.repairsUsedByPlayer,
      turnNumber: state.turnNumber,
      lastAction: state.lastAction,
      winnerUid: state.winnerUid,
      log: state.log,
      revealedFleets,
    };
  },

  projectPlayerSecret(state, userId): HundirFlotaPlayerSecret | null {
    if (!state.playerOrder.includes(userId)) return null;
    return {
      myShips: state.fleetsByPlayer[userId] ?? [],
      sonarPings: state.sonarPingsByPlayer[userId] ?? [],
    };
  },

  getTurnSummary(state): TurnSummary {
    const activePlayerIds =
      state.phase === 'finished'
        ? []
        : state.phase === 'deploy'
        ? state.playerOrder.filter((uid) => !state.readyByPlayer[uid])
        : [state.playerOrder[state.currentTurnIndex]];
    return {
      activePlayerIds,
      phase: state.phase,
      turnNumber: state.turnNumber,
      deadlineAtMs: null,
    };
  },

  extractMatchResult(state, players, ctx): MatchResult | null {
    if (state.phase !== 'finished' || !state.winnerUid) return null;
    const durationMs = Math.max(0, (state.finishedAtMs ?? ctx.nowMs) - state.startedAtMs);
    return {
      kind: 'competitive',
      gameType: 'hundir-flota',
      scoringCategory: 'duel',
      durationMs,
      placements: state.playerOrder.map((uid) => {
        const player = players.find((x) => x.uid === uid);
        const won = uid === state.winnerUid;
        return {
          uid,
          isGuest: player?.isGuest ?? false,
          rank: won ? 1 : 2,
          won,
        };
      }),
    };
  },
};
