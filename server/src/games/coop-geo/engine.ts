import {
  assignCoopColors,
  COOP_GEO_COUNTRY_BY_ISO2,
  COOP_GEO_REGION_LABELS,
  coopGeoManifest,
  CoopGeoConfigSchema,
  CoopGeoMoveSchema,
  getCountriesForRegion,
  type CoopGeoConfig,
  type CoopGeoFeedback,
  type CoopGeoMove,
  type CoopGeoPlayerSecret,
  type CoopGeoPublicState,
  type CoopGeoSolvedItem,
  type CoopGeoTargetView,
  type MatchResult,
  type RoomPlayer,
  type TurnSummary,
  type WinnerCheckResult,
} from '@salon/shared';
import type { EngineContext, GameEngine, ValidationResult } from '../engine.js';

export interface CoopGeoServerState {
  phase: 'playing' | 'finished';
  startedAtMs: number;
  finishedAtMs: number | null;
  deadlineAtMs: number | null;
  config: CoopGeoConfig;
  playerOrder: string[];
  colors: Record<string, string>;
  lives: number;
  maxLives: number;
  streak: number;
  score: number;
  targetIsoList: string[];
  sharedQueue: string[];
  lotsByPlayer: Record<string, string[]>;
  solved: Record<string, CoopGeoSolvedItem>;
  countsByPlayer: Record<string, number>;
  lastFeedback: CoopGeoFeedback | null;
  perfectClear: boolean;
  finishReason: string | null;
}

function shuffle<T>(arr: T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = tmp;
  }
  return copy;
}

function toTargetView(iso2: string, mode: CoopGeoConfig['mode']): CoopGeoTargetView | null {
  const c = COOP_GEO_COUNTRY_BY_ISO2[iso2];
  if (!c) return null;
  if (mode === 'capitals') {
    return {
      label: c.capital,
      hint: `Capital en ${COOP_GEO_REGION_LABELS[c.region]}`,
      flag: null,
    };
  }
  if (mode === 'flags') {
    return {
      label: `¿Dónde está esta bandera?`,
      hint: `Región: ${COOP_GEO_REGION_LABELS[c.region]}`,
      flag: c.flag,
    };
  }
  return {
    label: c.name,
    hint: `Región: ${COOP_GEO_REGION_LABELS[c.region]}`,
    flag: null,
  };
}

export const coopGeoEngine: GameEngine<
  CoopGeoConfig,
  CoopGeoServerState,
  CoopGeoPublicState,
  CoopGeoPlayerSecret,
  CoopGeoMove
