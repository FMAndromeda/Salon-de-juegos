import {
  getNextGoose,
  OCA_BRIDGES,
  OCA_DICE,
  OCA_GOAL,
  OCA_INN,
  OCA_LABYRINTH,
  OCA_LABYRINTH_TO,
  OCA_PLAYER_COLORS,
  OCA_PRISON,
  OCA_SKULL,
  OCA_WELL,
  ocaManifest,
  OcaConfigSchema,
  OcaMoveSchema,
  type MatchResult,
  type OcaConfig,
  type OcaLogEntry,
  type OcaMove,
  type OcaPlayerSecret,
  type OcaPublicState,
  type RoomPlayer,
  type TurnSummary,
  type WinnerCheckResult,
} from '@salon/shared';
import type { EngineContext, GameEngine, ValidationResult } from '../engine.js';

export interface OcaServerState {
  phase: 'playing' | 'finished';
  startedAtMs: number;
  finishedAtMs: number | null;
  config: OcaConfig;
  playerOrder: string[];
  currentTurnIndex: number;
  positions: Record<string, number>;
  skipTurns: Record<string, number>;
  colors: Record<string, string>;
  wellTrappedUid: string | null;
  lastRoll: number | null;
  lastRhyme: string | null;
  log: OcaLogEntry[];
  nextLogId: number;
  winnerUid: string | null;
  turnNumber: number;
}

function advanceTurn(
  playerOrder: string[],
  startIndex: number,
  skipTurns: Record<string, number>
): { nextIndex: number; nextSkip: Record<string, number> } {
  const nextSkip = { ...skipTurns };
  const n = playerOrder.length;
  if (n === 0) return { nextIndex: 0, nextSkip };

  let safety = 0;
  let idx = (startIndex + 1) % n;
  while (safety < n * 5) {
    const uid = playerOrder[idx]!;
    const skip = nextSkip[uid] ?? 0;
    if (skip <= 0) {
      return { nextIndex: idx, nextSkip };
    }
    nextSkip[uid] = skip - 1;
    idx = (idx + 1) % n;
    safety++;
  }
  return { nextIndex: (startIndex + 1) % n, nextSkip };
}

function resolveLanding(
  pos: number,
  wellMaxTurns: 2 | 3
): {
  finalPos: number;
  extraTurn: boolean;
  skip: number;
  trappedInWell: boolean;
  rhyme: string;
} {
  let finalPos = pos;
  let extraTurn = false;
  let skip = 0;
  let trappedInWell = false;
  const notes: string[] = [];

  const nextGoose = getNextGoose(finalPos);
  if (nextGoose !== null) {
    finalPos = nextGoose;
    if (finalPos === OCA_GOAL) {
      return {
        finalPos: OCA_GOAL,
        extraTurn: false,
        skip: 0,
        trappedInWell: false,
        rhyme: '¡De oca a oca y al Jardín de la Oca!',
      };
    }
    extraTurn = true;
    notes.push(`De oca a oca (casilla ${finalPos}) y tiro porque me toca.`);
  } else if (OCA_BRIDGES[finalPos] !== undefined) {
    finalPos = OCA_BRIDGES[finalPos]!;
    extraTurn = true;
    notes.push(`De puente a puente (casilla ${finalPos}) y tiro porque me lleva la corriente.`);
  } else if (OCA_DICE[finalPos] !== undefined) {
    finalPos = OCA_DICE[finalPos]!;
    extraTurn = true;
    notes.push(`De dado a dado (casilla ${finalPos}) y tiro porque me ha tocado.`);
  } else if (finalPos === OCA_INN) {
    skip = 1;
    notes.push('Posada (19): pierdes 1 turno descansando.');
  } else if (finalPos === OCA_WELL) {
    skip = wellMaxTurns;
    trappedInWell = true;
    notes.push(`Pozo (31): atrapado hasta que alguien caiga o pasen ${wellMaxTurns} turnos.`);
  } else if (finalPos === OCA_LABYRINTH) {
    finalPos = OCA_LABYRINTH_TO;
    notes.push('Laberinto (42): retrocedes hasta la casilla 30.');
  } else if (finalPos === OCA_PRISON) {
    skip = 2;
    notes.push('Cárcel (56): pierdes 2 turnos.');
  } else if (finalPos === OCA_SKULL) {
    finalPos = 1;
    notes.push('¡Calavera (58)! Vuelves a empezar en la casilla 1.');
  } else if (finalPos === OCA_GOAL) {
    notes.push('¡Llegada exacta al Jardín de la Oca (63)!');
  }

  return {
    finalPos,
    extraTurn,
    skip,
    trappedInWell,
    rhyme: notes[0] ?? `Avanza a la casilla ${finalPos}.`,
  };
}

