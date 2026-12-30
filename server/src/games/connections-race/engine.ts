import {
  CONNECTIONS_DIFFICULTY_META,
  connectionsRaceManifest,
  ConnectionsRaceConfigSchema,
  ConnectionsRaceMoveSchema,
  hashDateToSeed,
  normalizeSpanish,
  type ConnectionsDifficulty,
  type ConnectionsGroup,
  type ConnectionsHint,
  type ConnectionsPlayerProgress,
  type ConnectionsRaceConfig,
  type ConnectionsRaceMove,
  type ConnectionsRacePlayerSecret,
  type ConnectionsRacePublicState,
  type MatchResult,
  type RoomPlayer,
  type TurnSummary,
  type WinnerCheckResult,
} from '@salon/shared';
import type { EngineContext, GameEngine, ValidationResult } from '../engine.js';
import { CONNECTIONS_PUZZLES } from './puzzles.js';

export interface ConnectionsRaceServerState {
  phase: 'playing' | 'finished';
  startedAtMs: number;
  finishedAtMs: number | null;
  config: ConnectionsRaceConfig;
  playerOrder: string[];
  puzzleId: string;
  dailyLabel: string | null;
  groups: ConnectionsGroup[];
  tiles: string[];
  solvedByUser: Record<string, string[]>;
  mistakesByUser: Record<string, number>;
  pastGuessesByUser: Record<string, string[][]>;
  pastGuessKeysByUser: Record<string, string[]>;
  lastHintByUser: Record<string, ConnectionsHint | null>;
  wonAtByUser: Record<string, number>;
  failedAtByUser: Record<string, number>;
}

function getMadridDateStr(nowMs: number): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Madrid',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(nowMs));
}

function shuffle<T>(arr: T[], rng: () => number): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = out[i]!;
    out[i] = out[j]!;
    out[j] = tmp;
  }
  return out;
}

function normalizeKey(words: string[]): string {
  return words.map((w) => normalizeSpanish(w)).sort().join('|');
}

function isPlayerDone(state: ConnectionsRaceServerState, uid: string): boolean {
  return uid in state.wonAtByUser || uid in state.failedAtByUser;
}

function computeScore(won: boolean, solvedCount: number, mistakes: number, elapsedMs: number | null): number {
  if (!won) return solvedCount * 180;
  const time = elapsedMs ?? 300_000;
  const speedBonus = Math.max(0, Math.round(200 * (1 - Math.min(time, 300_000) / 300_000)));
  return Math.max(200, 1000 - mistakes * 120 + speedBonus);
}

function buildProgress(state: ConnectionsRaceServerState, uid: string): ConnectionsPlayerProgress {
  const solvedIds = state.solvedByUser[uid] ?? [];
  const solvedDifficulties = solvedIds
    .map((id) => state.groups.find((g) => g.id === id)?.difficulty)
    .filter((d): d is ConnectionsDifficulty => d !== undefined);
  const mistakes = state.mistakesByUser[uid] ?? 0;
  const wonAt = state.wonAtByUser[uid] ?? null;
  const failedAt = state.failedAtByUser[uid] ?? null;
  const won = wonAt !== null;
  const finished = won || failedAt !== null;
  const elapsedMs =
    wonAt !== null
      ? Math.max(0, wonAt - state.startedAtMs)
      : failedAt !== null
      ? Math.max(0, failedAt - state.startedAtMs)
      : null;

  return {
    uid,
    solvedDifficulties,
    solvedCount: solvedIds.length,
    mistakes,
    finished,
    won,
    elapsedMs,
    score: computeScore(won, solvedIds.length, mistakes, elapsedMs),
  };
}

function rankPlayers(state: ConnectionsRaceServerState): ConnectionsPlayerProgress[] {
  return state.playerOrder
    .map((uid) => buildProgress(state, uid))
    .sort((a, b) => {
      if (a.won !== b.won) return a.won ? -1 : 1;
      if (a.solvedCount !== b.solvedCount) return b.solvedCount - a.solvedCount;
      if (a.score !== b.score) return b.score - a.score;
      return (a.elapsedMs ?? Infinity) - (b.elapsedMs ?? Infinity);
    });
}