> = {
  manifest: coopGeoManifest,

  parseConfig(rawConfig: unknown): CoopGeoConfig {
    return CoopGeoConfigSchema.parse(rawConfig ?? {});
  },

  parseMove(rawMove: unknown): CoopGeoMove {
    return CoopGeoMoveSchema.parse(rawMove);
  },

  initState(players: RoomPlayer[], config: CoopGeoConfig, ctx: EngineContext): CoopGeoServerState {
    const ordered = [...players].sort((a, b) => a.order - b.order);
    const playerOrder = ordered.map((p) => p.uid);
    const colors = assignCoopColors(playerOrder);

    const pool = shuffle(getCountriesForRegion(config.region), ctx.rng);
    const count = Math.min(config.itemCount, pool.length);
    const selected = pool.slice(0, count).map((c) => c.iso2);

    const lotsByPlayer: Record<string, string[]> = {};
    const countsByPlayer: Record<string, number> = {};
    playerOrder.forEach((uid) => {
      lotsByPlayer[uid] = [];
      countsByPlayer[uid] = 0;
    });

    if (config.distributionMode === 'asymmetric_lots') {
      selected.forEach((iso2, idx) => {
        const owner = playerOrder[idx % playerOrder.length]!;
        lotsByPlayer[owner]!.push(iso2);
      });
    }

    return {
      phase: 'playing',
      startedAtMs: ctx.nowMs,
      finishedAtMs: null,
      deadlineAtMs: config.timeLimitSec > 0 ? ctx.nowMs + config.timeLimitSec * 1000 : null,
      config,
      playerOrder,
      colors,
      lives: config.lives,
      maxLives: config.lives,
      streak: 0,
      score: 0,
      targetIsoList: selected,
      sharedQueue: config.distributionMode === 'shared' ? [...selected] : [],
      lotsByPlayer,
      solved: {},
      countsByPlayer,
      lastFeedback: null,
      perfectClear: false,
      finishReason: null,
    };
  },

  validateMove(state, userId, move, ctx): ValidationResult {
    if (state.phase === 'finished') {
      return { ok: false, code: 'GAME_FINISHED', message: 'La expedición ya ha terminado.' };
    }
    if (!state.playerOrder.includes(userId)) {
      return { ok: false, code: 'NOT_PLAYER', message: 'No participas en esta partida.' };
    }
    if (state.deadlineAtMs !== null && ctx.nowMs >= state.deadlineAtMs) {
      return { ok: false, code: 'TIME_EXPIRED', message: 'Se agotó el tiempo del equipo.' };
    }
    if (move.type === 'select_country') {
      if (!COOP_GEO_COUNTRY_BY_ISO2[move.iso2]) {
        return { ok: false, code: 'UNKNOWN_COUNTRY', message: 'País no reconocido.' };
      }
      if (state.solved[move.iso2]) {
        return { ok: false, code: 'ALREADY_SOLVED', message: 'Ese país ya fue localizado.' };
      }
      if (state.config.distributionMode === 'asymmetric_lots') {
        const myLot = state.lotsByPlayer[userId] ?? [];
        if (myLot.length === 0) {
          return { ok: false, code: 'LOT_DONE', message: 'Ya completaste tu lote: anima al resto del equipo.' };
        }
      }
    }
    return { ok: true };
  },

  applyMove(state, userId, move, ctx): CoopGeoServerState {
    const clickedCountry = COOP_GEO_COUNTRY_BY_ISO2[move.iso2]!;
    const expectedIso =
      state.config.distributionMode === 'asymmetric_lots'
        ? state.lotsByPlayer[userId]?.[0]
        : state.sharedQueue[0];

    if (expectedIso && move.iso2 === expectedIso) {
      const nextStreak = state.streak + 1;
      const nextScore = state.score + 100 + Math.min(nextStreak - 1, 5) * 20;
      const solved: Record<string, CoopGeoSolvedItem> = {
        ...state.solved,
        [move.iso2]: {
          iso2: clickedCountry.iso2,
          name: clickedCountry.name,
          capital: clickedCountry.capital,
          flag: clickedCountry.flag,
          solvedBy: userId,
          color: state.colors[userId] ?? '#f59e0b',
          atMs: ctx.nowMs,
        },
      };
      const countsByPlayer = {
        ...state.countsByPlayer,
        [userId]: (state.countsByPlayer[userId] ?? 0) + 1,
      };
      const sharedQueue =
        state.config.distributionMode === 'shared'
          ? state.sharedQueue.slice(1)
          : state.sharedQueue;
      const lotsByPlayer =
        state.config.distributionMode === 'asymmetric_lots'
          ? {
              ...state.lotsByPlayer,
              [userId]: (state.lotsByPlayer[userId] ?? []).slice(1),
            }
          : state.lotsByPlayer;

      const allDone = Object.keys(solved).length >= state.targetIsoList.length;

      return {
        ...state,
        phase: allDone ? 'finished' : 'playing',
        finishedAtMs: allDone ? ctx.nowMs : null,
        streak: nextStreak,
        score: nextScore,
        solved,
        countsByPlayer,
        sharedQueue,
        lotsByPlayer,
        lastFeedback: {
          uid: userId,
          correct: true,
          clickedIso2: clickedCountry.iso2,
          clickedName: clickedCountry.name,
          atMs: ctx.nowMs,
        },
        perfectClear: allDone,
        finishReason: allDone ? '¡Mapa completado al 100 % en equipo!' : null,
      };
    }

    const nextLives = Math.max(0, state.lives - 1);
    const failed = nextLives <= 0;
    return {
      ...state,
      phase: failed ? 'finished' : 'playing',
      finishedAtMs: failed ? ctx.nowMs : null,
      lives: nextLives,
      streak: 0,
      lastFeedback: {
        uid: userId,
        correct: false,
        clickedIso2: clickedCountry.iso2,
        clickedName: clickedCountry.name,
        atMs: ctx.nowMs,
      },
      perfectClear: false,
      finishReason: failed ? 'Os quedasteis sin vidas compartidas.' : null,
    };
  },

  resolveTimeout(state, ctx): CoopGeoServerState | null {
    if (state.phase === 'finished' || state.deadlineAtMs === null) return null;
    if (ctx.nowMs < state.deadlineAtMs) return null;
    return {
      ...state,
      phase: 'finished',
      finishedAtMs: ctx.nowMs,
      perfectClear: false,
      finishReason: '¡Tiempo agotado! Buenas coordenadas para el próximo intento.',
    };
  },

  onPlayerLeave(state, userId, ctx): CoopGeoServerState {
    if (state.phase === 'finished') return state;
    const remaining = state.playerOrder.filter((id) => id !== userId);
    if (remaining.length === 0) {
      return { ...state, phase: 'finished', finishedAtMs: ctx.nowMs, finishReason: 'Sala vacía.' };
    }
    const lotsByPlayer = { ...state.lotsByPlayer };
    const orphaned = lotsByPlayer[userId] ?? [];
    delete lotsByPlayer[userId];
    if (state.config.distributionMode === 'asymmetric_lots' && orphaned.length > 0) {
      orphaned.forEach((iso2, idx) => {
        const target = remaining[idx % remaining.length]!;
        lotsByPlayer[target] = [...(lotsByPlayer[target] ?? []), iso2];
      });
    }
    return {
      ...state,
      playerOrder: remaining,
      lotsByPlayer,
    };
  },

  checkWinner(state): WinnerCheckResult | null {
    if (state.phase !== 'finished') return null;
    const pct = Math.round((Object.keys(state.solved).length / Math.max(1, state.targetIsoList.length)) * 100);
    return {
      finished: true,
      winnerIds: state.perfectClear ? state.playerOrder : [],
      placements: state.playerOrder.map((uid) => ({
        uid,
        rank: 1,
        score: state.countsByPlayer[uid] ?? 0,
        label: `${state.countsByPlayer[uid] ?? 0} aciertos`,
      })),
      summary: `${state.finishReason ?? 'Fin de la expedición.'} (${pct} % · ${state.score} pts)`,
    };
  },

  projectPublicState(state): CoopGeoPublicState {
    const pendingByPlayer: Record<string, number> = {};
    for (const uid of state.playerOrder) {
      pendingByPlayer[uid] = state.lotsByPlayer[uid]?.length ?? 0;
    }
    const sharedNext =
      state.config.distributionMode === 'shared' && state.sharedQueue[0]
        ? toTargetView(state.sharedQueue[0], state.config.mode)
        : null;

    return {
      phase: state.phase,
      region: state.config.region,
      mode: state.config.mode,
      distributionMode: state.config.distributionMode,
      totalCount: state.targetIsoList.length,
      solvedCount: Object.keys(state.solved).length,
      lives: state.lives,
      maxLives: state.maxLives,
      streak: state.streak,
      score: state.score,
      startedAtMs: state.startedAtMs,
      deadlineAtMs: state.deadlineAtMs,
      playerOrder: state.playerOrder,
      colors: state.colors,
      countsByPlayer: state.countsByPlayer,
      currentTarget: sharedNext,
      pendingByPlayer,
      solved: state.solved,
      lastFeedback: state.lastFeedback,
      perfectClear: state.perfectClear,
      finishReason: state.finishReason,
    };
  },

  projectPlayerSecret(state, userId): CoopGeoPlayerSecret | null {
    if (!state.playerOrder.includes(userId)) return null;
    if (state.config.distributionMode !== 'asymmetric_lots') {
      return { currentTarget: null, remainingQueue: [] };
    }
    const queue = (state.lotsByPlayer[userId] ?? [])
      .map((iso2) => toTargetView(iso2, state.config.mode))
      .filter((x): x is CoopGeoTargetView => x !== null);
    return {
      currentTarget: queue[0] ?? null,
      remainingQueue: queue.slice(1, 6),
    };
  },

  getTurnSummary(state): TurnSummary {
    return {
      activePlayerIds: state.phase === 'finished' ? [] : state.playerOrder,
      phase: state.phase,
      turnNumber: Object.keys(state.solved).length + 1,
      deadlineAtMs: state.deadlineAtMs,
    };
  },

  extractMatchResult(state, _players, ctx): MatchResult | null {
    if (state.phase !== 'finished') return null;
    const completedPct = (Object.keys(state.solved).length / Math.max(1, state.targetIsoList.length)) * 100;
    return {
      kind: 'cooperative',
      gameType: 'coop-geo',
      scoringCategory: 'cooperative',
      durationMs: Math.max(0, (state.finishedAtMs ?? ctx.nowMs) - state.startedAtMs),
      participantUids: state.playerOrder,
      completedPct,
      perfectClear: state.perfectClear,
      livesRemaining: state.lives,
      score: state.score,
    };
  },
};
