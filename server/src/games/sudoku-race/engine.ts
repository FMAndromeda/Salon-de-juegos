import {
  countFilledBlanks,
  generateSudoku,
  hashDateToSeed,
  isValidSudokuBoardString,
  sudokuRaceManifest,
  SudokuRaceConfigSchema,
  SudokuRaceMoveSchema,
  type MatchResult,
  type RoomPlayer,
  type SudokuPlayerProgress,
  type SudokuRaceConfig,
  type SudokuRaceMove,
  type SudokuRacePlayerSecret,
  type SudokuRacePublicState,
  type TurnSummary,
  type WinnerCheckResult,
} from '@salon/shared';
import type { EngineContext, GameEngine, ValidationResult } from '../engine.js';

export interface SudokuRaceServerState {
  phase: 'playing' | 'finished';
  startedAtMs: number;
  finishedAtMs: number | null;
  config: SudokuRaceConfig;
  playerOrder: string[];
  seed: number;
  dailyLabel: string | null;
  puzzle: string;
  solution: string;
  totalBlanks: number;
  boardsByUser: Record<string, string>;
  mistakesByUser: Record<string, number>;
  solvedAtByUser: Record<string, number>;
  gaveUpByUser: Record<string, number>;
}

function getMadridDateStr(nowMs: number): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Madrid',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(nowMs));
}

function isDone(state: SudokuRaceServerState, uid: string): boolean {
  return uid in state.solvedAtByUser || uid in state.gaveUpByUser;
}