export const ocaEngine: GameEngine<
  OcaConfig,
  OcaServerState,
  OcaPublicState,
  OcaPlayerSecret,
  OcaMove
> = {
  manifest: ocaManifest,

  parseConfig(rawConfig: unknown): OcaConfig {
    return OcaConfigSchema.parse(rawConfig ?? {});
  },

  parseMove(rawMove: unknown): OcaMove {
    return OcaMoveSchema.parse(rawMove);
  },

  initState(players: RoomPlayer[], config: OcaConfig, ctx: EngineContext): OcaServerState {
    const ordered = [...players].sort((a, b) => a.order - b.order);
    const playerOrder = ordered.map((p) => p.uid);
    const positions: Record<string, number> = {};
    const skipTurns: Record<string, number> = {};
    const colors: Record<string, string> = {};

    ordered.forEach((p, idx) => {
      positions[p.uid] = 1;
      skipTurns[p.uid] = 0;
      colors[p.uid] = OCA_PLAYER_COLORS[idx % OCA_PLAYER_COLORS.length]!;
    });

    return {
      phase: 'playing',
      startedAtMs: ctx.nowMs,
      finishedAtMs: null,
      config,
      playerOrder,
      currentTurnIndex: 0,
      positions,
      skipTurns,
      colors,
      wellTrappedUid: null,
      lastRoll: null,
      lastRhyme: null,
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
    if (!state.playerOrder.includes(userId)) {
      return { ok: false, code: 'NOT_PLAYER', message: 'No participas en esta partida.' };
    }
    const activeUid = state.playerOrder[state.currentTurnIndex];
    if (move.type === 'roll_dice' && activeUid !== userId) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Espera a tu turno para tirar.' };
    }
    return { ok: true };
  },

  applyMove(state, userId, _move, ctx): OcaServerState {
    const roll = Math.floor(ctx.rng() * 6) + 1;
    const from = state.positions[userId] ?? 1;
    let rawTo = from + roll;
    let bounced = false;
    if (rawTo > OCA_GOAL) {
      rawTo = OCA_GOAL - (rawTo - OCA_GOAL);
      bounced = true;
    }

    const res = resolveLanding(rawTo, state.config.wellMaxTurns);
    const positions = { ...state.positions, [userId]: res.finalPos };
    let skipTurns = { ...state.skipTurns };
    let wellTrappedUid = state.wellTrappedUid;

    if (res.trappedInWell) {
      if (wellTrappedUid && wellTrappedUid !== userId) {
        skipTurns[wellTrappedUid] = 0;
      }
      wellTrappedUid = userId;
      skipTurns[userId] = res.skip;
    } else if (res.skip > 0) {
      skipTurns[userId] = res.skip;
    }

    const rhyme = bounced
      ? `Rebota en la 63 hacia la ${rawTo}. ${res.rhyme}`
      : res.rhyme;

    const entry: OcaLogEntry = {
      id: state.nextLogId,
      uid: userId,
      roll,
      from,
      to: res.finalPos,
      rhyme,
      extraTurn: res.extraTurn,
      atMs: ctx.nowMs,
    };
    const log = [...state.log.slice(-11), entry];

    if (res.finalPos >= OCA_GOAL) {
      return {
        ...state,
        phase: 'finished',
        finishedAtMs: ctx.nowMs,
        positions,
        skipTurns,
        wellTrappedUid,
        lastRoll: roll,
        lastRhyme: rhyme,
        log,
        nextLogId: state.nextLogId + 1,
        winnerUid: userId,
        turnNumber: state.turnNumber + 1,
      };
    }

    let nextIndex = state.currentTurnIndex;
    if (!res.extraTurn) {
      const adv = advanceTurn(state.playerOrder, state.currentTurnIndex, skipTurns);
      nextIndex = adv.nextIndex;
      skipTurns = adv.nextSkip;
      if (wellTrappedUid && (skipTurns[wellTrappedUid] ?? 0) === 0) {
        wellTrappedUid = null;
      }
    }

    return {
      ...state,
      positions,
      skipTurns,
      wellTrappedUid,
      currentTurnIndex: nextIndex,
      lastRoll: roll,
      lastRhyme: rhyme,
      log,
      nextLogId: state.nextLogId + 1,
      turnNumber: state.turnNumber + 1,
    };
  },

  onPlayerLeave(state, userId, ctx): OcaServerState {
    if (state.phase === 'finished') return state;
    const idx = state.playerOrder.indexOf(userId);
    if (idx === -1) return state;

    const remaining = state.playerOrder.filter((id) => id !== userId);
    if (remaining.length === 1) {
      return {
        ...state,
        phase: 'finished',
        finishedAtMs: ctx.nowMs,
        playerOrder: remaining,
        currentTurnIndex: 0,
        winnerUid: remaining[0]!,
        lastRhyme: 'Victoria al abandonar los demás jugadores.',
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
      wellTrappedUid: state.wellTrappedUid === userId ? null : state.wellTrappedUid,
    };
  },

  checkWinner(state): WinnerCheckResult | null {
    if (state.phase !== 'finished' || !state.winnerUid) return null;
    const ranked = [...state.playerOrder].sort(
      (a, b) => (state.positions[b] ?? 1) - (state.positions[a] ?? 1)
    );
    return {
      finished: true,
      winnerIds: [state.winnerUid],
      placements: ranked.map((uid, idx) => ({
        uid,
        rank: idx + 1,
        score: state.positions[uid] ?? 1,
        label: `Casilla ${state.positions[uid] ?? 1}`,
      })),
      summary: '¡Al Jardín de la Oca (63)!',
    };
  },

  projectPublicState(state): OcaPublicState {
    return {
      phase: state.phase,
      playerOrder: state.playerOrder,
      currentTurnIndex: state.currentTurnIndex,
      positions: state.positions,
      skipTurns: state.skipTurns,
      colors: state.colors,
      wellTrappedUid: state.wellTrappedUid,
      lastRoll: state.lastRoll,
      lastRhyme: state.lastRhyme,
      log: state.log,
      winnerUid: state.winnerUid,
      turnNumber: state.turnNumber,
    };
  },

  projectPlayerSecret(_state, userId): OcaPlayerSecret {
    return { uid: userId };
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
      (a, b) => (state.positions[b] ?? 1) - (state.positions[a] ?? 1)
    );
    return {
      kind: 'competitive',
      gameType: 'oca',
      scoringCategory: 'party_board',
      durationMs: Math.max(0, (state.finishedAtMs ?? ctx.nowMs) - state.startedAtMs),
      placements: ranked.map((uid, idx) => {
        const p = players.find((x) => x.uid === uid);
        return {
          uid,
          isGuest: p?.isGuest ?? false,
          rank: idx + 1,
          won: uid === state.winnerUid,
          score: state.positions[uid] ?? 1,
        };
      }),
    };
  },
};
