import {
  areFriendlyHexesConnected,
  conquistaHexManifest,
  ConquistaHexConfigSchema,
  ConquistaHexMoveSchema,
  generateHexMap,
  HEX_PLAYER_COLORS,
  type ConquistaHexConfig,
  type ConquistaHexMove,
  type ConquistaHexPlayerSecret,
  type ConquistaHexPublicState,
  type HexBattleReport,
  type HexRegionDef,
  type HexTerritoryState,
  type MatchResult,
  type RoomPlayer,
  type TurnSummary,
  type WinnerCheckResult,
} from '@salon/shared';
import type { EngineContext, GameEngine, ValidationResult } from '../engine.js';

export interface ConquistaHexServerState {
  phase: 'reinforce' | 'attack' | 'fortify' | 'finished';
  startedAtMs: number;
  finishedAtMs: number | null;
  config: ConquistaHexConfig;
  majorityTarget: number;
  roundNumber: number;
  turnNumber: number;
  playerOrder: string[];
  eliminatedIds: string[];
  colors: Record<string, string>;
  currentTurnIndex: number;
  reinforcementsLeft: number;
  regions: HexRegionDef[];
  territories: Record<string, HexTerritoryState>;
  viewBox: string;
  lastBattle: HexBattleReport | null;
  lastEvent: string | null;
  winnerUid: string | null;
  log: Array<{ id: string; uid: string; text: string }>;
}

function ownedHexes(territories: Record<string, HexTerritoryState>, uid: string): HexTerritoryState[] {
  return Object.values(territories).filter((t) => t.ownerId === uid);
}

export function computeReinforcements(
  territories: Record<string, HexTerritoryState>,
  regions: HexRegionDef[],
  uid: string
): number {
  const owned = ownedHexes(territories, uid).length;
  let total = Math.max(3, Math.floor(owned / 3));
  for (const r of regions) {
    if (r.hexIds.length > 0 && r.hexIds.every((id) => territories[id]?.ownerId === uid)) {
      total += r.bonus;
    }
  }
  return total;
}

function addLog(
  log: Array<{ id: string; uid: string; text: string }>,
  uid: string,
  text: string,
  turn: number
): Array<{ id: string; uid: string; text: string }> {
  const prevSeq = log.length > 0 ? Number(log[log.length - 1]!.id.split('-').pop() || 0) : 0;
  const nextSeq = Number.isFinite(prevSeq) ? prevSeq + 1 : log.length + 1;
  return [...log.slice(-24), { id: `ch-${turn}-${nextSeq}`, uid, text }];
}

function rollDice(count: number, rng: () => number): number[] {
  const rolls: number[] = [];
  for (let i = 0; i < count; i++) {
    rolls.push(1 + Math.floor(rng() * 6));
  }
  return rolls.sort((a, b) => b - a);
}

function advanceToNextTurn(
  state: ConquistaHexServerState,
  territories: Record<string, HexTerritoryState>,
  eliminatedIds: string[],
  log: Array<{ id: string; uid: string; text: string }>,
  lastBattle: HexBattleReport | null,
  lastEvent: string,
  nowMs: number
): ConquistaHexServerState {
  const alive = state.playerOrder.filter((uid) => !eliminatedIds.includes(uid));
  if (alive.length <= 1) {
    return {
      ...state,
      phase: 'finished',
      finishedAtMs: nowMs,
      territories,
      eliminatedIds,
      winnerUid: alive[0] ?? state.playerOrder[0] ?? null,
      lastBattle,
      lastEvent: '¡Último imperio en pie!',
      log,
    };
  }

  let nextIdx = state.currentTurnIndex;
  let wrapped = false;
  for (let step = 0; step < state.playerOrder.length; step++) {
    nextIdx = (nextIdx + 1) % state.playerOrder.length;
    if (nextIdx === 0) wrapped = true;
    const cand = state.playerOrder[nextIdx]!;
    if (!eliminatedIds.includes(cand)) break;
  }

  const nextRound = wrapped ? state.roundNumber + 1 : state.roundNumber;
  if (state.config.turnLimit > 0 && nextRound > state.config.turnLimit) {
    const ranked = [...alive].sort((a, b) => {
      const aHex = ownedHexes(territories, a);
      const bHex = ownedHexes(territories, b);
      if (bHex.length !== aHex.length) return bHex.length - aHex.length;
      const aTroops = aHex.reduce((s, t) => s + t.troops, 0);
      const bTroops = bHex.reduce((s, t) => s + t.troops, 0);
      return bTroops - aTroops;
    });
    return {
      ...state,
      phase: 'finished',
      finishedAtMs: nowMs,
      roundNumber: state.config.turnLimit,
      territories,
      eliminatedIds,
      winnerUid: ranked[0] ?? null,
      lastBattle,
      lastEvent: 'Límite de rondas alcanzado: gana quien controla más territorio.',
      log: addLog(log, ranked[0]!, 'ganó al terminar el límite de rondas.', state.turnNumber),
    };
  }

  const nextUid = state.playerOrder[nextIdx]!;
  const reinforcementsLeft = computeReinforcements(territories, state.regions, nextUid);
  return {
    ...state,
    phase: 'reinforce',
    roundNumber: nextRound,
    turnNumber: state.turnNumber + 1,
    currentTurnIndex: nextIdx,
    reinforcementsLeft,
    territories,
    eliminatedIds,
    lastBattle,
    lastEvent,
    log,
  };
}

