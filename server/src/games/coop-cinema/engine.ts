import {
  assignCoopColors,
  coopCinemaManifest,
  CoopCinemaConfigSchema,
  CoopCinemaMoveSchema,
  type CoopCinemaAnswerOption,
  type CoopCinemaConfig,
  type CoopCinemaFeedback,
  type CoopCinemaMove,
  type CoopCinemaMovieCard,
  type CoopCinemaPlayerSecret,
  type CoopCinemaPublicState,
  type MatchResult,
  type RoomPlayer,
  type TurnSummary,
  type WinnerCheckResult,
} from '@salon/shared';
import type { EngineContext, GameEngine, ValidationResult } from '../engine.js';
import { getCinemaEntries, type CinemaEntry } from './decks.js';

interface CinemaBatchItem {
  movie: CinemaEntry;
  kind: 'director' | 'soundtrack';
  answerId: string;
  answerLabel: string;
}

interface CinemaBatch {
  items: CinemaBatchItem[];
  answers: CoopCinemaAnswerOption[];
}

export interface CoopCinemaServerState {
  phase: 'playing' | 'finished';
  startedAtMs: number;
  finishedAtMs: number | null;
  deadlineAtMs: number | null;
  config: CoopCinemaConfig;
  playerOrder: string[];
  colors: Record<string, string>;
  countsByPlayer: Record<string, number>;
  lives: number;
  maxLives: number;
  streak: number;
  score: number;
  totalCount: number;
  solvedCount: number;
  batches: CinemaBatch[];
  batchIndex: number;
  lotsByPlayer: Record<string, string[]>;
  solvedPairs: Record<string, { answerId: string; answerLabel: string; solvedBy: string; color: string }>;
  lastFeedback: CoopCinemaFeedback | null;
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

function buildUnambiguousBatches(
  entries: CinemaEntry[],
  itemCount: number,
  challengeType: CoopCinemaConfig['challengeType'],
  rng: () => number
): CinemaBatch[] {
  const pool = shuffle(entries, rng);
  const batches: CinemaBatch[] = [];
  const usedMovieIds = new Set<string>();
  const batchCount = Math.ceil(itemCount / 5);

  for (let b = 0; b < batchCount; b++) {
    const targetLen = Math.min(5, itemCount - batches.reduce((s, x) => s + x.items.length, 0));
    const items: CinemaBatchItem[] = [];
    const seenLabels = new Set<string>();

    for (const entry of pool) {
      if (items.length >= targetLen) break;
      if (usedMovieIds.has(entry.id)) continue;

      const preferredKind: 'director' | 'soundtrack' =
        challengeType === 'director'
          ? 'director'
          : challengeType === 'soundtrack'
          ? 'soundtrack'
          : items.length % 2 === 0
          ? 'director'
          : 'soundtrack';

      const altKind: 'director' | 'soundtrack' =
        preferredKind === 'director' ? 'soundtrack' : 'director';

      const tryKinds: Array<'director' | 'soundtrack'> =
        challengeType === 'mixed' ? [preferredKind, altKind] : [preferredKind];

      for (const k of tryKinds) {
        const label = k === 'director' ? entry.director : entry.composer;
        const norm = label.toLowerCase();
        if (!seenLabels.has(norm)) {
          seenLabels.add(norm);
          usedMovieIds.add(entry.id);
          items.push({
            movie: entry,
            kind: k,
            answerId: '',
            answerLabel: label,
          });
          break;
        }
      }
    }

    const shuffledIndices = shuffle(
      items.map((_, idx) => idx),
      rng
    );
    const answers = shuffledIndices.map((itemIdx, pos) => {
      const id = `ans-${b}-${pos}`;
      items[itemIdx]!.answerId = id;
      return { id, label: items[itemIdx]!.answerLabel };
    });
    batches.push({ items, answers });
  }

  return batches;
}

function assignBatchLots(
  batch: CinemaBatch | undefined,
  playerOrder: string[],
  distributionMode: CoopCinemaConfig['distributionMode']
): Record<string, string[]> {
  const lots: Record<string, string[]> = {};
  playerOrder.forEach((uid) => (lots[uid] = []));
  if (!batch || distributionMode !== 'asymmetric_lots') return lots;
  batch.items.forEach((it, idx) => {
    lots[playerOrder[idx % playerOrder.length]!]!.push(it.movie.id);
  });
  return lots;
}

function toMovieCard(it: CinemaBatchItem): CoopCinemaMovieCard {
  return {
    id: it.movie.id,
    title: it.movie.title,
    year: it.movie.year,
    kindLabel: it.kind === 'director' ? 'Dirección' : 'Banda sonora',
    hint: it.movie.hint,
  };
}

export const coopCinemaEngine: GameEngine<
  CoopCinemaConfig,
  CoopCinemaServerState,
  CoopCinemaPublicState,
  CoopCinemaPlayerSecret,
  CoopCinemaMove
> = {
  manifest: coopCinemaManifest,

  parseConfig(rawConfig: unknown): CoopCinemaConfig {
    return CoopCinemaConfigSchema.parse(rawConfig ?? {});
  },

  parseMove(rawMove: unknown): CoopCinemaMove {
    return CoopCinemaMoveSchema.parse(rawMove);
  },

  initState(players: RoomPlayer[], config: CoopCinemaConfig, ctx: EngineContext): CoopCinemaServerState {
    const ordered = [...players].sort((a, b) => a.order - b.order);
    const playerOrder = ordered.map((p) => p.uid);
    const colors = assignCoopColors(playerOrder);
    const countsByPlayer: Record<string, number> = {};
    playerOrder.forEach((uid) => (countsByPlayer[uid] = 0));

    const source = getCinemaEntries(config.pack);
    const batches = buildUnambiguousBatches(
      source,
      Math.min(config.itemCount, source.length),
      config.challengeType,
      ctx.rng
    );
    const totalCount = batches.reduce((s, b) => s + b.items.length, 0);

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
      totalCount,
      solvedCount: 0,
      batches,
      batchIndex: 0,
      lotsByPlayer: assignBatchLots(batches[0], playerOrder, config.distributionMode),
      solvedPairs: {},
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
    const batch = state.batches[state.batchIndex];
    if (!batch) {
      return { ok: false, code: 'NO_BATCH', message: 'No hay lote activo.' };
    }
    const item = batch.items.find((it) => it.movie.id === move.movieId);
    if (!item) {
      return { ok: false, code: 'UNKNOWN_MOVIE', message: 'Esa película no está en este lote.' };
    }
    if (state.solvedPairs[move.movieId]) {
      return { ok: false, code: 'ALREADY_SOLVED', message: 'Esa película ya está emparejada.' };
    }
    if (state.config.distributionMode === 'asymmetric_lots') {
      if (!(state.lotsByPlayer[userId] ?? []).includes(move.movieId)) {
        return { ok: false, code: 'NOT_YOUR_CARD', message: 'Esa película la tiene otro compañero.' };
      }
    }
    if (!batch.answers.some((a) => a.id === move.answerId)) {
      return { ok: false, code: 'UNKNOWN_ANSWER', message: 'Opción no válida.' };
    }
    return { ok: true };
  },

  applyMove(state, userId, move, ctx): CoopCinemaServerState {
    const batch = state.batches[state.batchIndex]!;
    const item = batch.items.find((it) => it.movie.id === move.movieId)!;

    if (item.answerId === move.answerId) {
      const solvedPairs = {
        ...state.solvedPairs,
        [item.movie.id]: {
          answerId: item.answerId,
          answerLabel: item.answerLabel,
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
      const batchDone = Object.keys(solvedPairs).length >= batch.items.length;

      if (batchDone && state.batchIndex + 1 >= state.batches.length) {
        return {
          ...state,
          phase: 'finished',
          finishedAtMs: ctx.nowMs,
          solvedPairs,
          countsByPlayer,
          solvedCount: nextSolved,
          streak: nextStreak,
          score: nextScore,
          lastFeedback: {
            uid: userId,
            correct: true,
            message: `¡Cartelera completa! ${item.movie.title} → ${item.answerLabel}.`,
            atMs: ctx.nowMs,
          },
          perfectClear: true,
          finishReason: '¡Todas las películas emparejadas al 100 %!',
        };
      }

      if (batchDone) {
        const nextIdx = state.batchIndex + 1;
        return {
          ...state,
          batchIndex: nextIdx,
          lotsByPlayer: assignBatchLots(
            state.batches[nextIdx],
            state.playerOrder,
            state.config.distributionMode
          ),
          solvedPairs: {},
          countsByPlayer,
          solvedCount: nextSolved,
          streak: nextStreak,
          score: nextScore,
          lastFeedback: {
            uid: userId,
            correct: true,
            message: '¡Lote completado! Siguiente cartelera lista.',
            atMs: ctx.nowMs,
          },
        };
      }

      return {
        ...state,
        solvedPairs,
        countsByPlayer,
        solvedCount: nextSolved,
        streak: nextStreak,
        score: nextScore,
        lastFeedback: {
          uid: userId,
          correct: true,
          message: `¡Acertado! ${item.movie.title} → ${item.answerLabel}.`,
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
        message: 'No coincide esa pareja (−1 vida).',
        atMs: ctx.nowMs,
      },
      perfectClear: false,
      finishReason: failed ? 'Os quedasteis sin vidas compartidas.' : null,
    };
  },

  resolveTimeout(state, ctx): CoopCinemaServerState | null {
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

  onPlayerLeave(state, userId, ctx): CoopCinemaServerState {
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
      summary: `${state.finishReason ?? 'Fin de la sesión.'} (${pct} % · ${state.score} pts)`,
    };
  },

  projectPublicState(state): CoopCinemaPublicState {
    const batch = state.batches[state.batchIndex];
    const pendingByPlayer: Record<string, number> = {};
    for (const uid of state.playerOrder) {
      pendingByPlayer[uid] = (state.lotsByPlayer[uid] ?? []).filter(
        (id) => !state.solvedPairs[id]
      ).length;
    }

    const batchMovies = batch
      ? batch.items
          .filter((it) => state.config.distributionMode === 'shared' || Boolean(state.solvedPairs[it.movie.id]))
          .map(toMovieCard)
      : [];

    return {
      phase: state.phase,
      pack: state.config.pack,
      challengeType: state.config.challengeType,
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
      batchNumber: state.batchIndex + 1,
      totalBatches: state.batches.length,
      batchMovies,
      batchAnswers: batch?.answers ?? [],
      solvedPairs: state.solvedPairs,
      pendingByPlayer,
      lastFeedback: state.lastFeedback,
      perfectClear: state.perfectClear,
      finishReason: state.finishReason,
    };
  },

  projectPlayerSecret(state, userId): CoopCinemaPlayerSecret | null {
    if (!state.playerOrder.includes(userId)) return null;
    if (state.config.distributionMode !== 'asymmetric_lots') return { hand: [] };
    const batch = state.batches[state.batchIndex];
    if (!batch) return { hand: [] };
    const ids = new Set(state.lotsByPlayer[userId] ?? []);
    return {
      hand: batch.items
        .filter((it) => ids.has(it.movie.id) && !state.solvedPairs[it.movie.id])
        .map(toMovieCard),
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
      gameType: 'coop-cinema',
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