function formatShortTime(ms: number | null): string {
  if (ms === null) return '—';
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export const connectionsRaceEngine: GameEngine<
  ConnectionsRaceConfig,
  ConnectionsRaceServerState,
  ConnectionsRacePublicState,
  ConnectionsRacePlayerSecret,
  ConnectionsRaceMove
> = {
  manifest: connectionsRaceManifest,

  parseConfig(rawConfig: unknown): ConnectionsRaceConfig {
    return ConnectionsRaceConfigSchema.parse(rawConfig ?? {});
  },

  parseMove(rawMove: unknown): ConnectionsRaceMove {
    return ConnectionsRaceMoveSchema.parse(rawMove);
  },

  initState(players: RoomPlayer[], config: ConnectionsRaceConfig, ctx: EngineContext): ConnectionsRaceServerState {
    const ordered = [...players].sort((a, b) => a.order - b.order);
    const playerOrder = ordered.map((p) => p.uid);

    let dailyLabel: string | null = null;
    let puzzleIdx: number;
    if (config.dailySeedMode) {
      dailyLabel = getMadridDateStr(ctx.nowMs);
      puzzleIdx = hashDateToSeed(`connections:${dailyLabel}`) % CONNECTIONS_PUZZLES.length;
    } else {
      puzzleIdx = Math.floor(ctx.rng() * CONNECTIONS_PUZZLES.length);
    }

    const puzzle = CONNECTIONS_PUZZLES[puzzleIdx] ?? CONNECTIONS_PUZZLES[0]!;
    const groups: ConnectionsGroup[] = puzzle.groups.map((g) => ({
      ...g,
      items: [...g.items] as [string, string, string, string],
    }));

    // Mezcla determinista seeded usando el índice o rng del contexto
    let seedState = config.dailySeedMode
      ? hashDateToSeed(`connections-tiles:${dailyLabel}`)
      : 0;
    const tileRng = config.dailySeedMode
      ? () => {
          seedState = (seedState * 1664525 + 1013904223) >>> 0;
          return seedState / 0x100000000;
        }
      : ctx.rng;
    const tiles = shuffle(groups.flatMap((g) => g.items), tileRng);

    const solvedByUser: Record<string, string[]> = {};
    const mistakesByUser: Record<string, number> = {};
    const pastGuessesByUser: Record<string, string[][]> = {};
    const pastGuessKeysByUser: Record<string, string[]> = {};
    const lastHintByUser: Record<string, ConnectionsHint | null> = {};
    for (const uid of playerOrder) {
      solvedByUser[uid] = [];
      mistakesByUser[uid] = 0;
      pastGuessesByUser[uid] = [];
      pastGuessKeysByUser[uid] = [];
      lastHintByUser[uid] = null;
    }

    return {
      phase: 'playing',
      startedAtMs: ctx.nowMs,
      finishedAtMs: null,
      config,
      playerOrder,
      puzzleId: puzzle.id,
      dailyLabel,
      groups,
      tiles,
      solvedByUser,
      mistakesByUser,
      pastGuessesByUser,
      pastGuessKeysByUser,
      lastHintByUser,
      wonAtByUser: {},
      failedAtByUser: {},
    };
  },

  validateMove(state, userId, move, ctx): ValidationResult {
    if (state.phase === 'finished') {
      return { ok: false, code: 'GAME_FINISHED', message: 'La partida ya terminó.' };
    }
    if (
      state.config.timeLimitSec > 0 &&
      ctx.nowMs >= state.startedAtMs + state.config.timeLimitSec * 1000
    ) {
      return { ok: false, code: 'TIME_UP', message: 'El tiempo de la carrera ha terminado.' };
    }
    if (!state.playerOrder.includes(userId)) {
      return { ok: false, code: 'NOT_PLAYER', message: 'No participas en esta carrera.' };
    }
    if (isPlayerDone(state, userId)) {
      return { ok: false, code: 'ALREADY_FINISHED', message: 'Ya terminaste tu tablero.' };
    }

    if (move.type === 'submit_group') {
      const normalized = move.words.map((w) => normalizeSpanish(w));
      if (new Set(normalized).size !== 4) {
        return { ok: false, code: 'DUPLICATE_WORDS', message: 'Selecciona 4 palabras diferentes.' };
      }

      const validTiles = new Set(state.tiles.map((t) => normalizeSpanish(t)));
      for (const norm of normalized) {
        if (!validTiles.has(norm)) {
          return { ok: false, code: 'INVALID_WORD', message: 'Alguna palabra no pertenece a este tablero.' };
        }
      }

      const solvedIds = new Set(state.solvedByUser[userId] ?? []);
      const solvedWords = new Set(
        state.groups
          .filter((g) => solvedIds.has(g.id))
          .flatMap((g) => g.items.map((w) => normalizeSpanish(w)))
      );
      for (const norm of normalized) {
        if (solvedWords.has(norm)) {
          return { ok: false, code: 'ALREADY_SOLVED_WORD', message: 'Ya resolviste alguna de esas palabras.' };
        }
      }
    }

    return { ok: true };
  },

  applyMove(state, userId, move, ctx): ConnectionsRaceServerState {
    if (move.type === 'give_up') {
      const next: ConnectionsRaceServerState = {
        ...state,
        failedAtByUser: { ...state.failedAtByUser, [userId]: ctx.nowMs },
      };
      const allDone = next.playerOrder.every((uid) => isPlayerDone(next, uid));
      return allDone ? { ...next, phase: 'finished', finishedAtMs: ctx.nowMs } : next;
    }

    const normSet = new Set(move.words.map((w) => normalizeSpanish(w)));
    const key = normalizeKey(move.words);
    const prevKeys = state.pastGuessKeysByUser[userId] ?? [];

    if (prevKeys.includes(key)) {
      return {
        ...state,
        lastHintByUser: { ...state.lastHintByUser, [userId]: 'duplicate' },
      };
    }

    const solvedIds = state.solvedByUser[userId] ?? [];
    const unsolvedGroups = state.groups.filter((g) => !solvedIds.includes(g.id));
    const exactGroup = unsolvedGroups.find((g) =>
      g.items.every((w) => normSet.has(normalizeSpanish(w)))
    );

    const nextPastGuesses = {
      ...state.pastGuessesByUser,
      [userId]: [...(state.pastGuessesByUser[userId] ?? []), [...move.words]],
    };
    const nextPastKeys = {
      ...state.pastGuessKeysByUser,
      [userId]: [...prevKeys, key],
    };

    if (exactGroup) {
      const nextSolvedIds = [...solvedIds, exactGroup.id];
      const nextSolved = { ...state.solvedByUser, [userId]: nextSolvedIds };
      const wonNow = nextSolvedIds.length >= 4;
      const next: ConnectionsRaceServerState = {
        ...state,
        solvedByUser: nextSolved,
        pastGuessesByUser: nextPastGuesses,
        pastGuessKeysByUser: nextPastKeys,
        lastHintByUser: { ...state.lastHintByUser, [userId]: 'solved' },
        wonAtByUser: wonNow
          ? { ...state.wonAtByUser, [userId]: ctx.nowMs }
          : state.wonAtByUser,
      };
      const allDone = next.playerOrder.every((uid) => isPlayerDone(next, uid));
      return allDone ? { ...next, phase: 'finished', finishedAtMs: ctx.nowMs } : next;
    }

    let maxOverlap = 0;
    for (const g of unsolvedGroups) {
      const overlap = g.items.filter((w) => normSet.has(normalizeSpanish(w))).length;
      if (overlap > maxOverlap) maxOverlap = overlap;
    }

    const nextMistakes = (state.mistakesByUser[userId] ?? 0) + 1;
    const failedNow = nextMistakes >= state.config.maxMistakes;
    const hint: ConnectionsHint = maxOverlap === 3 ? 'one_away' : 'wrong';

    const next: ConnectionsRaceServerState = {
      ...state,
      mistakesByUser: { ...state.mistakesByUser, [userId]: nextMistakes },
      pastGuessesByUser: nextPastGuesses,
      pastGuessKeysByUser: nextPastKeys,
      lastHintByUser: { ...state.lastHintByUser, [userId]: hint },
      failedAtByUser: failedNow
        ? { ...state.failedAtByUser, [userId]: ctx.nowMs }
        : state.failedAtByUser,
    };

    const allDone = next.playerOrder.every((uid) => isPlayerDone(next, uid));
    return allDone ? { ...next, phase: 'finished', finishedAtMs: ctx.nowMs } : next;
  },

  resolveTimeout(state, ctx): ConnectionsRaceServerState | null {
    if (state.phase === 'finished' || state.config.timeLimitSec <= 0) return null;
    const deadlineAtMs = state.startedAtMs + state.config.timeLimitSec * 1000;
    if (ctx.nowMs < deadlineAtMs) return null;

    const failedAtByUser = { ...state.failedAtByUser };
    for (const uid of state.playerOrder) {
      if (!isPlayerDone(state, uid)) {
        failedAtByUser[uid] = deadlineAtMs;
      }
    }
    return {
      ...state,
      phase: 'finished',
      finishedAtMs: deadlineAtMs,
      failedAtByUser,
    };
  },

  onPlayerLeave(state, userId, ctx): ConnectionsRaceServerState {
    if (state.phase === 'finished' || !state.playerOrder.includes(userId)) return state;
    if (isPlayerDone(state, userId)) return state;
    const next: ConnectionsRaceServerState = {
      ...state,
      failedAtByUser: { ...state.failedAtByUser, [userId]: ctx.nowMs },
    };
    const allDone = next.playerOrder.every((uid) => isPlayerDone(next, uid));
    return allDone ? { ...next, phase: 'finished', finishedAtMs: ctx.nowMs } : next;
  },

  checkWinner(state): WinnerCheckResult | null {
    if (state.phase !== 'finished') return null;
    const ranked = rankPlayers(state);
    const best = ranked[0];
    const winnerIds = best
      ? ranked
          .filter(
            (p) =>
              p.won === best.won &&
              p.solvedCount === best.solvedCount &&
              p.score === best.score &&
              p.elapsedMs === best.elapsedMs
          )
          .map((p) => p.uid)
      : [];

    return {
      finished: true,
      winnerIds,
      placements: ranked.map((p, idx) => ({
        uid: p.uid,
        rank: idx + 1,
        score: p.score,
        ...(p.elapsedMs !== null ? { timeMs: p.elapsedMs } : {}),
        label: p.won
          ? `${p.solvedCount}/4 · ${p.score} pts (${formatShortTime(p.elapsedMs)})`
          : `${p.solvedCount}/4 · ${p.mistakes} fallos`,
      })),
      summary: best?.won
        ? `¡Reto completado en ${formatShortTime(best.elapsedMs)} (${best.score} pts)!`
        : 'Carrera finalizada.',
      reveal: {
        groups: state.groups.map((g) => ({
          title: g.title,
          difficulty: CONNECTIONS_DIFFICULTY_META[g.difficulty].label,
          items: g.items,
        })),
      },
    };
  },

  projectPublicState(state): ConnectionsRacePublicState {
    const progress: Record<string, ConnectionsPlayerProgress> = {};
    for (const uid of state.playerOrder) {
      progress[uid] = buildProgress(state, uid);
    }

    return {
      phase: state.phase,
      tiles: state.tiles,
      dailyLabel: state.dailyLabel,
      maxMistakes: state.config.maxMistakes,
      startedAtMs: state.startedAtMs,
      deadlineAtMs:
        state.config.timeLimitSec > 0
          ? state.startedAtMs + state.config.timeLimitSec * 1000
          : null,
      playerOrder: state.playerOrder,
      progress,
      revealedGroups: state.phase === 'finished' ? state.groups : null,
    };
  },

  projectPlayerSecret(state, userId): ConnectionsRacePlayerSecret | null {
    if (!state.playerOrder.includes(userId)) return null;
    const solvedIds = state.solvedByUser[userId] ?? [];
    const solvedGroups = solvedIds
      .map((id) => state.groups.find((g) => g.id === id))
      .filter((g): g is ConnectionsGroup => g !== undefined);

    return {
      solvedGroups,
      mistakes: state.mistakesByUser[userId] ?? 0,
      pastGuesses: state.pastGuessesByUser[userId] ?? [],
      lastHint: state.lastHintByUser[userId] ?? null,
      finished: isPlayerDone(state, userId),
    };
  },

  getTurnSummary(state): TurnSummary {
    const activePlayerIds =
      state.phase === 'finished'
        ? []
        : state.playerOrder.filter((uid) => !isPlayerDone(state, uid));
    const maxAttempts = Math.max(
      0,
      ...state.playerOrder.map((uid) => (state.pastGuessesByUser[uid] ?? []).length)
    );
    return {
      activePlayerIds,
      phase: state.phase,
      turnNumber: maxAttempts + 1,
      deadlineAtMs:
        state.config.timeLimitSec > 0
          ? state.startedAtMs + state.config.timeLimitSec * 1000
          : null,
    };
  },

  extractMatchResult(state, players, ctx): MatchResult | null {
    if (state.phase !== 'finished') return null;
    const ranked = rankPlayers(state);
    const top = ranked[0];
    const durationMs = Math.max(0, (state.finishedAtMs ?? ctx.nowMs) - state.startedAtMs);

    return {
      kind: 'competitive',
      gameType: 'connections-race',
      scoringCategory: 'puzzle_quiz',
      durationMs,
      placements: ranked.map((p, idx) => {
        const player = players.find((x) => x.uid === p.uid);
        const won = Boolean(
          top &&
            p.won === top.won &&
            p.solvedCount === top.solvedCount &&
            p.score === top.score &&
            p.elapsedMs === top.elapsedMs
        );
        return {
          uid: p.uid,
          isGuest: player?.isGuest ?? false,
          rank: idx + 1,
          won,
          score: p.score,
          ...(p.elapsedMs !== null ? { timeMs: p.elapsedMs } : {}),
          accuracy: p.solvedCount / 4,
        };
      }),
    };
  },
};
