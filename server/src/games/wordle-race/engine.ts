import {
  WORDLE_ANSWERS,
  evaluateWordleGuess,
  hashDateToSeed,
  validateWordleGuessLocal,
  wordleRaceManifest,
  WordleRaceConfigSchema,
  WordleRaceMoveSchema,
  type MatchResult,
  type RoomPlayer,
  type TurnSummary,
  type WinnerCheckResult,
  type WordleGuessEntry,
  type WordlePlayerProgress,
  type WordleRaceConfig,
  type WordleRaceMove,
  type WordleRacePlayerSecret,
  type WordleRacePublicState,
} from '@salon/shared';
import type { EngineContext, GameEngine, ValidationResult } from '../engine.js';

export interface WordleRaceServerState {
  phase: 'playing' | 'finished';
  startedAtMs: number;
  finishedAtMs: number | null;
  config: WordleRaceConfig;
  playerOrder: string[];
  targetWord: string;
  dailyLabel: string | null;
  guessesByUser: Record<string, WordleGuessEntry[]>;
  solvedAtByUser: Record<string, number>;
  failedByUser: Record<string, number>;
}

function getMadridDateStr(nowMs: number): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Madrid',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(nowMs));
}

function isPlayerDone(state: WordleRaceServerState, uid: string): boolean {
  return uid in state.solvedAtByUser || uid in state.failedByUser;
}

function buildRankedList(state: WordleRaceServerState) {
  return state.playerOrder
    .map((uid) => {
      const solvedAt = state.solvedAtByUser[uid] ?? null;
      const failedAt = state.failedByUser[uid] ?? null;
      const attempts = (state.guessesByUser[uid] ?? []).length;
      const solved = solvedAt !== null;
      const elapsedMs = solvedAt !== null
        ? Math.max(0, solvedAt - state.startedAtMs)
        : failedAt !== null
          ? Math.max(0, failedAt - state.startedAtMs)
          : null;
      return { uid, solved, attempts, elapsedMs };
    })
    .sort((a, b) => {
      if (a.solved !== b.solved) return a.solved ? -1 : 1;
      if (a.solved) {
        if (a.attempts !== b.attempts) return a.attempts - b.attempts;
        return (a.elapsedMs ?? Infinity) - (b.elapsedMs ?? Infinity);
      }
      return b.attempts - a.attempts;
    });
}

