import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  fuzzyMatchSpanish,
  pasapalabraManifest,
  PasapalabraConfigSchema,
  PasapalabraMoveSchema,
  type MatchResult,
  type PasapalabraConfig,
  type PasapalabraContestantState,
  type PasapalabraMove,
  type PasapalabraPlayerSecret,
  type PasapalabraPublicState,
  type RoomPlayer,
  type RoscoLetterStatus,
  type TurnSummary,
  type WinnerCheckResult,
} from '@salon/shared';
import type { EngineContext, GameEngine, ValidationResult } from '../engine.js';

interface RoscoEntry {
  letter: string;
  mode: 'starts_with' | 'contains';
  clue: string;
  answer: string;
  aliases: string[];
}

type BuiltinRoscoMap = Record<
  'clasico-1' | 'clasico-2' | 'cultura-3',
  {
    label: string;
    entries: Array<{
      letter: string;
      mode: 'starts_with' | 'contains';
      clue: string;
      answer: string;
      aliases?: string[];
    }>;
  }
>;

const roscosPath = path.join(path.dirname(fileURLToPath(import.meta.url)), 'roscos.json');
const BUILTIN_ROSCOS = JSON.parse(fs.readFileSync(roscosPath, 'utf8')) as BuiltinRoscoMap;
const BUILTIN_KEYS = Object.keys(BUILTIN_ROSCOS) as Array<keyof BuiltinRoscoMap>;

export interface PasapalabraServerState {
  phase: 'playing' | 'finished';
  startedAtMs: number;
  finishedAtMs: number | null;
  config: PasapalabraConfig;
  packTitle: string;
  controlMode: 'auto' | 'presenter';
  presenterUid: string | null;
  contestantIds: string[];
  activeContestantUid: string | null;
  entries: RoscoEntry[];
  activeLetterIndex: number;
  sharedStatuses: Array<{ status: RoscoLetterStatus; answeredByUid: string | null }>;
  contestants: Record<string, PasapalabraContestantState>;
  lastAction: PasapalabraPublicState['lastAction'];
  lastFeedbackByUser: Record<string, NonNullable<PasapalabraPlayerSecret['lastFeedback']>>;
}

function findNextOpenIndex(statuses: RoscoLetterStatus[], fromIndex: number): number | null {
  const len = statuses.length;
  for (let offset = 1; offset <= len; offset++) {
    const idx = (fromIndex + offset) % len;
    const st = statuses[idx];
    if (st === 'pending' || st === 'passed') return idx;
  }
  return null;
}

function nextSharedContestant(
  state: PasapalabraServerState,
  currentUid: string
): string | null {
  const ids = state.contestantIds;
  const startIdx = Math.max(0, ids.indexOf(currentUid));
  for (let step = 1; step <= ids.length; step++) {
    const uid = ids[(startIdx + step) % ids.length]!;
    const c = state.contestants[uid];
    if (c && !c.finished && c.remainingMs > 0) return uid;
  }
  return null;
}

function finishGame(state: PasapalabraServerState, nowMs: number): PasapalabraServerState {
  const contestants = { ...state.contestants };
  for (const uid of state.contestantIds) {
    const c = contestants[uid];
    if (!c) continue;
    contestants[uid] = {
      ...c,
      finished: true,
      turnStartedAtMs: null,
      deadlineAtMs: null,
    };
  }
  return {
    ...state,
    phase: 'finished',
    finishedAtMs: nowMs,
    activeContestantUid: null,
    contestants,
  };
}

function buildRanked(state: PasapalabraServerState) {
  return state.contestantIds
    .map((uid) => {
      const c = state.contestants[uid]!;
      return {
        uid,
        correct: c.correctCount,
        wrong: c.wrongCount,
        remainingMs: c.remainingMs,
      };
    })
    .sort((a, b) => b.correct - a.correct || a.wrong - b.wrong || b.remainingMs - a.remainingMs);
}

