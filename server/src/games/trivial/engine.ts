import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  trivialManifest,
  TrivialConfigSchema,
  TrivialMoveSchema,
  type MatchResult,
  type RoomPlayer,
  type TrivialBuiltinCategory,
  type TrivialConfig,
  type TrivialMove,
  type TrivialPlayerRoundResult,
  type TrivialPlayerSecret,
  type TrivialPublicState,
  type TurnSummary,
  type WinnerCheckResult,
} from '@salon/shared';
import type { EngineContext, GameEngine, ValidationResult } from '../engine.js';

interface StoredQuestion {
  prompt: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  category: string | null;
  explanation: string | null;
}

type DeckMap = Record<
  Exclude<TrivialBuiltinCategory, 'mixed'>,
  { label: string; questions: Array<Omit<StoredQuestion, 'category' | 'explanation'> & { explanation?: string }> }
>;

const decksPath = path.join(path.dirname(fileURLToPath(import.meta.url)), 'decks.json');
const DECKS = JSON.parse(fs.readFileSync(decksPath, 'utf8')) as DeckMap;
const DECK_KEYS = Object.keys(DECKS) as Array<Exclude<TrivialBuiltinCategory, 'mixed'>>;

export interface TrivialServerState {
  phase: 'question' | 'reveal' | 'finished';
  startedAtMs: number;
  finishedAtMs: number | null;
  config: TrivialConfig;
  packTitle: string;
  hostId: string | null;
  playerOrder: string[];
  questions: StoredQuestion[];
  currentIndex: number;
  questionStartedAtMs: number;
  deadlineAtMs: number;
  /** Respuestas del turno actual (ocultas hasta reveal) */
  answers: Record<string, { optionIndex: number; responseMs: number }>;
  scores: Record<string, number>;
  streaks: Record<string, number>;
  correctCounts: Record<string, number>;
  totalResponseMs: Record<string, number>;
  lastReveal: {
    correctIndex: number;
    explanation: string | null;
    playerResults: Record<string, TrivialPlayerRoundResult>;
  } | null;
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

function scoreRound(state: TrivialServerState): TrivialServerState {
  const q = state.questions[state.currentIndex]!;
  const maxTimeMs = state.config.secondsPerQuestion * 1000;
  const scores = { ...state.scores };
  const streaks = { ...state.streaks };
  const correctCounts = { ...state.correctCounts };
  const totalResponseMs = { ...state.totalResponseMs };
  const playerResults: Record<string, TrivialPlayerRoundResult> = {};

  for (const uid of state.playerOrder) {
    const submitted = state.answers[uid] ?? null;
    const correct = submitted !== null && submitted.optionIndex === q.correctIndex;
    let pointsEarned = 0;

    if (correct && submitted) {
      const ratio = Math.max(0, 1 - submitted.responseMs / maxTimeMs);
      const speedBonus = Math.round(ratio * 400);
      const nextStreak = (streaks[uid] ?? 0) + 1;
      const streakBonus = Math.min(3, nextStreak - 1) * 50;
      pointsEarned = 600 + speedBonus + streakBonus;
      scores[uid] = (scores[uid] ?? 0) + pointsEarned;
      streaks[uid] = nextStreak;
      correctCounts[uid] = (correctCounts[uid] ?? 0) + 1;
      totalResponseMs[uid] = (totalResponseMs[uid] ?? 0) + submitted.responseMs;
    } else {
      streaks[uid] = 0;
    }

    playerResults[uid] = {
      optionIndex: submitted?.optionIndex ?? null,
      correct,
      pointsEarned,
      responseMs: submitted?.responseMs ?? null,
    };
  }

  return {
    ...state,
    phase: 'reveal',
    scores,
    streaks,
    correctCounts,
    totalResponseMs,
    lastReveal: {
      correctIndex: q.correctIndex,
      explanation: q.explanation,
      playerResults,
    },
  };
}

function buildRanked(state: TrivialServerState) {
  return [...state.playerOrder]
    .map((uid) => ({
      uid,
      score: state.scores[uid] ?? 0,
      correct: state.correctCounts[uid] ?? 0,
      avgTimeMs:
        (state.correctCounts[uid] ?? 0) > 0
          ? Math.round((state.totalResponseMs[uid] ?? 0) / state.correctCounts[uid]!)
          : undefined,
    }))
    .sort((a, b) => b.score - a.score || b.correct - a.correct);
}

export const trivialEngine: GameEngine<
  TrivialConfig,
  TrivialServerState,
  TrivialPublicState,
  TrivialPlayerSecret,
  TrivialMove
> = {
  manifest: trivialManifest,

  parseConfig(rawConfig: unknown): TrivialConfig {
    return TrivialConfigSchema.parse(rawConfig ?? {});
  },

  parseMove(rawMove: unknown): TrivialMove {
    return TrivialMoveSchema.parse(rawMove);
  },

  async initState(players: RoomPlayer[], config: TrivialConfig, ctx: EngineContext): Promise<TrivialServerState> {
    const ordered = [...players].sort((a, b) => a.order - b.order);
    const playerOrder = ordered.map((p) => p.uid);

    let packTitle = 'Trivial';
    let pool: StoredQuestion[] = [];

    if (config.packSource === 'custom' && config.customPackId && ctx.loadPack) {
      const customPack = await ctx.loadPack(config.customPackId);
      if (customPack && customPack.gameType === 'trivial' && customPack.items.length >= 3) {
        packTitle = customPack.title;
        pool = customPack.items
          .map((item) => {
            const opts = (item.metadata?.options as string[] | undefined) ?? [];
            const correctIndex = Number(item.metadata?.correctIndex ?? 0);
            if (opts.length !== 4 || correctIndex < 0 || correctIndex > 3) return null;
            return {
              prompt: item.prompt,
              options: [opts[0]!, opts[1]!, opts[2]!, opts[3]!] as [string, string, string, string],
              correctIndex: correctIndex as 0 | 1 | 2 | 3,
              category: item.category ?? null,
              explanation: (item.metadata?.explanation as string | undefined) ?? null,
            };
          })
          .filter((q): q is StoredQuestion => q !== null);
      }
    }

    if (pool.length === 0) {
      if (config.builtinCategory === 'mixed') {
        packTitle = 'Mixto del Salón';
        for (const key of DECK_KEYS) {
          const deck = DECKS[key];
          for (const q of deck.questions) {
            pool.push({
              prompt: q.prompt,
              options: q.options,
              correctIndex: q.correctIndex,
              category: deck.label,
              explanation: q.explanation ?? null,
            });
          }
        }
      } else {
        const deck = DECKS[config.builtinCategory];
        packTitle = deck.label;
        pool = deck.questions.map((q) => ({
          prompt: q.prompt,
          options: q.options,
          correctIndex: q.correctIndex,
          category: deck.label,
          explanation: q.explanation ?? null,
        }));
      }
    }

    const picked = shuffle(pool, ctx.rng).slice(0, Math.min(config.questionCount, pool.length));
    const scores: Record<string, number> = {};
    const streaks: Record<string, number> = {};
    const correctCounts: Record<string, number> = {};
    for (const uid of playerOrder) {
      scores[uid] = 0;
      streaks[uid] = 0;
      correctCounts[uid] = 0;
    }

    return {
      phase: 'question',
      startedAtMs: ctx.nowMs,
      finishedAtMs: null,
      config,
      packTitle,
      hostId: ordered[0]?.uid ?? null,
      playerOrder,
      questions: picked,
      currentIndex: 0,
      questionStartedAtMs: ctx.nowMs,
      deadlineAtMs: ctx.nowMs + config.secondsPerQuestion * 1000,
      answers: {},
      scores,
      streaks,
      correctCounts,
      totalResponseMs: {},
      lastReveal: null,
    };
  },

  validateMove(state, userId, move): ValidationResult {
    if (state.phase === 'finished') {
      return { ok: false, code: 'GAME_FINISHED', message: 'La partida ya terminó.' };
    }
    if (!state.playerOrder.includes(userId)) {
      return { ok: false, code: 'NOT_PLAYER', message: 'No participas en esta partida.' };
    }
    if (move.type === 'submit_answer') {
      if (state.phase !== 'question') {
        return { ok: false, code: 'INVALID_PHASE', message: 'Esta pregunta ya se ha cerrado.' };
      }
      if (userId in state.answers) {
        return { ok: false, code: 'ALREADY_ANSWERED', message: 'Ya enviaste tu respuesta.' };
      }
      return { ok: true };
    }
    // next_question
    if (state.phase !== 'reveal') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Aún no ha terminado la pregunta actual.' };
    }
    return { ok: true };
  },

