import {
  assignParchisColors,
  getOuterSquare,
  isSafeOuterSquare,
  PARCHIS_GOAL_STEPS,
  PARCHIS_OUTER_MAX_STEPS,
  parchisManifest,
  ParchisConfigSchema,
  ParchisMoveSchema,
  type MatchResult,
  type ParchisColor,
  type ParchisConfig,
  type ParchisLegalMove,
  type ParchisLogEntry,
  type ParchisMove,
  type ParchisPlayerSecret,
  type ParchisPublicState,
  type RoomPlayer,
  type TurnSummary,
  type WinnerCheckResult,
} from '@salon/shared';
import type { EngineContext, GameEngine, ValidationResult } from '../engine.js';

export interface ParchisServerState {
  phase: 'roll' | 'choose_move' | 'finished';
  startedAtMs: number;
  finishedAtMs: number | null;
  config: ParchisConfig;
  playerOrder: string[];
  currentTurnIndex: number;
  colors: Record<string, ParchisColor>;
  tokens: Record<string, [number, number, number, number]>;
  lastRoll: number | null;
  pendingMoveSteps: number | null;
  pendingBonus: number | null;
  consecutiveSixes: number;
  extraTurnPending: boolean;
  lastMovedTokenIndex: number | null;
  log: ParchisLogEntry[];
  nextLogId: number;
  winnerUid: string | null;
  turnNumber: number;
}

interface Occupant {
  uid: string;
  tokenIndex: number;
  color: ParchisColor;
}

function getOuterOccupantsMap(state: ParchisServerState): Map<number, Occupant[]> {
  const map = new Map<number, Occupant[]>();
  for (const uid of state.playerOrder) {
    const color = state.colors[uid]!;
    const list = state.tokens[uid]!;
    list.forEach((steps, tokenIndex) => {
      const sq = getOuterSquare(color, steps);
      if (sq === null) return;
      const arr = map.get(sq) ?? [];
      arr.push({ uid, tokenIndex, color });
      map.set(sq, arr);
    });
  }
  return map;
}

function isBarrierAt(occ: Occupant[] | undefined): boolean {
  if (!occ || occ.length < 2) return false;
  return occ[0]!.uid === occ[1]!.uid;
}

function canEnterExit(state: ParchisServerState, uid: string, occMap: Map<number, Occupant[]>): { ok: boolean; willCapture: boolean } {
  const color = state.colors[uid]!;
  const startSq = getOuterSquare(color, 0)!;
  const occ = occMap.get(startSq) ?? [];
  if (occ.length < 2) return { ok: true, willCapture: false };
  const ownCount = occ.filter((o) => o.uid === uid).length;
  if (ownCount >= 2) return { ok: false, willCapture: false };
  return { ok: true, willCapture: true };
}

function isPathClear(
  color: ParchisColor,
  fromSteps: number,
  toSteps: number,
  occMap: Map<number, Occupant[]>
): boolean {
  for (let s = fromSteps + 1; s <= toSteps; s++) {
    const sq = getOuterSquare(color, s);
    if (sq === null) break; // ya está en el pasillo privado
    const occ = occMap.get(sq);
    if (isBarrierAt(occ)) return false;
    if (s === toSteps && occ && occ.length >= 2) return false;
  }
  return true;
}

function findOwnBarrierTokens(state: ParchisServerState, uid: string): Set<number> {
  const color = state.colors[uid]!;
  const bySq = new Map<number, number[]>();
  state.tokens[uid]!.forEach((steps, idx) => {
    const sq = getOuterSquare(color, steps);
    if (sq === null) return;
    const arr = bySq.get(sq) ?? [];
    arr.push(idx);
    bySq.set(sq, arr);
  });
  const barrierTokens = new Set<number>();
  for (const idxs of bySq.values()) {
    if (idxs.length >= 2) {
      idxs.forEach((i) => barrierTokens.add(i));
    }
  }
  return barrierTokens;
}