function formatTime(ms: number | null): string {
  if (ms === null) return '—';
  const secs = Math.floor(ms / 1000);
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function buildRanked(state: SudokuRaceServerState) {
  return state.playerOrder
    .map((uid) => {
      const board = state.boardsByUser[uid] ?? state.puzzle;
      const filled = countFilledBlanks(board, state.puzzle);
      const solvedAt = state.solvedAtByUser[uid] ?? null;
      const gaveUpAt = state.gaveUpByUser[uid] ?? null;
      const solved = solvedAt !== null;
      const elapsedMs = solvedAt !== null
        ? Math.max(0, solvedAt - state.startedAtMs)
        : gaveUpAt !== null
          ? Math.max(0, gaveUpAt - state.startedAtMs)
          : null;
      const mistakes = state.mistakesByUser[uid] ?? 0;
      return { uid, solved, filled, elapsedMs, mistakes };
    })
    .sort((a, b) => {
      if (a.solved !== b.solved) return a.solved ? -1 : 1;
      if (a.solved) {
        return (a.elapsedMs ?? Infinity) - (b.elapsedMs ?? Infinity);
      }
      return b.filled - a.filled;
    });
}

export const sudokuRaceEngine: GameEngine<
  SudokuRaceConfig,
  SudokuRaceServerState,
  SudokuRacePublicState,
  SudokuRacePlayerSecret,
  SudokuRaceMove
> = {
  manifest: sudokuRaceManifest,

  parseConfig(rawConfig: unknown): SudokuRaceConfig {
    return SudokuRaceConfigSchema.parse(rawConfig ?? {});
  },

  parseMove(rawMove: unknown): SudokuRaceMove {
    return SudokuRaceMoveSchema.parse(rawMove);
  },

  initState(players: RoomPlayer[], config: SudokuRaceConfig, ctx: EngineContext): SudokuRaceServerState {
    const ordered = [...players].sort((a, b) => a.order - b.order);
    const playerOrder = ordered.map((p) => p.uid);

    let seed: number;
    let dailyLabel: string | null = null;
    if (config.dailySeedMode) {
      dailyLabel = getMadridDateStr(ctx.nowMs);
      seed = hashDateToSeed(`sudoku:${dailyLabel}:${config.difficulty}`);
    } else {
      seed = Math.floor(ctx.rng() * 1_000_000_000) + 1;
    }

    const generated = generateSudoku(seed, config.difficulty);
    const boardsByUser: Record<string, string> = {};
    for (const uid of playerOrder) {
      boardsByUser[uid] = generated.puzzle;
    }

    return {
      phase: 'playing',
      startedAtMs: ctx.nowMs,
      finishedAtMs: null,
      config,
      playerOrder,
      seed,
      dailyLabel,
      puzzle: generated.puzzle,
      solution: generated.solution,
      totalBlanks: generated.totalBlanks,
      boardsByUser,
      mistakesByUser: {},
      solvedAtByUser: {},
      gaveUpByUser: {},
    };
  },

  validateMove(state, userId, move): ValidationResult {
    if (state.phase === 'finished') {
      return { ok: false, code: 'GAME_FINISHED', message: 'La carrera ya terminó.' };
    }
    if (!state.playerOrder.includes(userId)) {
      return { ok: false, code: 'NOT_PLAYER', message: 'No participas en esta carrera.' };
    }
    if (isDone(state, userId)) {
      return { ok: false, code: 'ALREADY_FINISHED', message: 'Ya completaste este tablero.' };
    }
    if (move.type === 'report_progress' || move.type === 'submit_solution') {
      if (!isValidSudokuBoardString(move.board, state.puzzle)) {
        return { ok: false, code: 'INVALID_BOARD', message: 'No puedes modificar las pistas iniciales del tablero.' };
      }
    }
    return { ok: true };
  },

  applyMove(state, userId, move, ctx): SudokuRaceServerState {
    if (move.type === 'give_up') {
      const next: SudokuRaceServerState = {
        ...state,
        gaveUpByUser: { ...state.gaveUpByUser, [userId]: ctx.nowMs },
      };
      const allDone = next.playerOrder.every((uid) => isDone(next, uid));
      return allDone ? { ...next, phase: 'finished', finishedAtMs: ctx.nowMs } : next;
    }

    const boardsByUser = { ...state.boardsByUser, [userId]: move.board };
    if (move.type === 'report_progress') {
      return { ...state, boardsByUser };
    }

    // submit_solution
    if (move.board === state.solution) {
      const next: SudokuRaceServerState = {
        ...state,
        boardsByUser,
        solvedAtByUser: { ...state.solvedAtByUser, [userId]: ctx.nowMs },
      };
      const allDone = next.playerOrder.every((uid) => isDone(next, uid));
      return allDone ? { ...next, phase: 'finished', finishedAtMs: ctx.nowMs } : next;
    }

    return {
      ...state,
      boardsByUser,
      mistakesByUser: {
        ...state.mistakesByUser,
        [userId]: (state.mistakesByUser[userId] ?? 0) + 1,
      },
    };
  },

  checkWinner(state): WinnerCheckResult | null {
    if (state.phase !== 'finished') return null;
    const ranked = buildRanked(state);
    const first = ranked[0];
    return {
      finished: true,
      winnerIds: first && first.solved ? [first.uid] : [],
      placements: ranked.map((r, idx) => ({
        uid: r.uid,
        rank: idx + 1,
        timeMs: r.elapsedMs ?? undefined,
        score: r.solved ? Math.max(100, 1000 - r.mistakes * 50) : r.filled * 10,
        label: r.solved
          ? `${formatTime(r.elapsedMs)} · ${r.mistakes} ${r.mistakes === 1 ? 'fallo' : 'fallos'}`
          : `${r.filled}/${state.totalBlanks} casillas`,
      })),
      summary: first?.solved
        ? `¡Sudoku completado en ${formatTime(first.elapsedMs)}!`
        : 'Carrera finalizada.',
    };
  },

  projectPublicState(state): SudokuRacePublicState {
    const progress: Record<string, SudokuPlayerProgress> = {};
    for (const uid of state.playerOrder) {
      const board = state.boardsByUser[uid] ?? state.puzzle;
      const filledCount = countFilledBlanks(board, state.puzzle);
      const solvedAt = state.solvedAtByUser[uid] ?? null;
      const gaveUpAt = state.gaveUpByUser[uid] ?? null;
      const finishedAtMs = solvedAt ?? gaveUpAt;
      progress[uid] = {
        filledCount,
        progressPct: state.totalBlanks > 0 ? Math.round((filledCount / state.totalBlanks) * 100) : 100,
        mistakes: state.mistakesByUser[uid] ?? 0,
        solved: solvedAt !== null,
        gaveUp: gaveUpAt !== null,
        finishedAtMs,
        elapsedMs: finishedAtMs !== null ? Math.max(0, finishedAtMs - state.startedAtMs) : null,
      };
    }

    return {
      phase: state.phase,
      seed: state.seed,
      difficulty: state.config.difficulty,
      dailyLabel: state.dailyLabel,
      puzzle: state.puzzle,
      totalBlanks: state.totalBlanks,
      showConflicts: state.config.showConflicts,
      startedAtMs: state.startedAtMs,
      progress,
    };
  },

  projectPlayerSecret(state, userId): SudokuRacePlayerSecret | null {
    if (!state.playerOrder.includes(userId)) return null;
    return {
      savedBoard: state.boardsByUser[userId] ?? state.puzzle,
    };
  },

  getTurnSummary(state): TurnSummary {
    if (state.phase === 'finished') {
      return { activePlayerIds: [], phase: 'finished', turnNumber: 1, deadlineAtMs: null };
    }
    return {
      activePlayerIds: state.playerOrder.filter((uid) => !isDone(state, uid)),
      phase: 'playing',
      turnNumber: 1,
      deadlineAtMs: null,
    };
  },

  extractMatchResult(state, players, ctx): MatchResult | null {
    if (state.phase !== 'finished') return null;
    const ranked = buildRanked(state);
    const rankMap = new Map(ranked.map((r, i) => [r.uid, { ...r, rank: i + 1 }]));
    return {
      kind: 'competitive',
      gameType: 'sudoku-race',
      scoringCategory: 'puzzle_quiz',
      durationMs: Math.max(0, (state.finishedAtMs ?? ctx.nowMs) - state.startedAtMs),
      placements: players.map((p) => {
        const entry = rankMap.get(p.uid);
        const solved = Boolean(entry?.solved);
        return {
          uid: p.uid,
          isGuest: p.isGuest,
          rank: entry?.rank ?? players.length,
          won: Boolean(solved && entry?.rank === 1),
          score: solved ? Math.max(100, 1000 - (entry?.mistakes ?? 0) * 50) : (entry?.filled ?? 0) * 10,
          timeMs: solved ? entry?.elapsedMs ?? undefined : undefined,
          accuracy: state.totalBlanks > 0 ? (entry?.filled ?? 0) / state.totalBlanks : 1,
        };
      }),
    };
  },

  onPlayerLeave(state, userId, ctx): SudokuRaceServerState {
    if (state.phase === 'finished') return state;
    const playerOrder = state.playerOrder.filter((uid) => uid !== userId);
    const next: SudokuRaceServerState = { ...state, playerOrder };
    if (playerOrder.length === 0 || playerOrder.every((uid) => isDone(next, uid))) {
      return { ...next, phase: 'finished', finishedAtMs: ctx.nowMs };
    }
    return next;
  },
};