  applyMove(state, userId, move, ctx): TrivialServerState {
    if (move.type === 'submit_answer') {
      const responseMs = Math.max(0, Math.min(ctx.nowMs - state.questionStartedAtMs, state.config.secondsPerQuestion * 1000));
      const updated: TrivialServerState = {
        ...state,
        answers: {
          ...state.answers,
          [userId]: { optionIndex: move.optionIndex, responseMs },
        },
      };
      const allAnswered = updated.playerOrder.every((uid) => uid in updated.answers);
      return allAnswered ? scoreRound(updated) : updated;
    }

    // next_question
    const nextIdx = state.currentIndex + 1;
    if (nextIdx >= state.questions.length) {
      return { ...state, phase: 'finished', finishedAtMs: ctx.nowMs };
    }
    return {
      ...state,
      phase: 'question',
      currentIndex: nextIdx,
      questionStartedAtMs: ctx.nowMs,
      deadlineAtMs: ctx.nowMs + state.config.secondsPerQuestion * 1000,
      answers: {},
      lastReveal: null,
    };
  },

  resolveTimeout(state, ctx): TrivialServerState | null {
    if (state.phase !== 'question') return null;
    if (ctx.nowMs < state.deadlineAtMs) return null;
    return scoreRound(state);
  },

  checkWinner(state): WinnerCheckResult | null {
    if (state.phase !== 'finished') return null;
    const ranked = buildRanked(state);
    const topScore = ranked[0]?.score ?? 0;
    const winnerIds = ranked.filter((r) => r.score === topScore).map((r) => r.uid);

    return {
      finished: true,
      winnerIds,
      placements: ranked.map((r, idx) => ({
        uid: r.uid,
        rank: idx + 1,
        score: r.score,
        timeMs: r.avgTimeMs,
        label: `${r.score} pts · ${r.correct}/${state.questions.length}`,
      })),
      summary: `¡Trivial finalizado! Mejor puntuación: ${topScore} pts.`,
    };
  },