function formatTime(ms: number | null): string {
  if (ms === null) return '—';
  const secs = Math.floor(ms / 1000);
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const wordleRaceEngine: GameEngine<
  WordleRaceConfig,
  WordleRaceServerState,
  WordleRacePublicState,
  WordleRacePlayerSecret,
  WordleRaceMove
> = {
  manifest: wordleRaceManifest,

  parseConfig(rawConfig: unknown): WordleRaceConfig {
    return WordleRaceConfigSchema.parse(rawConfig ?? {});
  },

  parseMove(rawMove: unknown): WordleRaceMove {
    return WordleRaceMoveSchema.parse(rawMove);
  },

  initState(players: RoomPlayer[], config: WordleRaceConfig, ctx: EngineContext): WordleRaceServerState {
    const ordered = [...players].sort((a, b) => a.order - b.order);
    const playerOrder = ordered.map((p) => p.uid);

    let targetWord: string;
    let dailyLabel: string | null = null;
    if (config.dailySeedMode) {
      dailyLabel = getMadridDateStr(ctx.nowMs);
      const idx = hashDateToSeed(`wordle:${dailyLabel}`) % WORDLE_ANSWERS.length;
      targetWord = WORDLE_ANSWERS[idx] ?? 'PLAYA';
    } else {
      const idx = Math.floor(ctx.rng() * WORDLE_ANSWERS.length);
      targetWord = WORDLE_ANSWERS[idx] ?? 'PLAYA';
    }

    const guessesByUser: Record<string, WordleGuessEntry[]> = {};
    for (const uid of playerOrder) {
      guessesByUser[uid] = [];
    }

    return {
      phase: 'playing',
      startedAtMs: ctx.nowMs,
      finishedAtMs: null,
      config,
      playerOrder,
      targetWord,
      dailyLabel,
      guessesByUser,
      solvedAtByUser: {},
      failedByUser: {},
    };
  },

  validateMove(state, userId, move): ValidationResult {
    if (state.phase === 'finished') {
      return { ok: false, code: 'GAME_FINISHED', message: 'La partida ya terminó.' };
    }
    if (!state.playerOrder.includes(userId)) {
      return { ok: false, code: 'NOT_PLAYER', message: 'No participas en esta carrera.' };
    }
    if (isPlayerDone(state, userId)) {
      return { ok: false, code: 'ALREADY_FINISHED', message: 'Ya terminaste tu tablero.' };
    }
    if (move.type === 'submit_guess') {
      const check = validateWordleGuessLocal(move.word, state.config.strictDictionary);
      if (!check.ok) {
        return { ok: false, code: 'INVALID_WORD', message: check.message };
      }
      const prev = state.guessesByUser[userId] ?? [];
      if (prev.length >= state.config.maxAttempts) {
        return { ok: false, code: 'NO_ATTEMPTS', message: 'Ya usaste todos tus intentos.' };
      }
    }
    return { ok: true };
  },

  applyMove(state, userId, move, ctx): WordleRaceServerState {
    if (move.type === 'give_up') {
      const failedByUser = { ...state.failedByUser, [userId]: ctx.nowMs };
      const next: WordleRaceServerState = { ...state, failedByUser };
      const allDone = next.playerOrder.every((uid) => isPlayerDone(next, uid));
      return allDone ? { ...next, phase: 'finished', finishedAtMs: ctx.nowMs } : next;
    }

    const validated = validateWordleGuessLocal(move.word, state.config.strictDictionary);
    const word = validated.ok ? validated.word : move.word.toUpperCase().slice(0, 5);
    const statuses = evaluateWordleGuess(word, state.targetWord);
    const prev = state.guessesByUser[userId] ?? [];
    const nextGuesses = [...prev, { word, statuses }];
    const guessesByUser = { ...state.guessesByUser, [userId]: nextGuesses };

    const solved = statuses.every((s) => s === 'correct');
    const solvedAtByUser = solved
      ? { ...state.solvedAtByUser, [userId]: ctx.nowMs }
      : state.solvedAtByUser;
    const failedByUser =
      !solved && nextGuesses.length >= state.config.maxAttempts
        ? { ...state.failedByUser, [userId]: ctx.nowMs }
        : state.failedByUser;

    const next: WordleRaceServerState = {
      ...state,
      guessesByUser,
      solvedAtByUser,
      failedByUser,
    };

    const allDone = next.playerOrder.every((uid) => isPlayerDone(next, uid));
    return allDone ? { ...next, phase: 'finished', finishedAtMs: ctx.nowMs } : next;
  },

  checkWinner(state): WinnerCheckResult | null {
    if (state.phase !== 'finished') return null;
    const ranked = buildRankedList(state);
    const winner = ranked[0];
    const winnerIds = winner && winner.solved ? [winner.uid] : [];

    return {
      finished: true,
      winnerIds,
      placements: ranked.map((entry, idx) => ({
        uid: entry.uid,
        rank: idx + 1,
        score: entry.solved ? Math.max(1, (state.config.maxAttempts - entry.attempts + 1) * 100) : 0,
        timeMs: entry.elapsedMs ?? undefined,
        label: entry.solved
          ? `${entry.attempts}/${state.config.maxAttempts} · ${formatTime(entry.elapsedMs)}`
          : `Sin acertar (${entry.attempts}/${state.config.maxAttempts})`,
      })),
      summary: winner?.solved
        ? `¡Palabra resuelta! La palabra era "${state.targetWord}".`
        : `Nadie acertó esta vez. La palabra era "${state.targetWord}".`,
      reveal: { word: state.targetWord },
    };
  },

  projectPublicState(state): WordleRacePublicState {
    const progress: Record<string, WordlePlayerProgress> = {};
    for (const uid of state.playerOrder) {
      const guesses = state.guessesByUser[uid] ?? [];
      const solvedAt = state.solvedAtByUser[uid] ?? null;
      const failedAt = state.failedByUser[uid] ?? null;
      const finishedAtMs = solvedAt ?? failedAt;
      progress[uid] = {
        attemptsUsed: guesses.length,
        solved: solvedAt !== null,
        failed: failedAt !== null,
        finishedAtMs,
        elapsedMs: finishedAtMs !== null ? Math.max(0, finishedAtMs - state.startedAtMs) : null,
        rows: guesses.map((g) => g.statuses),
      };
    }

    return {
      phase: state.phase,
      startedAtMs: state.startedAtMs,
      maxAttempts: state.config.maxAttempts,
      strictDictionary: state.config.strictDictionary,
      dailyLabel: state.dailyLabel,
      progress,
      revealedWord: state.phase === 'finished' ? state.targetWord : null,
    };
  },

  projectPlayerSecret(state, userId): WordleRacePlayerSecret | null {
    if (!state.playerOrder.includes(userId)) return null;
    return {
      guesses: state.guessesByUser[userId] ?? [],
    };
  },

  getTurnSummary(state): TurnSummary {
    if (state.phase === 'finished') {
      return { activePlayerIds: [], phase: 'finished', turnNumber: state.config.maxAttempts, deadlineAtMs: null };
    }
    const active = state.playerOrder.filter((uid) => !isPlayerDone(state, uid));
    return { activePlayerIds: active, phase: 'playing', turnNumber: 1, deadlineAtMs: null };
  },

  extractMatchResult(state, players, ctx): MatchResult | null {
    if (state.phase !== 'finished') return null;
    const ranked = buildRankedList(state);
    const rankMap = new Map(ranked.map((r, i) => [r.uid, { ...r, rank: i + 1 }]));

    return {
      kind: 'competitive',
      gameType: 'wordle-race',
      scoringCategory: 'puzzle_quiz',
      durationMs: Math.max(0, (state.finishedAtMs ?? ctx.nowMs) - state.startedAtMs),
      placements: players.map((p) => {
        const entry = rankMap.get(p.uid);
        const solved = Boolean(entry?.solved);
        const attempts = entry?.attempts ?? state.config.maxAttempts;
        return {
          uid: p.uid,
          isGuest: p.isGuest,
          rank: entry?.rank ?? players.length,
          won: Boolean(solved && entry?.rank === 1),
          score: solved ? Math.max(1, (state.config.maxAttempts - attempts + 1) * 100) : 0,
          timeMs: solved ? entry?.elapsedMs ?? undefined : undefined,
          attempts: solved ? attempts : undefined,
          accuracy: solved ? 1 : 0,
        };
      }),
    };
  },

  onPlayerLeave(state, userId, ctx): WordleRaceServerState {
    if (state.phase === 'finished') return state;
    const playerOrder = state.playerOrder.filter((uid) => uid !== userId);
    const next: WordleRaceServerState = { ...state, playerOrder };
    if (playerOrder.length === 0 || playerOrder.every((uid) => isPlayerDone(next, uid))) {
      return { ...next, phase: 'finished', finishedAtMs: ctx.nowMs };
    }
    return next;
  },
};