export const pasapalabraEngine: GameEngine<
  PasapalabraConfig,
  PasapalabraServerState,
  PasapalabraPublicState,
  PasapalabraPlayerSecret,
  PasapalabraMove
> = {
  manifest: pasapalabraManifest,

  parseConfig(rawConfig: unknown): PasapalabraConfig {
    return PasapalabraConfigSchema.parse(rawConfig ?? {});
  },

  parseMove(rawMove: unknown): PasapalabraMove {
    return PasapalabraMoveSchema.parse(rawMove);
  },

  async initState(
    players: RoomPlayer[],
    config: PasapalabraConfig,
    ctx: EngineContext
  ): Promise<PasapalabraServerState> {
    const ordered = [...players].sort((a, b) => a.order - b.order);
    const controlMode: 'auto' | 'presenter' =
      config.controlMode === 'presenter' && ordered.length >= 2 ? 'presenter' : 'auto';

    const presenterUid = controlMode === 'presenter' ? ordered[0]!.uid : null;
    const contestantIds =
      controlMode === 'presenter'
        ? ordered.slice(1).map((p) => p.uid)
        : ordered.map((p) => p.uid);

    let packTitle = 'Rosco';
    let entries: RoscoEntry[] = [];

    if (config.packSource === 'custom' && config.customPackId && ctx.loadPack) {
      const pack = await ctx.loadPack(config.customPackId);
      if (pack && pack.gameType === 'pasapalabra' && pack.items.length >= 10) {
        packTitle = pack.title;
        entries = pack.items.map((item) => ({
          letter: String(item.metadata?.letter ?? item.category ?? 'A').toUpperCase(),
          mode: item.metadata?.mode === 'contains' ? 'contains' : 'starts_with',
          clue: item.prompt,
          answer: item.answer ?? '',
          aliases: item.aliases ?? [],
        }));
      }
    }

    if (entries.length === 0) {
      const key =
        config.builtinRoscoId !== 'random' && BUILTIN_ROSCOS[config.builtinRoscoId]
          ? config.builtinRoscoId
          : BUILTIN_KEYS[Math.floor(ctx.rng() * BUILTIN_KEYS.length)] ?? 'clasico-1';
      const rosco = BUILTIN_ROSCOS[key];
      packTitle = rosco.label;
      entries = rosco.entries.map((e) => ({
        letter: e.letter,
        mode: e.mode,
        clue: e.clue,
        answer: e.answer,
        aliases: e.aliases ?? [],
      }));
    }

    const totalMs = config.secondsPerPlayer * 1000;
    const initialStatuses: RoscoLetterStatus[] = entries.map(() => 'pending');
    const contestants: Record<string, PasapalabraContestantState> = {};

    for (let i = 0; i < contestantIds.length; i++) {
      const uid = contestantIds[i]!;
      const startsNow = controlMode === 'auto' || i === 0;
      contestants[uid] = {
        correctCount: 0,
        wrongCount: 0,
        remainingMs: totalMs,
        turnStartedAtMs: startsNow ? ctx.nowMs : null,
        deadlineAtMs: startsNow ? ctx.nowMs + totalMs : null,
        finished: false,
        currentLetterIndex: 0,
        statuses: [...initialStatuses],
      };
    }

    return {
      phase: 'playing',
      startedAtMs: ctx.nowMs,
      finishedAtMs: null,
      config: { ...config, controlMode },
      packTitle,
      controlMode,
      presenterUid,
      contestantIds,
      activeContestantUid: controlMode === 'presenter' ? (contestantIds[0] ?? null) : null,
      entries,
      activeLetterIndex: 0,
      sharedStatuses: entries.map(() => ({ status: 'pending', answeredByUid: null })),
      contestants,
      lastAction: null,
      lastFeedbackByUser: {},
    };
  },

  validateMove(state, userId, move, ctx): ValidationResult {
    if (state.phase === 'finished') {
      return { ok: false, code: 'GAME_FINISHED', message: 'El rosco ya ha terminado.' };
    }

    if (state.controlMode === 'presenter') {
      if (userId !== state.presenterUid) {
        return { ok: false, code: 'PRESENTER_ONLY', message: 'Solo el presentador controla el rosco.' };
      }
      if (!['judge_correct', 'judge_wrong', 'judge_pass'].includes(move.type)) {
        return { ok: false, code: 'INVALID_MOVE', message: 'Usa Acierto, Fallo o Pasapalabra.' };
      }
      if (!state.activeContestantUid) {
        return { ok: false, code: 'NO_ACTIVE_CONTESTANT', message: 'No queda ningún concursante activo.' };
      }
      return { ok: true };
    }

    // auto mode
    if (!state.contestantIds.includes(userId)) {
      return { ok: false, code: 'NOT_CONTESTANT', message: 'No participas en este rosco.' };
    }
    const c = state.contestants[userId];
    if (!c || c.finished) {
      return { ok: false, code: 'ALREADY_FINISHED', message: 'Ya terminaste tu rosco.' };
    }
    if (c.deadlineAtMs !== null && ctx.nowMs >= c.deadlineAtMs && move.type !== 'finish_early') {
      return { ok: false, code: 'TIME_UP', message: 'Se agotó tu tiempo.' };
    }
    if (!['submit_answer', 'pass_letter', 'finish_early'].includes(move.type)) {
      return { ok: false, code: 'INVALID_MOVE', message: 'Acción no válida en modo automático.' };
    }
    return { ok: true };
  },

  applyMove(state, userId, move, ctx): PasapalabraServerState {
    if (state.controlMode === 'presenter') {
      const uid = state.activeContestantUid!;
      const c = state.contestants[uid]!;
      const entry = state.entries[state.activeLetterIndex]!;
      const elapsed = c.turnStartedAtMs !== null ? Math.max(0, ctx.nowMs - c.turnStartedAtMs) : 0;
      const newRemaining = Math.max(0, c.remainingMs - elapsed);

      const sharedStatuses = [...state.sharedStatuses];
      const nextContestants = { ...state.contestants };

      if (move.type === 'judge_correct') {
        sharedStatuses[state.activeLetterIndex] = { status: 'correct', answeredByUid: uid };
        const nextIdx = findNextOpenIndex(
          sharedStatuses.map((s) => s.status),
          state.activeLetterIndex
        );
        nextContestants[uid] = {
          ...c,
          correctCount: c.correctCount + 1,
          remainingMs: newRemaining,
          turnStartedAtMs: newRemaining > 0 ? ctx.nowMs : null,
          deadlineAtMs: newRemaining > 0 ? ctx.nowMs + newRemaining : null,
          finished: newRemaining <= 0,
        };
        const updated: PasapalabraServerState = {
          ...state,
          sharedStatuses,
          contestants: nextContestants,
          activeLetterIndex: nextIdx ?? state.activeLetterIndex,
          lastAction: { uid, letter: entry.letter, outcome: 'correct', answerRevealed: entry.answer, atMs: ctx.nowMs },
        };
        if (nextIdx === null) return finishGame(updated, ctx.nowMs);
        if (newRemaining <= 0) {
          const nextUid = nextSharedContestant(updated, uid);
          if (!nextUid) return finishGame(updated, ctx.nowMs);
          const nc = updated.contestants[nextUid]!;
          updated.contestants[nextUid] = {
            ...nc,
            turnStartedAtMs: ctx.nowMs,
            deadlineAtMs: ctx.nowMs + nc.remainingMs,
          };
          updated.activeContestantUid = nextUid;
        }
        return updated;
      }

      // judge_wrong or judge_pass -> pasa turno al siguiente concursante
      const isWrong = move.type === 'judge_wrong';
      sharedStatuses[state.activeLetterIndex] = {
        status: isWrong ? 'wrong' : 'passed',
        answeredByUid: isWrong ? uid : null,
      };
      nextContestants[uid] = {
        ...c,
        wrongCount: c.wrongCount + (isWrong ? 1 : 0),
        remainingMs: newRemaining,
        turnStartedAtMs: null,
        deadlineAtMs: null,
        finished: newRemaining <= 0,
      };

      const nextIdx = findNextOpenIndex(
        sharedStatuses.map((s) => s.status),
        state.activeLetterIndex
      );

      let updated: PasapalabraServerState = {
        ...state,
        sharedStatuses,
        contestants: nextContestants,
        activeLetterIndex: nextIdx ?? state.activeLetterIndex,
        lastAction: {
          uid,
          letter: entry.letter,
          outcome: isWrong ? 'wrong' : 'passed',
          answerRevealed: isWrong ? entry.answer : undefined,
          atMs: ctx.nowMs,
        },
      };

      if (nextIdx === null) return finishGame(updated, ctx.nowMs);

      const nextUid = nextSharedContestant(updated, uid);
      if (!nextUid) return finishGame(updated, ctx.nowMs);
      const nc = updated.contestants[nextUid]!;
      updated = {
        ...updated,
        activeContestantUid: nextUid,
        contestants: {
          ...updated.contestants,
          [nextUid]: {
            ...nc,
            turnStartedAtMs: ctx.nowMs,
            deadlineAtMs: ctx.nowMs + nc.remainingMs,
          },
        },
      };
      return updated;
    }

    // auto mode
    const c = state.contestants[userId]!;
    const entry = state.entries[c.currentLetterIndex]!;
    const remainingMs = c.deadlineAtMs !== null ? Math.max(0, c.deadlineAtMs - ctx.nowMs) : c.remainingMs;

    if (move.type === 'finish_early') {
      const next: PasapalabraServerState = {
        ...state,
        contestants: {
          ...state.contestants,
          [userId]: { ...c, remainingMs, finished: true, turnStartedAtMs: null, deadlineAtMs: null },
        },
      };
      return next.contestantIds.every((id) => next.contestants[id]!.finished)
        ? finishGame(next, ctx.nowMs)
        : next;
    }

    const statuses = [...c.statuses];
    let correctCount = c.correctCount;
    let wrongCount = c.wrongCount;
    let outcome: 'correct' | 'wrong' | 'passed' = 'passed';
    let answerRevealed: string | undefined;

    if (move.type === 'submit_answer') {
      const ok = fuzzyMatchSpanish(move.answer, entry.answer, entry.aliases);
      if (ok) {
        statuses[c.currentLetterIndex] = 'correct';
        correctCount += 1;
        outcome = 'correct';
        answerRevealed = entry.answer;
      } else {
        statuses[c.currentLetterIndex] = 'wrong';
        wrongCount += 1;
        outcome = 'wrong';
        answerRevealed = entry.answer;
      }
    } else {
      statuses[c.currentLetterIndex] = 'passed';
      outcome = 'passed';
    }

    const nextIdx = findNextOpenIndex(statuses, c.currentLetterIndex);
    const done = nextIdx === null || remainingMs <= 0;

    const updated: PasapalabraServerState = {
      ...state,
      contestants: {
        ...state.contestants,
        [userId]: {
          ...c,
          statuses,
          correctCount,
          wrongCount,
          remainingMs,
          currentLetterIndex: nextIdx ?? c.currentLetterIndex,
          finished: done,
          turnStartedAtMs: done ? null : c.turnStartedAtMs,
          deadlineAtMs: done ? null : c.deadlineAtMs,
        },
      },
      lastAction: {
        uid: userId,
        letter: entry.letter,
        outcome,
        atMs: ctx.nowMs,
      },
      lastFeedbackByUser: {
        ...state.lastFeedbackByUser,
        [userId]: {
          letter: entry.letter,
          outcome,
          ...(answerRevealed !== undefined ? { answerRevealed } : {}),
          atMs: ctx.nowMs,
        },
      },
    };

    return updated.contestantIds.every((id) => updated.contestants[id]!.finished)
      ? finishGame(updated, ctx.nowMs)
      : updated;
  },

  resolveTimeout(state, ctx): PasapalabraServerState | null {
    if (state.phase !== 'playing') return null;

    if (state.controlMode === 'presenter') {
      const uid = state.activeContestantUid;
      if (!uid) return null;
      const c = state.contestants[uid];
      if (!c || c.deadlineAtMs === null || ctx.nowMs < c.deadlineAtMs) return null;

      const nextContestants = {
        ...state.contestants,
        [uid]: { ...c, remainingMs: 0, finished: true, turnStartedAtMs: null, deadlineAtMs: null },
      };
      let updated: PasapalabraServerState = {
        ...state,
        contestants: nextContestants,
        lastAction: { uid, letter: state.entries[state.activeLetterIndex]?.letter ?? '—', outcome: 'timeout', atMs: ctx.nowMs },
      };
      const nextUid = nextSharedContestant(updated, uid);
      if (!nextUid) return finishGame(updated, ctx.nowMs);
      const nc = updated.contestants[nextUid]!;
      updated = {
        ...updated,
        activeContestantUid: nextUid,
        contestants: {
          ...updated.contestants,
          [nextUid]: { ...nc, turnStartedAtMs: ctx.nowMs, deadlineAtMs: ctx.nowMs + nc.remainingMs },
        },
      };
      return updated;
    }

    // auto mode: cerrar concursantes cuyo reloj haya expirado
    let changed = false;
    const nextContestants = { ...state.contestants };
    for (const uid of state.contestantIds) {
      const c = nextContestants[uid]!;
      if (!c.finished && c.deadlineAtMs !== null && ctx.nowMs >= c.deadlineAtMs) {
        changed = true;
        nextContestants[uid] = { ...c, remainingMs: 0, finished: true, turnStartedAtMs: null, deadlineAtMs: null };
      }
    }
    if (!changed) return null;
    const updated: PasapalabraServerState = { ...state, contestants: nextContestants };
    return updated.contestantIds.every((id) => updated.contestants[id]!.finished)
      ? finishGame(updated, ctx.nowMs)
      : updated;
  },

  checkWinner(state): WinnerCheckResult | null {
    if (state.phase !== 'finished') return null;
    const ranked = buildRanked(state);
    const best = ranked[0];
    return {
      finished: true,
      winnerIds: best ? [best.uid] : [],
      placements: ranked.map((r, idx) => ({
        uid: r.uid,
        rank: idx + 1,
        score: r.correct,
        label: `${r.correct} aciertos · ${r.wrong} fallos`,
      })),
      summary: best
        ? `¡Rosco terminado! Mejor marca: ${best.correct} aciertos.`
        : 'Rosco finalizado.',
    };
  },

  projectPublicState(state): PasapalabraPublicState {
    const entry = state.entries[state.activeLetterIndex];
    return {
      phase: state.phase,
      controlMode: state.controlMode,
      packTitle: state.packTitle,
      presenterUid: state.presenterUid,
      contestantIds: state.contestantIds,
      activeContestantUid: state.activeContestantUid,
      letters: state.entries.map((e) => ({ letter: e.letter, mode: e.mode })),
      activeLetterIndex: state.activeLetterIndex,
      currentClue:
        state.controlMode === 'presenter' && state.phase === 'playing' && entry
          ? { letter: entry.letter, mode: entry.mode, clue: entry.clue }
          : null,
      sharedStatuses: state.sharedStatuses,
      contestants: state.contestants,
      lastAction: state.lastAction,
      revealedAnswers:
        state.phase === 'finished'
          ? state.entries.map((e) => ({ letter: e.letter, answer: e.answer }))
          : null,
    };
  },

  projectPlayerSecret(state, userId): PasapalabraPlayerSecret | null {
    if (state.controlMode === 'presenter') {
      if (userId === state.presenterUid) {
        const entry = state.entries[state.activeLetterIndex] ?? null;
        return {
          role: 'presenter',
          currentEntry: entry
            ? {
                letter: entry.letter,
                mode: entry.mode,
                clue: entry.clue,
                answer: entry.answer,
                aliases: entry.aliases,
              }
            : null,
          allEntries: state.entries.map((e) => ({
            letter: e.letter,
            mode: e.mode,
            clue: e.clue,
            answer: e.answer,
          })),
        };
      }
      return { role: 'contestant', currentEntry: null };
    }

    // auto mode: solo su pista actual, jamás la respuesta
    const c = state.contestants[userId];
    if (!c) return null;
    const entry = state.entries[c.currentLetterIndex] ?? null;
    return {
      role: 'contestant',
      currentEntry:
        state.phase === 'playing' && !c.finished && entry
          ? { letter: entry.letter, mode: entry.mode, clue: entry.clue }
          : null,
      lastFeedback: state.lastFeedbackByUser[userId] ?? null,
    };
  },

  getTurnSummary(state): TurnSummary {
    if (state.phase === 'finished') {
      return { activePlayerIds: [], phase: 'finished', turnNumber: state.entries.length, deadlineAtMs: null };
    }
    if (state.controlMode === 'presenter') {
      const active = state.activeContestantUid;
      const deadline = active ? (state.contestants[active]?.deadlineAtMs ?? null) : null;
      return {
        activePlayerIds: state.presenterUid ? [state.presenterUid] : [],
        phase: 'presenter',
        turnNumber: state.activeLetterIndex + 1,
        deadlineAtMs: deadline,
      };
    }
    return {
      activePlayerIds: state.contestantIds.filter((uid) => !state.contestants[uid]!.finished),
      phase: 'playing',
      turnNumber: 1,
      deadlineAtMs: null,
    };
  },

  extractMatchResult(state, players, ctx): MatchResult | null {
    if (state.phase !== 'finished') return null;
    const ranked = buildRanked(state);
    const rankMap = new Map(ranked.map((r, i) => [r.uid, { ...r, rank: i + 1 }]));
    const contestantsOnly = players.filter((p) => state.contestantIds.includes(p.uid));
    const total = state.entries.length || 1;
    return {
      kind: 'competitive',
      gameType: 'pasapalabra',
      scoringCategory: 'puzzle_quiz',
      durationMs: Math.max(0, (state.finishedAtMs ?? ctx.nowMs) - state.startedAtMs),
      placements: contestantsOnly.map((p) => {
        const entry = rankMap.get(p.uid);
        const c = state.contestants[p.uid];
        return {
          uid: p.uid,
          isGuest: p.isGuest,
          rank: entry?.rank ?? contestantsOnly.length,
          won: entry?.rank === 1,
          score: entry?.correct ?? 0,
          accuracy: (entry?.correct ?? 0) / total,
          timeMs: c ? Math.max(0, state.config.secondsPerPlayer * 1000 - c.remainingMs) : undefined,
        };
      }),
    };
  },

  onPlayerLeave(state, userId, ctx): PasapalabraServerState {
    if (state.phase === 'finished') return state;
    if (state.controlMode === 'presenter' && userId === state.presenterUid) {
      return finishGame(state, ctx.nowMs);
    }
    const contestantIds = state.contestantIds.filter((uid) => uid !== userId);
    if (contestantIds.length === 0) {
      return finishGame({ ...state, contestantIds }, ctx.nowMs);
    }
    let updated: PasapalabraServerState = { ...state, contestantIds };
    if (state.controlMode === 'presenter' && state.activeContestantUid === userId) {
      const nextUid = nextSharedContestant(updated, userId);
      if (!nextUid) return finishGame(updated, ctx.nowMs);
      const nc = updated.contestants[nextUid]!;
      updated = {
        ...updated,
        activeContestantUid: nextUid,
        contestants: {
          ...updated.contestants,
          [nextUid]: { ...nc, turnStartedAtMs: ctx.nowMs, deadlineAtMs: ctx.nowMs + nc.remainingMs },
        },
      };
    } else if (state.controlMode === 'auto' && contestantIds.every((id) => updated.contestants[id]?.finished)) {
      return finishGame(updated, ctx.nowMs);
    }
    return updated;
  },
};