export const conquistaHexEngine: GameEngine<
  ConquistaHexConfig,
  ConquistaHexServerState,
  ConquistaHexPublicState,
  ConquistaHexPlayerSecret,
  ConquistaHexMove
> = {
  manifest: conquistaHexManifest,

  parseConfig(rawConfig: unknown): ConquistaHexConfig {
    return ConquistaHexConfigSchema.parse(rawConfig ?? {});
  },

  parseMove(rawMove: unknown): ConquistaHexMove {
    return ConquistaHexMoveSchema.parse(rawMove);
  },

  initState(players: RoomPlayer[], config: ConquistaHexConfig, ctx: EngineContext): ConquistaHexServerState {
    const ordered = [...players].sort((a, b) => a.order - b.order);
    const playerOrder = ordered.map((p) => p.uid);
    const colors: Record<string, string> = {};
    playerOrder.forEach((uid, i) => {
      colors[uid] = HEX_PLAYER_COLORS[i % HEX_PLAYER_COLORS.length]!;
    });

    const map = generateHexMap(config.mapSize, playerOrder, ctx.rng);
    const totalHexes = Object.keys(map.territories).length;
    const majorityTarget = Math.ceil(totalHexes * 0.65);
    const firstUid = playerOrder[0]!;
    const reinforcementsLeft = computeReinforcements(map.territories, map.regions, firstUid);

    return {
      phase: 'reinforce',
      startedAtMs: ctx.nowMs,
      finishedAtMs: null,
      config,
      majorityTarget,
      roundNumber: 1,
      turnNumber: 1,
      playerOrder,
      eliminatedIds: [],
      colors,
      currentTurnIndex: 0,
      reinforcementsLeft,
      regions: map.regions,
      territories: map.territories,
      viewBox: map.viewBox,
      lastBattle: null,
      lastEvent: 'Despliega tus refuerzos para iniciar la conquista.',
      winnerUid: null,
      log: [],
    };
  },

  validateMove(state, userId, move): ValidationResult {
    if (state.phase === 'finished') {
      return { ok: false, code: 'GAME_FINISHED', message: 'La partida ya terminó.' };
    }
    const activeUid = state.playerOrder[state.currentTurnIndex];
    if (userId !== activeUid) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'No es tu turno.' };
    }

    if (move.type === 'deploy') {
      if (state.phase !== 'reinforce') {
        return { ok: false, code: 'WRONG_PHASE', message: 'No estás en fase de refuerzos.' };
      }
      const hex = Object.hasOwn(state.territories, move.hexId) ? state.territories[move.hexId] : undefined;
      if (!hex || hex.ownerId !== userId) {
        return { ok: false, code: 'NOT_OWNER', message: 'Solo puedes reforzar tus propios territorios.' };
      }
      if (move.amount > state.reinforcementsLeft) {
        return { ok: false, code: 'INVALID_AMOUNT', message: 'No tienes tantos refuerzos disponibles.' };
      }
      return { ok: true };
    }

    if (move.type === 'attack') {
      if (state.phase !== 'attack') {
        return { ok: false, code: 'WRONG_PHASE', message: 'Primero coloca todos tus refuerzos.' };
      }
      const from = Object.hasOwn(state.territories, move.fromId) ? state.territories[move.fromId] : undefined;
      const to = Object.hasOwn(state.territories, move.toId) ? state.territories[move.toId] : undefined;
      if (!from || !to) return { ok: false, code: 'INVALID_HEX', message: 'Territorio no válido.' };
      if (from.ownerId !== userId) return { ok: false, code: 'NOT_OWNER', message: 'No controlas el hexágono de origen.' };
      if (to.ownerId === userId) return { ok: false, code: 'FRIENDLY_TARGET', message: 'No puedes atacar un territorio propio.' };
      if (!from.neighbors.includes(to.id)) return { ok: false, code: 'NOT_ADJACENT', message: 'Solo puedes atacar territorios adyacentes.' };
      if (from.troops < 2) return { ok: false, code: 'LOW_TROOPS', message: 'Necesitas al menos 2 tropas para atacar.' };
      return { ok: true };
    }

    if (move.type === 'end_attacks') {
      if (state.phase !== 'attack') {
        return { ok: false, code: 'WRONG_PHASE', message: 'No estás en fase de ataque.' };
      }
      return { ok: true };
    }

    if (move.type === 'fortify') {
      if (state.phase !== 'fortify') {
        return { ok: false, code: 'WRONG_PHASE', message: 'Primero termina tus ataques.' };
      }
      const from = Object.hasOwn(state.territories, move.fromId) ? state.territories[move.fromId] : undefined;
      const to = Object.hasOwn(state.territories, move.toId) ? state.territories[move.toId] : undefined;
      if (!from || !to || from.ownerId !== userId || to.ownerId !== userId) {
        return { ok: false, code: 'NOT_OWNER', message: 'Ambos hexágonos deben ser tuyos.' };
      }
      if (move.amount >= from.troops) {
        return { ok: false, code: 'LOW_TROOPS', message: 'Debes dejar al menos 1 tropa en origen.' };
      }
      if (!areFriendlyHexesConnected(state.territories, userId, move.fromId, move.toId)) {
        return { ok: false, code: 'NOT_CONNECTED', message: 'No hay un camino propio que conecte esos territorios.' };
      }
      return { ok: true };
    }

    if (move.type === 'end_turn') {
      if (state.phase !== 'attack' && state.phase !== 'fortify') {
        return { ok: false, code: 'WRONG_PHASE', message: 'Despliega tus refuerzos antes de pasar turno.' };
      }
      return { ok: true };
    }

    return { ok: false, code: 'UNKNOWN_MOVE', message: 'Acción no reconocida.' };
  },

  applyMove(state, userId, move, ctx): ConquistaHexServerState {
    if (move.type === 'deploy') {
      const target = state.territories[move.hexId]!;
      const territories = {
        ...state.territories,
        [move.hexId]: { ...target, troops: target.troops + move.amount },
      };
      const left = state.reinforcementsLeft - move.amount;
      return {
        ...state,
        territories,
        reinforcementsLeft: left,
        phase: left === 0 ? 'attack' : 'reinforce',
        lastEvent: left === 0 ? '¡Refuerzos listos! Hora de atacar.' : `Desplegadas +${move.amount} tropas.`,
      };
    }

    if (move.type === 'attack') {
      const from = state.territories[move.fromId]!;
      const to = state.territories[move.toId]!;
      const attCount = Math.min(move.diceCount ?? 3, 3, from.troops - 1);
      const defCount = Math.min(2, to.troops);
      const attDice = rollDice(attCount, ctx.rng);
      const defDice = rollDice(defCount, ctx.rng);

      let attLosses = 0;
      let defLosses = 0;
      const pairs = Math.min(attDice.length, defDice.length);
      for (let i = 0; i < pairs; i++) {
        if (attDice[i]! > defDice[i]!) defLosses++;
        else attLosses++;
      }

      const prevDefender = to.ownerId;
      const newFromTroops = from.troops - attLosses;
      const newToTroops = to.troops - defLosses;
      const conquered = newToTroops <= 0;

      let territories: Record<string, HexTerritoryState>;
      if (conquered) {
        const moveIn = Math.min(newFromTroops - 1, Math.max(attDice.length, Math.ceil((newFromTroops - 1) / 2)));
        territories = {
          ...state.territories,
          [from.id]: { ...from, troops: newFromTroops - moveIn },
          [to.id]: { ...to, ownerId: userId, troops: Math.max(1, moveIn) },
        };
      } else {
        territories = {
          ...state.territories,
          [from.id]: { ...from, troops: newFromTroops },
          [to.id]: { ...to, troops: newToTroops },
        };
      }

      const report: HexBattleReport = {
        fromId: from.id,
        toId: to.id,
        attackerUid: userId,
        defenderUid: prevDefender,
        attackerDice: attDice,
        defenderDice: defDice,
        attackerLosses: attLosses,
        defenderLosses: defLosses,
        conquered,
        turnNumber: state.turnNumber,
      };

      const eliminatedIds = [...state.eliminatedIds];
      if (conquered && prevDefender && !eliminatedIds.includes(prevDefender)) {
        if (ownedHexes(territories, prevDefender).length === 0) {
          eliminatedIds.push(prevDefender);
        }
      }

      const msg = conquered
        ? `¡Conquista! (${attDice.join(',')} vs ${defDice.join(',')})`
        : `Combate: -${attLosses} atac. / -${defLosses} def.`;
      const log = addLog(state.log, userId, msg, state.turnNumber);

      // Comprobar victoria
      const myOwned = ownedHexes(territories, userId).length;
      const alive = state.playerOrder.filter((uid) => !eliminatedIds.includes(uid));
      const wonByMajority = state.config.winCondition === 'majority' && myOwned >= state.majorityTarget;
      const wonByElim = alive.length <= 1;

      if (wonByMajority || wonByElim) {
        return {
          ...state,
          phase: 'finished',
          finishedAtMs: ctx.nowMs,
          territories,
          eliminatedIds,
          winnerUid: userId,
          lastBattle: report,
          lastEvent: wonByMajority
            ? `¡Dominio alcanzado (${myOwned}/${Object.keys(territories).length} hexágonos)!`
            : '¡Conquista total!',
          log,
        };
      }

      return {
        ...state,
        territories,
        eliminatedIds,
        lastBattle: report,
        lastEvent: msg,
        log,
      };
    }

    if (move.type === 'end_attacks') {
      return {
        ...state,
        phase: 'fortify',
        lastEvent: 'Reagrupa tropas entre dos hexágonos conectados o termina turno.',
      };
    }

    if (move.type === 'fortify') {
      const from = state.territories[move.fromId]!;
      const to = state.territories[move.toId]!;
      const territories = {
        ...state.territories,
        [from.id]: { ...from, troops: from.troops - move.amount },
        [to.id]: { ...to, troops: to.troops + move.amount },
      };
      const log = addLog(state.log, userId, `reagrupó ${move.amount} tropa(s).`, state.turnNumber);
      return advanceToNextTurn(
        state,
        territories,
        state.eliminatedIds,
        log,
        state.lastBattle,
        `Reagrupadas ${move.amount} tropa(s). Turno siguiente.`,
        ctx.nowMs
      );
    }

    // end_turn
    return advanceToNextTurn(
      state,
      state.territories,
      state.eliminatedIds,
      state.log,
      state.lastBattle,
      'Turno finalizado.',
      ctx.nowMs
    );
  },

  onPlayerLeave(state, userId, ctx): ConquistaHexServerState {
    if (state.phase === 'finished' || !state.playerOrder.includes(userId)) return state;
    const territories: Record<string, HexTerritoryState> = {};
    for (const [id, t] of Object.entries(state.territories)) {
      territories[id] = t.ownerId === userId ? { ...t, ownerId: null } : t;
    }
    const eliminatedIds = state.eliminatedIds.includes(userId)
      ? state.eliminatedIds
      : [...state.eliminatedIds, userId];
    const log = addLog(state.log, userId, 'abandonó la conquista (sus territorios pasan a neutrales).', state.turnNumber);

    const alive = state.playerOrder.filter((uid) => !eliminatedIds.includes(uid));
    if (alive.length <= 1) {
      return {
        ...state,
        phase: 'finished',
        finishedAtMs: ctx.nowMs,
        territories,
        eliminatedIds,
        winnerUid: alive[0] ?? null,
        lastEvent: 'Victoria por abandono.',
        log,
      };
    }

    if (state.playerOrder[state.currentTurnIndex] === userId) {
      return advanceToNextTurn(state, territories, eliminatedIds, log, state.lastBattle, 'Turno saltado por abandono.', ctx.nowMs);
    }

    return {
      ...state,
      territories,
      eliminatedIds,
      log,
    };
  },

  checkWinner(state): WinnerCheckResult | null {
    if (state.phase !== 'finished') return null;
    const ranked = [...state.playerOrder].sort((a, b) => {
      if (a === state.winnerUid) return -1;
      if (b === state.winnerUid) return 1;
      const aElim = state.eliminatedIds.includes(a);
      const bElim = state.eliminatedIds.includes(b);
      if (aElim !== bElim) return aElim ? 1 : -1;
      const aHex = ownedHexes(state.territories, a);
      const bHex = ownedHexes(state.territories, b);
      if (bHex.length !== aHex.length) return bHex.length - aHex.length;
      return bHex.reduce((s, t) => s + t.troops, 0) - aHex.reduce((s, t) => s + t.troops, 0);
    });
    return {
      finished: true,
      winnerIds: state.winnerUid ? [state.winnerUid] : [],
      placements: ranked.map((uid, idx) => {
        const hexes = ownedHexes(state.territories, uid);
        const troops = hexes.reduce((s, t) => s + t.troops, 0);
        return {
          uid,
          rank: idx + 1,
          score: hexes.length,
          label: `${hexes.length} hex. · ${troops} tropas`,
        };
      }),
      summary: '¡Conquista finalizada!',
    };
  },

  projectPublicState(state): ConquistaHexPublicState {
    return {
      phase: state.phase,
      mapSize: state.config.mapSize,
      winCondition: state.config.winCondition,
      majorityTarget: state.majorityTarget,
      turnLimit: state.config.turnLimit,
      roundNumber: state.roundNumber,
      turnNumber: state.turnNumber,
      playerOrder: state.playerOrder,
      eliminatedIds: state.eliminatedIds,
      colors: state.colors,
      currentTurnIndex: state.currentTurnIndex,
      reinforcementsLeft: state.reinforcementsLeft,
      regions: state.regions,
      territories: state.territories,
      viewBox: state.viewBox,
      lastBattle: state.lastBattle,
      lastEvent: state.lastEvent,
      winnerUid: state.winnerUid,
      log: state.log,
    };
  },

  projectPlayerSecret(state, userId): ConquistaHexPlayerSecret | null {
    if (!state.playerOrder.includes(userId)) return null;
    return { uid: userId, color: state.colors[userId] ?? HEX_PLAYER_COLORS[0] };
  },

  getTurnSummary(state): TurnSummary {
    const active = state.playerOrder[state.currentTurnIndex];
    return {
      activePlayerIds: state.phase === 'finished' || !active ? [] : [active],
      phase: state.phase,
      turnNumber: state.turnNumber,
      deadlineAtMs: null,
    };
  },

  extractMatchResult(state, players, ctx): MatchResult | null {
    if (state.phase !== 'finished') return null;
    const durationMs = Math.max(0, (state.finishedAtMs ?? ctx.nowMs) - state.startedAtMs);
    const ranked = [...state.playerOrder].sort((a, b) => {
      if (a === state.winnerUid) return -1;
      if (b === state.winnerUid) return 1;
      const aElim = state.eliminatedIds.includes(a);
      const bElim = state.eliminatedIds.includes(b);
      if (aElim !== bElim) return aElim ? 1 : -1;
      const aHex = ownedHexes(state.territories, a).length;
      const bHex = ownedHexes(state.territories, b).length;
      return bHex - aHex;
    });
    return {
      kind: 'competitive',
      gameType: 'conquista-hex',
      scoringCategory: 'party_board',
      durationMs,
      placements: ranked.map((uid, idx) => {
        const player = players.find((x) => x.uid === uid);
        return {
          uid,
          isGuest: player?.isGuest ?? false,
          rank: idx + 1,
          won: uid === state.winnerUid,
          score: ownedHexes(state.territories, uid).length,
        };
      }),
    };
  },
};
