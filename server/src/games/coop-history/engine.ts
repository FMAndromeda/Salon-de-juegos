import {
  assignCoopColors,
  coopHistoryManifest,
  CoopHistoryConfigSchema,
  CoopHistoryMoveSchema,
  type CoopHistoryCardView,
  type CoopHistoryConfig,
  type CoopHistoryFeedback,
  type CoopHistoryMove,
  type CoopHistoryPlayerSecret,
  type CoopHistoryPublicState,
  type CoopHistoryTimelineEntry,
  type MatchResult,
  type RoomPlayer,
  type TurnSummary,
  type WinnerCheckResult,
} from '@salon/shared';
import type { EngineContext, GameEngine, ValidationResult } from '../engine.js';
import { formatYearLabel, getHistoryEvents, type HistoryEvent } from './decks.js';

export interface CoopHistoryServerState {
  phase: 'playing' | 'finished';
  startedAtMs: number;
  finishedAtMs: number | null;
  deadlineAtMs: number | null;
  config: CoopHistoryConfig;
  playerOrder: string[];
  colors: Record<string, string>;
  countsByPlayer: Record<string, number>;
  lives: number;
  maxLives: number;
  streak: number;
  score: number;
  eventsById: Record<string, HistoryEvent>;
  totalCount: number;
  solvedCount: number;
  // timeline
  timeline: CoopHistoryTimelineEntry[];
  sharedQueue: string[];
  lotsByPlayer: Record<string, string[]>;
  // match_dates
  batches: string[][];
  batchIndex: number;
  batchYearLabels: string[];
  solvedBatchPairs: Record<string, { yearLabel: string; solvedBy: string; color: string }>;
  lastFeedback: CoopHistoryFeedback | null;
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

function toCardView(ev: HistoryEvent): CoopHistoryCardView {
  return { id: ev.id, title: ev.title, hint: ev.hint };
}

function loadBatch(
  batches: string[][],
  batchIndex: number,
  eventsById: Record<string, HistoryEvent>,
  playerOrder: string[],
  distributionMode: CoopHistoryConfig['distributionMode'],
  rng: () => number
): {
  batchYearLabels: string[];
  lotsByPlayer: Record<string, string[]>;
  solvedBatchPairs: Record<string, { yearLabel: string; solvedBy: string; color: string }>;
} {
  const ids = batches[batchIndex] ?? [];
  const batchYearLabels = shuffle(
    ids.map((id) => formatYearLabel(eventsById[id]!.year)),
    rng
  );
  const lotsByPlayer: Record<string, string[]> = {};
  playerOrder.forEach((uid) => (lotsByPlayer[uid] = []));
  if (distributionMode === 'asymmetric_lots') {
    ids.forEach((id, idx) => {
      lotsByPlayer[playerOrder[idx % playerOrder.length]!]!.push(id);
    });
  }
  return { batchYearLabels, lotsByPlayer, solvedBatchPairs: {} };
}

export const coopHistoryEngine: GameEngine<
  CoopHistoryConfig,
  CoopHistoryServerState,
  CoopHistoryPublicState,
  CoopHistoryPlayerSecret,
  CoopHistoryMove
> = {
  manifest: coopHistoryManifest,

  parseConfig(rawConfig: unknown): CoopHistoryConfig {
    return CoopHistoryConfigSchema.parse(rawConfig ?? {});
  },

  parseMove(rawMove: unknown): CoopHistoryMove {
    return CoopHistoryMoveSchema.parse(rawMove);
  },

  initState(players: RoomPlayer[], config: CoopHistoryConfig, ctx: EngineContext): CoopHistoryServerState {
    const ordered = [...players].sort((a, b) => a.order - b.order);
    const playerOrder = ordered.map((p) => p.uid);
    const colors = assignCoopColors(playerOrder);
    const countsByPlayer: Record<string, number> = {};
    const lotsByPlayer: Record<string, string[]> = {};
    playerOrder.forEach((uid) => {
      countsByPlayer[uid] = 0;
      lotsByPlayer[uid] = [];
    });

    const pool = shuffle(getHistoryEvents(config.pack), ctx.rng);
    const eventsById: Record<string, HistoryEvent> = {};
    for (const ev of pool) eventsById[ev.id] = ev;

    if (config.mode === 'timeline') {
      const anchors = pool.slice(0, 2).sort((a, b) => a.year - b.year);
      const targetEvents = pool.slice(2, 2 + config.itemCount);
      const timeline: CoopHistoryTimelineEntry[] = anchors.map((ev) => ({
        id: ev.id,
        title: ev.title,
        year: ev.year,
        yearLabel: formatYearLabel(ev.year),
        placedBy: null,
        color: null,
      }));
      const targetIds = targetEvents.map((e) => e.id);
      if (config.distributionMode === 'asymmetric_lots') {
        targetIds.forEach((id, idx) => {
          lotsByPlayer[playerOrder[idx % playerOrder.length]!]!.push(id);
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
        countsByPlayer,
        lives: config.lives,
        maxLives: config.lives,
        streak: 0,
        score: 0,
        eventsById,
        totalCount: targetIds.length,
        solvedCount: 0,
        timeline,
        sharedQueue: config.distributionMode === 'shared' ? targetIds : [],
        lotsByPlayer,
        batches: [],
        batchIndex: 0,
        batchYearLabels: [],
        solvedBatchPairs: {},
        lastFeedback: null,
        perfectClear: false,
        finishReason: null,
      };
    }

    // match_dates: lotes de 5
    const selected = pool.slice(0, config.itemCount).map((e) => e.id);
    const batches: string[][] = [];
    for (let i = 0; i < selected.length; i += 5) {
      batches.push(selected.slice(i, i + 5));
    }
    const initBatch = loadBatch(batches, 0, eventsById, playerOrder, config.distributionMode, ctx.rng);

    return {
      phase: 'playing',
      startedAtMs: ctx.nowMs,
      finishedAtMs: null,
      deadlineAtMs: config.timeLimitSec > 0 ? ctx.nowMs + config.timeLimitSec * 1000 : null,
      config,
      playerOrder,
      colors,
      countsByPlayer,
      lives: config.lives,
      maxLives: config.lives,
      streak: 0,
      score: 0,
      eventsById,
      totalCount: selected.length,
      solvedCount: 0,
      timeline: [],
      sharedQueue: [],
      lotsByPlayer: initBatch.lotsByPlayer,
      batches,
      batchIndex: 0,
      batchYearLabels: initBatch.batchYearLabels,
      solvedBatchPairs: initBatch.solvedBatchPairs,
      lastFeedback: null,
      perfectClear: false,
      finishReason: null,
    };
  },

  validateMove(state, userId, move, ctx): ValidationResult {
    if (state.phase === 'finished') {
      return { ok: false, code: 'GAME_FINISHED', message: 'La partida ya ha terminado.' };
    }
    if (!state.playerOrder.includes(userId)) {
      return { ok: false, code: 'NOT_PLAYER', message: 'No participas en esta partida.' };
    }
    if (state.deadlineAtMs !== null && ctx.nowMs >= state.deadlineAtMs) {
      return { ok: false, code: 'TIME_EXPIRED', message: 'Se agotó el tiempo del equipo.' };
    }

    if (move.type === 'place_on_timeline') {
      if (state.config.mode !== 'timeline') {
        return { ok: false, code: 'WRONG_MODE', message: 'Acción no válida en este modo.' };
      }
      if (move.insertIndex < 0 || move.insertIndex > state.timeline.length) {
        return { ok: false, code: 'INVALID_SLOT', message: 'Posición no válida.' };
      }
      const allowedId =
        state.config.distributionMode === 'asymmetric_lots'
          ? state.lotsByPlayer[userId]?.[0]
          : state.sharedQueue[0];
      if (!allowedId || allowedId !== move.eventId) {
        return { ok: false, code: 'WRONG_EVENT', message: 'Esa no es la carta activa ahora mismo.' };
      }
      return { ok: true };
    }

    if (state.config.mode !== 'match_dates') {
      return { ok: false, code: 'WRONG_MODE', message: 'Acción no válida en este modo.' };
    }
    const batch = state.batches[state.batchIndex] ?? [];
    if (!batch.includes(move.eventId)) {
      return { ok: false, code: 'NOT_IN_BATCH', message: 'Ese hito no pertenece a este lote.' };
    }
    if (state.solvedBatchPairs[move.eventId]) {
      return { ok: false, code: 'ALREADY_SOLVED', message: 'Ese hito ya está emparejado.' };
    }
    if (state.config.distributionMode === 'asymmetric_lots') {
      if (!(state.lotsByPlayer[userId] ?? []).includes(move.eventId)) {
        return { ok: false, code: 'NOT_YOUR_CARD', message: 'Ese hito lo tiene otro compañero.' };
      }
    }
    return { ok: true };
  },

  applyMove(state, userId, move, ctx): CoopHistoryServerState {
    if (move.type === 'place_on_timeline') {
      const ev = state.eventsById[move.eventId]!;
      const prev = move.insertIndex > 0 ? state.timeline[move.insertIndex - 1] : undefined;
      const next = move.insertIndex < state.timeline.length ? state.timeline[move.insertIndex] : undefined;

      const fitsAfterPrev = !prev || ev.year >= prev.year;
      const fitsBeforeNext = !next || ev.year <= next.year;

      if (fitsAfterPrev && fitsBeforeNext) {
        const entry: CoopHistoryTimelineEntry = {
          id: ev.id,
          title: ev.title,
          year: ev.year,
          yearLabel: formatYearLabel(ev.year),
          placedBy: userId,
          color: state.colors[userId] ?? '#f59e0b',
        };
        const timeline = [
          ...state.timeline.slice(0, move.insertIndex),
          entry,
          ...state.timeline.slice(move.insertIndex),
        ];
        const nextSolved = state.solvedCount + 1;
        const nextStreak = state.streak + 1;
        const nextScore = state.score + 100 + Math.min(nextStreak - 1, 5) * 20;
        const sharedQueue =
          state.config.distributionMode === 'shared'
            ? state.sharedQueue.slice(1)
            : state.sharedQueue;
        const lotsByPlayer =
          state.config.distributionMode === 'asymmetric_lots'
            ? { ...state.lotsByPlayer, [userId]: (state.lotsByPlayer[userId] ?? []).slice(1) }
            : state.lotsByPlayer;
        const countsByPlayer = {
          ...state.countsByPlayer,
          [userId]: (state.countsByPlayer[userId] ?? 0) + 1,
        };
        const allDone = nextSolved >= state.totalCount;

        return {
          ...state,
          phase: allDone ? 'finished' : 'playing',
          finishedAtMs: allDone ? ctx.nowMs : null,
          timeline,
          solvedCount: nextSolved,
          streak: nextStreak,
          score: nextScore,
          sharedQueue,
          lotsByPlayer,
          countsByPlayer,
          lastFeedback: {
            uid: userId,
            correct: true,
            message: `¡Correcto! ${ev.title} (${formatYearLabel(ev.year)}).`,
            atMs: ctx.nowMs,
          },
          perfectClear: allDone,
          finishReason: allDone ? '¡Línea temporal completada al 100 %!' : null,
        };
      }

      const directionHint = !fitsAfterPrev ? 'Ocurrió antes.' : 'Ocurrió después.';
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
          message: `No encaja ahí (−1 vida). Pista: ${directionHint}`,
          atMs: ctx.nowMs,
        },
        perfectClear: false,
        finishReason: failed ? 'Os quedasteis sin vidas compartidas.' : null,
      };
    }

    // match_date
    const ev = state.eventsById[move.eventId]!;
    const correctLabel = formatYearLabel(ev.year);
    if (move.yearLabel === correctLabel) {
      const solvedBatchPairs = {
        ...state.solvedBatchPairs,
        [ev.id]: {
          yearLabel: correctLabel,
          solvedBy: userId,
          color: state.colors[userId] ?? '#f59e0b',
        },
      };
      const countsByPlayer = {
        ...state.countsByPlayer,
        [userId]: (state.countsByPlayer[userId] ?? 0) + 1,
      };
      const nextSolved = state.solvedCount + 1;
      const nextStreak = state.streak + 1;
      const nextScore = state.score + 100 + Math.min(nextStreak - 1, 5) * 20;
      const batch = state.batches[state.batchIndex] ?? [];
      const batchComplete = Object.keys(solvedBatchPairs).length >= batch.length;

      if (batchComplete && state.batchIndex + 1 >= state.batches.length) {
        return {
          ...state,
          phase: 'finished',
          finishedAtMs: ctx.nowMs,
          solvedBatchPairs,
          countsByPlayer,
          solvedCount: nextSolved,
          streak: nextStreak,
          score: nextScore,
          lastFeedback: {
            uid: userId,
            correct: true,
            message: `¡Exacto! ${ev.title} (${correctLabel}).`,
            atMs: ctx.nowMs,
          },
          perfectClear: true,
          finishReason: '¡Todos los hitos emparejados al 100 %!',
        };
      }

      if (batchComplete) {
        const nextBatchIdx = state.batchIndex + 1;
        const nextBatch = loadBatch(
          state.batches,
          nextBatchIdx,
          state.eventsById,
          state.playerOrder,
          state.config.distributionMode,
          ctx.rng
        );
        return {
          ...state,
          batchIndex: nextBatchIdx,
          batchYearLabels: nextBatch.batchYearLabels,
          lotsByPlayer: nextBatch.lotsByPlayer,
          solvedBatchPairs: nextBatch.solvedBatchPairs,
          countsByPlayer,
          solvedCount: nextSolved,
          streak: nextStreak,
          score: nextScore,
          lastFeedback: {
            uid: userId,
            correct: true,
            message: `¡Lote completado! Siguiente bloque listo.`,
            atMs: ctx.nowMs,
          },
        };
      }

      return {
        ...state,
        solvedBatchPairs,
        countsByPlayer,
        solvedCount: nextSolved,
        streak: nextStreak,
        score: nextScore,
        lastFeedback: {
          uid: userId,
          correct: true,
          message: `¡Acertado! ${ev.title} → ${correctLabel}.`,
          atMs: ctx.nowMs,
        },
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
        message: `Ese año no corresponde a ese hito (−1 vida).`,
        atMs: ctx.nowMs,
      },
      perfectClear: false,
      finishReason: failed ? 'Os quedasteis sin vidas compartidas.' : null,
    };
  },

  resolveTimeout(state, ctx): CoopHistoryServerState | null {
    if (state.phase === 'finished' || state.deadlineAtMs === null) return null;
    if (ctx.nowMs < state.deadlineAtMs) return null;
    return {
      ...state,
      phase: 'finished',
      finishedAtMs: ctx.nowMs,
      perfectClear: false,
      finishReason: '¡Tiempo agotado!',
    };
  },

  onPlayerLeave(state, userId, ctx): CoopHistoryServerState {
    if (state.phase === 'finished') return state;
    const remaining = state.playerOrder.filter((id) => id !== userId);
    if (remaining.length === 0) {
      return { ...state, phase: 'finished', finishedAtMs: ctx.nowMs, finishReason: 'Sala vacía.' };
    }
    const lotsByPlayer = { ...state.lotsByPlayer };
    const orphaned = lotsByPlayer[userId] ?? [];
    delete lotsByPlayer[userId];
    if (state.config.distributionMode === 'asymmetric_lots' && orphaned.length > 0) {
      orphaned.forEach((id, idx) => {
        const target = remaining[idx % remaining.length]!;
        lotsByPlayer[target] = [...(lotsByPlayer[target] ?? []), id];
      });
    }
    return { ...state, playerOrder: remaining, lotsByPlayer };
  },

  checkWinner(state): WinnerCheckResult | null {
    if (state.phase !== 'finished') return null;
    const pct = Math.round((state.solvedCount / Math.max(1, state.totalCount)) * 100);
    return {
      finished: true,
      winnerIds: state.perfectClear ? state.playerOrder : [],
      placements: state.playerOrder.map((uid) => ({
        uid,
        rank: 1,
        score: state.countsByPlayer[uid] ?? 0,
        label: `${state.countsByPlayer[uid] ?? 0} aciertos`,
      })),
      summary: `${state.finishReason ?? 'Partida terminada.'} (${pct} % · ${state.score} pts)`,
    };
  },

  projectPublicState(state): CoopHistoryPublicState {
    const pendingByPlayer: Record<string, number> = {};
    for (const uid of state.playerOrder) {
      pendingByPlayer[uid] = (state.lotsByPlayer[uid] ?? []).filter(
        (id) => !state.solvedBatchPairs[id]
      ).length;
    }

    const activeTimelineCard =
      state.config.mode === 'timeline' &&
      state.config.distributionMode === 'shared' &&
      state.sharedQueue[0]
        ? toCardView(state.eventsById[state.sharedQueue[0]]!)
        : null;

    const batchCards =
      state.config.mode === 'match_dates'
        ? (state.batches[state.batchIndex] ?? [])
            .filter((id) => state.config.distributionMode === 'shared' || Boolean(state.solvedBatchPairs[id]))
            .map((id) => toCardView(state.eventsById[id]!))
        : [];

    return {
      phase: state.phase,
      mode: state.config.mode,
      pack: state.config.pack,
      distributionMode: state.config.distributionMode,
      totalCount: state.totalCount,
      solvedCount: state.solvedCount,
      lives: state.lives,
      maxLives: state.maxLives,
      streak: state.streak,
      score: state.score,
      startedAtMs: state.startedAtMs,
      deadlineAtMs: state.deadlineAtMs,
      playerOrder: state.playerOrder,
      colors: state.colors,
      countsByPlayer: state.countsByPlayer,
      timeline: state.timeline,
      activeTimelineCard,
      batchNumber: state.batchIndex + 1,
      totalBatches: state.batches.length,
      batchCards,
      batchYearLabels: state.batchYearLabels,
      solvedBatchPairs: state.solvedBatchPairs,
      pendingByPlayer,
      lastFeedback: state.lastFeedback,
      perfectClear: state.perfectClear,
      finishReason: state.finishReason,
    };
  },

  projectPlayerSecret(state, userId): CoopHistoryPlayerSecret | null {
    if (!state.playerOrder.includes(userId)) return null;
    if (state.config.distributionMode !== 'asymmetric_lots') {
      return { hand: [] };
    }
    const ids = (state.lotsByPlayer[userId] ?? []).filter((id) => !state.solvedBatchPairs[id]);
    return {
      hand: ids.slice(0, 6).map((id) => toCardView(state.eventsById[id]!)),
    };
  },

  getTurnSummary(state): TurnSummary {
    return {
      activePlayerIds: state.phase === 'finished' ? [] : state.playerOrder,
      phase: state.phase,
      turnNumber: state.solvedCount + 1,
      deadlineAtMs: state.deadlineAtMs,
    };
  },

  extractMatchResult(state, _players, ctx): MatchResult | null {
    if (state.phase !== 'finished') return null;
    return {
      kind: 'cooperative',
      gameType: 'coop-history',
      scoringCategory: 'cooperative',
      durationMs: Math.max(0, (state.finishedAtMs ?? ctx.nowMs) - state.startedAtMs),
      participantUids: state.playerOrder,
      completedPct: (state.solvedCount / Math.max(1, state.totalCount)) * 100,
      perfectClear: state.perfectClear,
      livesRemaining: state.lives,
      score: state.score,
    };
  },
};