export function computeLegalMoves(
  state: ParchisServerState,
  uid: string,
  stepsAmount: number,
  isDieRoll: boolean
): ParchisLegalMove[] {
  if (state.phase === 'finished') return [];
  const color = state.colors[uid];
  const tokens = state.tokens[uid];
  if (!color || !tokens) return [];

  const occMap = getOuterOccupantsMap(state);

  // Salida obligatoria con 5 si hay ficha en casa y la casilla de salida permite entrar
  if (isDieRoll && stepsAmount === 5) {
    const homeIdx = tokens.findIndex((s) => s === -1) as -1 | 0 | 1 | 2 | 3;
    if (homeIdx !== -1) {
      const exitCheck = canEnterExit(state, uid, occMap);
      if (exitCheck.ok) {
        return [
          {
            tokenIndex: homeIdx,
            fromSteps: -1,
            toSteps: 0,
            stepsDelta: 0,
            isExit: true,
            willCapture: exitCheck.willCapture,
            willGoal: false,
          },
        ];
      }
    }
  }

  const moves: ParchisLegalMove[] = [];
  tokens.forEach((fromSteps, rawIdx) => {
    const tokenIndex = rawIdx as 0 | 1 | 2 | 3;
    if (fromSteps < 0 || fromSteps >= PARCHIS_GOAL_STEPS) return;
    const toSteps = fromSteps + stepsAmount;
    if (toSteps > PARCHIS_GOAL_STEPS) return;
    if (!isPathClear(color, fromSteps, toSteps, occMap)) return;

    let willCapture = false;
    if (toSteps <= PARCHIS_OUTER_MAX_STEPS) {
      const destSq = getOuterSquare(color, toSteps)!;
      const destOcc = occMap.get(destSq) ?? [];
      if (!isSafeOuterSquare(destSq) && destOcc.length === 1 && destOcc[0]!.uid !== uid) {
        willCapture = true;
      }
    }

    moves.push({
      tokenIndex,
      fromSteps,
      toSteps,
      stepsDelta: stepsAmount,
      isExit: false,
      willCapture,
      willGoal: toSteps === PARCHIS_GOAL_STEPS,
    });
  });

  // Obligación de abrir barrera propia al sacar 6 (si existe alguna jugada legal con ella)
  if (isDieRoll && (stepsAmount === 6 || stepsAmount === 7)) {
    const barrierTokens = findOwnBarrierTokens(state, uid);
    if (barrierTokens.size > 0) {
      const breaking = moves.filter((m) => barrierTokens.has(m.tokenIndex));
      if (breaking.length > 0) return breaking;
    }
  }

  return moves;
}

function appendLog(state: ParchisServerState, uid: string, text: string, nowMs: number): { log: ParchisLogEntry[]; nextLogId: number } {
  const entry: ParchisLogEntry = { id: state.nextLogId, uid, text, atMs: nowMs };
  return {
    log: [...state.log.slice(-11), entry],
    nextLogId: state.nextLogId + 1,
  };
}

function endTurn(state: ParchisServerState, uid: string, text: string, nowMs: number): ParchisServerState {
  const nextIndex = (state.currentTurnIndex + 1) % state.playerOrder.length;
  const { log, nextLogId } = appendLog(state, uid, text, nowMs);
  return {
    ...state,
    phase: 'roll',
    currentTurnIndex: nextIndex,
    pendingMoveSteps: null,
    pendingBonus: null,
    consecutiveSixes: 0,
    extraTurnPending: false,
    lastMovedTokenIndex: null,
    log,
    nextLogId,
    turnNumber: state.turnNumber + 1,
  };
}

function continueOrEndTurn(state: ParchisServerState, uid: string, text: string, nowMs: number): ParchisServerState {
  if (state.extraTurnPending) {
    const { log, nextLogId } = appendLog(state, uid, text, nowMs);
    return {
      ...state,
      phase: 'roll',
      pendingMoveSteps: null,
      pendingBonus: null,
      extraTurnPending: false,
      log,
      nextLogId,
      turnNumber: state.turnNumber + 1,
    };
  }
  return endTurn(state, uid, text, nowMs);
}

function totalProgress(tokens: [number, number, number, number]): number {
  return tokens.reduce((sum, t) => sum + (t < 0 ? 0 : t + 1), 0);
}

export const parchisEngine: GameEngine<
  ParchisConfig,
  ParchisServerState,
  ParchisPublicState,
  ParchisPlayerSecret,
  ParchisMove