  projectPublicState(state): TrivialPublicState {
    const q = state.questions[state.currentIndex];
    return {
      phase: state.phase,
      packTitle: state.packTitle,
      currentIndex: state.currentIndex,
      totalQuestions: state.questions.length,
      question:
        state.phase !== 'finished' && q
          ? { prompt: q.prompt, options: q.options, category: q.category }
          : null,
      questionStartedAtMs: state.questionStartedAtMs,
      deadlineAtMs: state.phase === 'question' ? state.deadlineAtMs : null,
      answeredIds: Object.keys(state.answers),
      scores: state.scores,
      streaks: state.streaks,
      correctCounts: state.correctCounts,
      reveal: state.phase === 'reveal' ? state.lastReveal : null,
    };
  },

  projectPlayerSecret(state, userId): TrivialPlayerSecret | null {
    if (!state.playerOrder.includes(userId)) return null;
    return {
      selectedOptionIndex: state.answers[userId]?.optionIndex ?? null,
    };
  },

  getTurnSummary(state): TurnSummary {
    if (state.phase === 'finished') {
      return { activePlayerIds: [], phase: 'finished', turnNumber: state.questions.length, deadlineAtMs: null };
    }
    if (state.phase === 'reveal') {
      return { activePlayerIds: state.playerOrder, phase: 'reveal', turnNumber: state.currentIndex + 1, deadlineAtMs: null };
    }
    return {
      activePlayerIds: state.playerOrder.filter((uid) => !(uid in state.answers)),
      phase: 'question',
      turnNumber: state.currentIndex + 1,
      deadlineAtMs: state.deadlineAtMs,
    };
  },

  extractMatchResult(state, players, ctx): MatchResult | null {
    if (state.phase !== 'finished') return null;
    const ranked = buildRanked(state);
    const topScore = ranked[0]?.score ?? 0;
    const rankMap = new Map(ranked.map((r, i) => [r.uid, { ...r, rank: i + 1 }]));
    return {
      kind: 'competitive',
      gameType: 'trivial',
      scoringCategory: 'puzzle_quiz',
      durationMs: Math.max(0, (state.finishedAtMs ?? ctx.nowMs) - state.startedAtMs),
      placements: players.map((p) => {
        const entry = rankMap.get(p.uid);
        return {
          uid: p.uid,
          isGuest: p.isGuest,
          rank: entry?.rank ?? players.length,
          won: Boolean(entry && entry.score === topScore && topScore > 0),
          score: entry?.score ?? 0,
          timeMs: entry?.avgTimeMs,
          accuracy: state.questions.length > 0 ? (entry?.correct ?? 0) / state.questions.length : 0,
        };
      }),
    };
  },

  onPlayerLeave(state, userId, ctx): TrivialServerState {
    if (state.phase === 'finished') return state;
    const playerOrder = state.playerOrder.filter((uid) => uid !== userId);
    if (playerOrder.length === 0) {
      return { ...state, playerOrder, phase: 'finished', finishedAtMs: ctx.nowMs };
    }
    const updated: TrivialServerState = { ...state, playerOrder };
    if (updated.phase === 'question' && playerOrder.every((uid) => uid in updated.answers)) {
      return scoreRound(updated);
    }
    return updated;
  },
};