> = {
  manifest: parchisManifest,

  parseConfig(rawConfig: unknown): ParchisConfig {
    return ParchisConfigSchema.parse(rawConfig ?? {});
  },

  parseMove(rawMove: unknown): ParchisMove {
    return ParchisMoveSchema.parse(rawMove);
  },

  initState(players: RoomPlayer[], config: ParchisConfig, ctx: EngineContext): ParchisServerState {
    const ordered = [...players].sort((a, b) => a.order - b.order);
    const assigned = assignParchisColors(ordered.length);
    const playerOrder = ordered.map((p) => p.uid);
    const colors: Record<string, ParchisColor> = {};
    const tokens: Record<string, [number, number, number, number]> = {};

    ordered.forEach((p, idx) => {
      colors[p.uid] = assigned[idx % assigned.length]!;
      tokens[p.uid] = config.startWithOneOut ? [0, -1, -1, -1] : [-1, -1, -1, -1];
    });

    return {
      phase: 'roll',
      startedAtMs: ctx.nowMs,
      finishedAtMs: null,
      config,
      playerOrder,
      currentTurnIndex: 0,
      colors,
      tokens,
      lastRoll: null,
      pendingMoveSteps: null,
      pendingBonus: null,
      consecutiveSixes: 0,
      extraTurnPending: false,
      lastMovedTokenIndex: null,
      log: [],
      nextLogId: 1,
      winnerUid: null,
      turnNumber: 1,
    };
  },

  validateMove(state, userId, move): ValidationResult {
    if (state.phase === 'finished') {
      return { ok: false, code: 'GAME_FINISHED', message: 'La partida ya ha terminado.' };
    }
    const activeUid = state.playerOrder[state.currentTurnIndex];
    if (activeUid !== userId) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Es el turno de otro jugador.' };
    }

    if (move.type === 'roll_dice') {
      if (state.phase !== 'roll') {
        return { ok: false, code: 'CHOOSE_MOVE', message: 'Elige primero qué ficha mover.' };
      }
      return { ok: true };
    }

    if (state.phase !== 'choose_move') {
      return { ok: false, code: 'ROLL_FIRST', message: 'Primero tira el dado.' };
    }
    const steps = state.pendingBonus ?? state.pendingMoveSteps ?? 0;
    const isDieRoll = state.pendingBonus === null;
    const legal = computeLegalMoves(state, userId, steps, isDieRoll);
    if (!legal.some((m) => m.tokenIndex === move.tokenIndex)) {
      return { ok: false, code: 'ILLEGAL_MOVE', message: 'Esa ficha no puede realizar ese movimiento.' };
    }
    return { ok: true };
  },

  applyMove(state, userId, move, ctx): ParchisServerState {
    if (move.type === 'roll_dice') {
      const roll = Math.floor(ctx.rng() * 6) + 1;
      const myTokens = state.tokens[userId]!;

      if (roll === 6) {
        const nextSixes = state.consecutiveSixes + 1;
        if (nextSixes >= 3) {
          const tokens = { ...state.tokens };
          const copy: [number, number, number, number] = [...myTokens];
          const lastIdx = state.lastMovedTokenIndex;
          let sentHome = false;
          if (lastIdx !== null && copy[lastIdx]! >= 0 && copy[lastIdx]! <= PARCHIS_OUTER_MAX_STEPS) {
            copy[lastIdx] = -1;
            tokens[userId] = copy;
            sentHome = true;
          }
          return endTurn(
            { ...state, tokens, lastRoll: 6 },
            userId,
            sentHome
              ? '¡Tres seises seguidos! Última ficha de vuelta a casa.'
              : '¡Tres seises seguidos! Pierde el turno (ficha a salvo en pasillo).',
            ctx.nowMs
          );
        }

        const allOut = myTokens.every((t) => t !== -1);
        const moveSteps =
          state.config.sixCountsSevenWhenAllOut && allOut ? 7 : 6;
        const legal = computeLegalMoves(
          { ...state, consecutiveSixes: nextSixes, extraTurnPending: true },
          userId,
          moveSteps,
          true
        );

        if (legal.length === 0) {
          const { log, nextLogId } = appendLog(
            state,
            userId,
            `Sacó un 6 (sin jugada posible), repite turno.`,
            ctx.nowMs
          );
          return {
            ...state,
            phase: 'roll',
            lastRoll: 6,
            pendingMoveSteps: null,
            pendingBonus: null,
            consecutiveSixes: nextSixes,
            extraTurnPending: false,
            log,
            nextLogId,
            turnNumber: state.turnNumber + 1,
          };
        }

        return {
          ...state,
          phase: 'choose_move',
          lastRoll: 6,
          pendingMoveSteps: moveSteps,
          pendingBonus: null,
          consecutiveSixes: nextSixes,
          extraTurnPending: true,
        };
      }

      const legal = computeLegalMoves(
        { ...state, consecutiveSixes: 0, extraTurnPending: false },
        userId,
        roll,
        true
      );
      if (legal.length === 0) {
        return endTurn(
          { ...state, lastRoll: roll },
          userId,
          `Sacó un ${roll}, pero no tiene jugada legal.`,
          ctx.nowMs
        );
      }

      return {
        ...state,
        phase: 'choose_move',
        lastRoll: roll,
        pendingMoveSteps: roll,
        pendingBonus: null,
        consecutiveSixes: 0,
        extraTurnPending: false,
      };
    }

    // move_token
    const steps = state.pendingBonus ?? state.pendingMoveSteps ?? 0;
    const isDieRoll = state.pendingBonus === null;
    const legal = computeLegalMoves(state, userId, steps, isDieRoll);
    const chosen = legal.find((m) => m.tokenIndex === move.tokenIndex)!;

    const myColor = state.colors[userId]!;
    const occMap = getOuterOccupantsMap(state);
    const tokens: Record<string, [number, number, number, number]> = {};
    for (const [uid, arr] of Object.entries(state.tokens)) {
      tokens[uid] = [...arr];
    }

    tokens[userId]![chosen.tokenIndex] = chosen.toSteps;
    let earnedBonus: number | null = null;
    let msg = chosen.isExit
      ? 'Saca una ficha a la salida.'
      : isDieRoll
      ? `Avanza ${steps} casillas.`
      : `Avanza bonus de ${steps} casillas.`;

    // Resolver captura (en salida con 2 fichas o en casilla no segura)
    if (chosen.willCapture) {
      const destSq = getOuterSquare(myColor, chosen.toSteps)!;
      const destOcc = occMap.get(destSq) ?? [];
      const victim = destOcc.find((o) => o.uid !== userId);
      if (victim) {
        tokens[victim.uid]![victim.tokenIndex] = -1;
        earnedBonus = 20;
        msg = chosen.isExit
          ? '¡Saca ficha y come! Cuenta 20.'
          : '¡Se ha comido una ficha! Cuenta 20.';
      }
    } else if (chosen.willGoal) {
      const allHome = tokens[userId]!.every((t) => t === PARCHIS_GOAL_STEPS);
      if (allHome) {
        const { log, nextLogId } = appendLog(
          state,
          userId,
          '¡Metió su 4.ª ficha en la Meta y gana la partida!',
          ctx.nowMs
        );
        return {
          ...state,
          phase: 'finished',
          finishedAtMs: ctx.nowMs,
          tokens,
          pendingMoveSteps: null,
          pendingBonus: null,
          extraTurnPending: false,
          lastMovedTokenIndex: chosen.tokenIndex,
          log,
          nextLogId,
          winnerUid: userId,
          turnNumber: state.turnNumber + 1,
        };
      }
      earnedBonus = 10;
      msg = '¡Ficha en Meta! Cuenta 10.';
    }

    const updatedBase: ParchisServerState = {
      ...state,
      tokens,
      lastMovedTokenIndex: chosen.tokenIndex,
    };

    if (earnedBonus !== null) {
      const bonusLegal = computeLegalMoves(updatedBase, userId, earnedBonus, false);
      if (bonusLegal.length > 0) {
        const { log, nextLogId } = appendLog(updatedBase, userId, msg, ctx.nowMs);
        return {
          ...updatedBase,
          phase: 'choose_move',
          pendingMoveSteps: null,
          pendingBonus: earnedBonus,
          log,
          nextLogId,
        };
      }
      msg += ` (Sin jugada para contar ${earnedBonus}.)`;
    }

    return continueOrEndTurn(updatedBase, userId, msg, ctx.nowMs);
  },

  onPlayerLeave(state, userId, ctx): ParchisServerState {
    if (state.phase === 'finished') return state;
    const idx = state.playerOrder.indexOf(userId);
    if (idx === -1) return state;

    const remaining = state.playerOrder.filter((id) => id !== userId);
    if (remaining.length === 1) {
      const { log, nextLogId } = appendLog(
        state,
        remaining[0]!,
        'Victoria al abandonar los demás jugadores.',
        ctx.nowMs
      );
      return {
        ...state,
        phase: 'finished',
        finishedAtMs: ctx.nowMs,
        playerOrder: remaining,
        currentTurnIndex: 0,
        winnerUid: remaining[0]!,
        log,
        nextLogId,
      };
    }

    const nextIdx =
      idx < state.currentTurnIndex
        ? state.currentTurnIndex - 1
        : state.currentTurnIndex >= remaining.length
        ? 0
        : state.currentTurnIndex;
    return {
      ...state,
      playerOrder: remaining,
      currentTurnIndex: nextIdx,
      phase: idx === state.currentTurnIndex ? 'roll' : state.phase,
      pendingMoveSteps: idx === state.currentTurnIndex ? null : state.pendingMoveSteps,
      pendingBonus: idx === state.currentTurnIndex ? null : state.pendingBonus,
    };
  },

  checkWinner(state): WinnerCheckResult | null {
    if (state.phase !== 'finished' || !state.winnerUid) return null;
    const ranked = [...state.playerOrder].sort(
      (a, b) => totalProgress(state.tokens[b]!) - totalProgress(state.tokens[a]!)
    );
    return {
      finished: true,
      winnerIds: [state.winnerUid],
      placements: ranked.map((uid, idx) => {
        const goalCount = state.tokens[uid]!.filter((t) => t === PARCHIS_GOAL_STEPS).length;
        return {
          uid,
          rank: idx + 1,
          score: totalProgress(state.tokens[uid]!),
          label: `${goalCount}/4 en meta`,
        };
      }),
      summary: '¡Victoria en el Parchís!',
    };
  },

  projectPublicState(state): ParchisPublicState {
    const activeUid = state.playerOrder[state.currentTurnIndex];
    const legalMoves =
      state.phase === 'choose_move' && activeUid
        ? computeLegalMoves(
            state,
            activeUid,
            state.pendingBonus ?? state.pendingMoveSteps ?? 0,
            state.pendingBonus === null
          )
        : [];
    return {
      phase: state.phase,
      playerOrder: state.playerOrder,
      currentTurnIndex: state.currentTurnIndex,
      colors: state.colors,
      tokens: state.tokens,
      lastRoll: state.lastRoll,
      pendingMoveSteps: state.pendingMoveSteps,
      pendingBonus: state.pendingBonus,
      consecutiveSixes: state.consecutiveSixes,
      extraTurnPending: state.extraTurnPending,
      legalMoves,
      log: state.log,
      winnerUid: state.winnerUid,
      turnNumber: state.turnNumber,
    };
  },

  projectPlayerSecret(state, userId): ParchisPlayerSecret | null {
    const color = state.colors[userId];
    return color ? { color } : null;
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
    if (state.phase !== 'finished' || !state.winnerUid) return null;
    const ranked = [...state.playerOrder].sort(
      (a, b) => totalProgress(state.tokens[b]!) - totalProgress(state.tokens[a]!)
    );
    return {
      kind: 'competitive',
      gameType: 'parchis',
      scoringCategory: 'party_board',
      durationMs: Math.max(0, (state.finishedAtMs ?? ctx.nowMs) - state.startedAtMs),
      placements: ranked.map((uid, idx) => {
        const p = players.find((x) => x.uid === uid);
        return {
          uid,
          isGuest: p?.isGuest ?? false,
          rank: idx + 1,
          won: uid === state.winnerUid,
          score: totalProgress(state.tokens[uid]!),
        };
      }),
    };
  },
};
