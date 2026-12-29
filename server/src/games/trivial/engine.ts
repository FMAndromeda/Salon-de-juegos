import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  TRIVIAL_BOARD_MAP,
  TRIVIAL_CATEGORIES,
  TRIVIAL_CATEGORY_META,
  TRIVIAL_TEAM_IDS,
  TRIVIAL_TEAM_META,
  getReachableTrivialSpaces,
  normalizeSpanish,
  trivialManifest,
  TrivialConfigSchema,
  TrivialMoveSchema,
  type MatchResult,
  type RoomPlayer,
  type TrivialBoardPublicState,
  type TrivialBoardTeamState,
  type TrivialCategory,
  type TrivialConfig,
  type TrivialMove,
  type TrivialPlayerRoundResult,
  type TrivialPlayerSecret,
  type TrivialPublicState,
  type TrivialQuickQuizPublicState,
  type TrivialTeamId,
  type TurnSummary,
  type WinnerCheckResult,
} from '@salon/shared';
import type { EngineContext, GameEngine, ValidationResult } from '../engine.js';

interface StoredQuestion {
  prompt: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  category: TrivialCategory;
  categoryLabel: string;
  explanation: string | null;
}

type DeckMap = Record<
  TrivialCategory,
  {
    label: string;
    questions: Array<{
      prompt: string;
      options: [string, string, string, string];
      correctIndex: 0 | 1 | 2 | 3;
      explanation?: string;
    }>;
  }
>;

const decksPath = path.join(path.dirname(fileURLToPath(import.meta.url)), 'decks.json');
const DECKS = JSON.parse(fs.readFileSync(decksPath, 'utf8')) as DeckMap;

interface BoardTeamInternal {
  id: TrivialTeamId;
  name: string;
  color: string;
  memberIds: string[];
  turnCursor: number;
  position: string;
  wedges: TrivialCategory[];
  correctCount: number;
  wrongCount: number;
}

export interface TrivialBoardServerState {
  gameMode: 'board';
  phase: 'roll' | 'choose_destination' | 'choose_category' | 'question' | 'reveal' | 'finished';
  startedAtMs: number;
  finishedAtMs: number | null;
  config: TrivialConfig;
  packTitle: string;
  hostId: string | null;
  initialTeamCount: number;
  teams: BoardTeamInternal[];
  activeTeamIndex: number;
  categoryChooserTeamId: TrivialTeamId | null;
  categoryChooserUid: string | null;
  isFinalQuestion: boolean;
  isWedgeAttempt: boolean;
  diceRoll: number | null;
  validDestinations: string[];
  currentCategory: TrivialCategory | null;
  currentQuestion: StoredQuestion | null;
  questionStartedAtMs: number;
  deadlineAtMs: number | null;
  reveal: TrivialBoardPublicState['reveal'];
  lastAnswerCorrect: boolean;
  lastBanner: string | null;
  turnNumber: number;
  winnerTeamId: TrivialTeamId | null;
  decksByCategory: Record<TrivialCategory, StoredQuestion[]>;
  deckCursorByCategory: Record<TrivialCategory, number>;
}

export interface TrivialQuickQuizServerState {
  gameMode: 'quick_quiz';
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

export type TrivialServerState = TrivialBoardServerState | TrivialQuickQuizServerState;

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

function getActiveMemberUid(team: BoardTeamInternal | undefined): string | null {
  if (!team || team.memberIds.length === 0) return null;
  return team.memberIds[team.turnCursor % team.memberIds.length] ?? null;
}

function mapCustomCategory(raw: string | undefined): TrivialCategory | null {
  if (!raw) return null;
  const norm = normalizeSpanish(raw);
  if (norm.includes('geograf') || norm.includes('mapa') || norm.includes('pais')) return 'geografia';
  if (norm.includes('entret') || norm.includes('cine') || norm.includes('serie') || norm.includes('music')) return 'entretenimiento';
  if (norm.includes('histor')) return 'historia';
  if (norm.includes('arte') || norm.includes('literat') || norm.includes('libro') || norm.includes('pintur')) return 'arte_literatura';
  if (norm.includes('cienc') || norm.includes('natur') || norm.includes('tecno') || norm.includes('biolog')) return 'ciencia';
  if (norm.includes('deport') || norm.includes('pasatiemp') || norm.includes('juego')) return 'deportes';
  return null;
}

function buildBuiltinBuckets(rng: () => number): Record<TrivialCategory, StoredQuestion[]> {
  const result = {} as Record<TrivialCategory, StoredQuestion[]>;
  for (const cat of TRIVIAL_CATEGORIES) {
    const deck = DECKS[cat];
    result[cat] = shuffle(
      deck.questions.map((q) => ({
        prompt: q.prompt,
        options: q.options,
        correctIndex: q.correctIndex,
        category: cat,
        categoryLabel: deck.label,
        explanation: q.explanation ?? null,
      })),
      rng
    );
  }
  return result;
}

async function loadTrivialBuckets(
  config: TrivialConfig,
  ctx: EngineContext
): Promise<{ packTitle: string; buckets: Record<TrivialCategory, StoredQuestion[]> }> {
  const builtin = buildBuiltinBuckets(ctx.rng);

  if (config.packSource === 'custom' && config.customPackId && ctx.loadPack) {
    const customPack = await ctx.loadPack(config.customPackId);
    if (customPack && customPack.gameType === 'trivial' && customPack.items.length >= 3) {
      const customBuckets: Record<TrivialCategory, StoredQuestion[]> = {
        geografia: [],
        entretenimiento: [],
        historia: [],
        arte_literatura: [],
        ciencia: [],
        deportes: [],
      };
      let rrIdx = 0;
      for (const item of customPack.items) {
        const opts = (item.metadata?.options as string[] | undefined) ?? [];
        const correctIndex = Number(item.metadata?.correctIndex ?? 0);
        if (opts.length !== 4 || correctIndex < 0 || correctIndex > 3) continue;
        const mapped = mapCustomCategory(item.category) ?? TRIVIAL_CATEGORIES[rrIdx++ % 6]!;
        customBuckets[mapped].push({
          prompt: item.prompt,
          options: [opts[0]!, opts[1]!, opts[2]!, opts[3]!] as [string, string, string, string],
          correctIndex: correctIndex as 0 | 1 | 2 | 3,
          category: mapped,
          categoryLabel: item.category?.trim() || TRIVIAL_CATEGORY_META[mapped].label,
          explanation: (item.metadata?.explanation as string | undefined) ?? null,
        });
      }
      const totalCustom = TRIVIAL_CATEGORIES.reduce((acc, c) => acc + customBuckets[c].length, 0);
      if (totalCustom >= 3) {
        for (const cat of TRIVIAL_CATEGORIES) {
          customBuckets[cat] =
            customBuckets[cat].length > 0
              ? shuffle(customBuckets[cat], ctx.rng)
              : builtin[cat];
        }
        return { packTitle: customPack.title, buckets: customBuckets };
      }
    }
  }

  return { packTitle: 'Tablero Clásico del Salón', buckets: builtin };
}

function assignBoardTeams(players: RoomPlayer[], requestedTeamCount: number): BoardTeamInternal[] {
  const ordered = [...players].sort((a, b) => a.order - b.order);
  const count =
    ordered.length <= 1 ? 1 : Math.max(2, Math.min(4, Math.min(requestedTeamCount, ordered.length)));
  const activeIds = TRIVIAL_TEAM_IDS.slice(0, count);
  const membersMap = new Map<TrivialTeamId, string[]>();
  for (const id of activeIds) membersMap.set(id, []);

  const unassigned: RoomPlayer[] = [];
  for (const p of ordered) {
    if (p.teamId && activeIds.includes(p.teamId as TrivialTeamId)) {
      const list = membersMap.get(p.teamId as TrivialTeamId)!;
      if (list.length < 3) {
        list.push(p.uid);
        continue;
      }
    }
    unassigned.push(p);
  }

  for (const p of unassigned) {
    let targetId = activeIds[0]!;
    let smallest = Infinity;
    for (const id of activeIds) {
      const len = membersMap.get(id)!.length;
      if (len < 3 && len < smallest) {
        smallest = len;
        targetId = id;
      }
    }
    membersMap.get(targetId)!.push(p.uid);
  }

  return activeIds
    .map((id) => ({
      id,
      name: TRIVIAL_TEAM_META[id].name,
      color: TRIVIAL_TEAM_META[id].color,
      memberIds: membersMap.get(id)!,
      turnCursor: 0,
      position: 'hub',
      wedges: [] as TrivialCategory[],
      correctCount: 0,
      wrongCount: 0,
    }))
    .filter((t) => t.memberIds.length > 0);
}

function drawQuestion(
  state: TrivialBoardServerState,
  category: TrivialCategory,
  rng: () => number
): { question: StoredQuestion; decksByCategory: Record<TrivialCategory, StoredQuestion[]>; deckCursorByCategory: Record<TrivialCategory, number> } {
  const deck = state.decksByCategory[category];
  let cursor = state.deckCursorByCategory[category];
  let nextDeck = deck;

  if (cursor >= deck.length) {
    nextDeck = shuffle(deck, rng);
    cursor = 0;
  }

  const question = nextDeck[cursor]!;
  return {
    question,
    decksByCategory: {
      ...state.decksByCategory,
      [category]: nextDeck,
    },
    deckCursorByCategory: {
      ...state.deckCursorByCategory,
      [category]: cursor + 1,
    },
  };
}

function resolveBoardAnswer(
  state: TrivialBoardServerState,
  optionIndex: number | null,
  ctx: EngineContext
): TrivialBoardServerState {
  const q = state.currentQuestion!;
  const team = state.teams[state.activeTeamIndex]!;
  const correct = optionIndex !== null && optionIndex === q.correctIndex;

  let wedgeAwarded: TrivialCategory | null = null;
  let wonGame = false;
  let nextWedges = team.wedges;

  if (correct) {
    if (state.isFinalQuestion) {
      wonGame = true;
    } else if (
      state.isWedgeAttempt &&
      state.currentCategory &&
      !team.wedges.includes(state.currentCategory)
    ) {
      wedgeAwarded = state.currentCategory;
      nextWedges = [...team.wedges, state.currentCategory];
    }
  }

  const nextCursor = team.memberIds.length > 0 ? (team.turnCursor + 1) % team.memberIds.length : 0;
  const nextTeams = state.teams.map((t, idx) =>
    idx === state.activeTeamIndex
      ? {
          ...t,
          wedges: nextWedges,
          correctCount: t.correctCount + (correct ? 1 : 0),
          wrongCount: t.wrongCount + (correct ? 0 : 1),
          turnCursor: nextCursor,
        }
      : t
  );

  const nextActionLabel = wonGame
    ? 'Ver victoria final'
    : correct
      ? 'Seguir tirando (turno extra)'
      : 'Pasar al siguiente equipo';

  let lastBanner: string | null = null;
  if (wonGame) {
    lastBanner = `¡${team.name} conquista la pregunta final!`;
  } else if (wedgeAwarded) {
    lastBanner =
      nextWedges.length === 6
        ? `¡${team.name} consigue los 6 quesitos! Ahora volved al centro.`
        : `¡${team.name} gana el quesito de ${TRIVIAL_CATEGORY_META[wedgeAwarded].label}!`;
  } else if (correct) {
    lastBanner = `¡Acierto de ${team.name}! Conserváis el turno.`;
  } else {
    lastBanner = optionIndex === null ? `Tiempo agotado para ${team.name}.` : `Fallo de ${team.name}.`;
  }

  return {
    ...state,
    phase: 'reveal',
    teams: nextTeams,
    deadlineAtMs: null,
    lastAnswerCorrect: correct,
    winnerTeamId: wonGame ? team.id : state.winnerTeamId,
    lastBanner,
    reveal: {
      correctIndex: q.correctIndex,
      selectedOptionIndex: optionIndex,
      correct,
      explanation: q.explanation,
      wedgeAwarded,
      wonGame,
      nextActionLabel,
    },
  };
}

function buildBoardRankedTeams(state: TrivialBoardServerState) {
  return [...state.teams].sort((a, b) => {
    if (a.id === state.winnerTeamId) return -1;
    if (b.id === state.winnerTeamId) return 1;
    if (b.wedges.length !== a.wedges.length) return b.wedges.length - a.wedges.length;
    if (b.correctCount !== a.correctCount) return b.correctCount - a.correctCount;
    return a.wrongCount - b.wrongCount;
  });
}

function scoreQuickQuizRound(state: TrivialQuickQuizServerState): TrivialQuickQuizServerState {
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

function buildQuickQuizRanked(state: TrivialQuickQuizServerState) {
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

  async initState(
    players: RoomPlayer[],
    config: TrivialConfig,
    ctx: EngineContext
  ): Promise<TrivialServerState> {
    const ordered = [...players].sort((a, b) => a.order - b.order);

    if (config.gameMode === 'quick_quiz') {
      const playerOrder = ordered.map((p) => p.uid);
      const { packTitle, buckets } = await loadTrivialBuckets(config, ctx);
      let pool: StoredQuestion[] = [];
      let title = packTitle;

      if (config.packSource === 'custom') {
        for (const cat of TRIVIAL_CATEGORIES) pool.push(...buckets[cat]);
      } else if (config.builtinCategory === 'mixed') {
        title = 'Mixto del Salón';
        for (const cat of TRIVIAL_CATEGORIES) pool.push(...buckets[cat]);
      } else {
        title = DECKS[config.builtinCategory].label;
        pool = [...buckets[config.builtinCategory]];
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
        gameMode: 'quick_quiz',
        phase: 'question',
        startedAtMs: ctx.nowMs,
        finishedAtMs: null,
        config,
        packTitle: title,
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
    }

    // Modo tablero clásico con quesitos
    const { packTitle, buckets } = await loadTrivialBuckets(config, ctx);
    const teams = assignBoardTeams(ordered, config.teamCount);

    return {
      gameMode: 'board',
      phase: 'roll',
      startedAtMs: ctx.nowMs,
      finishedAtMs: null,
      config,
      packTitle,
      hostId: ordered[0]?.uid ?? null,
      initialTeamCount: teams.length,
      teams,
      activeTeamIndex: 0,
      categoryChooserTeamId: null,
      categoryChooserUid: null,
      isFinalQuestion: false,
      isWedgeAttempt: false,
      diceRoll: null,
      validDestinations: [],
      currentCategory: null,
      currentQuestion: null,
      questionStartedAtMs: ctx.nowMs,
      deadlineAtMs: null,
      reveal: null,
      lastAnswerCorrect: false,
      lastBanner: `Empieza ${teams[0]?.name ?? 'el equipo'}. ¡A por los 6 quesitos!`,
      turnNumber: 1,
      winnerTeamId: null,
      decksByCategory: buckets,
      deckCursorByCategory: {
        geografia: 0,
        entretenimiento: 0,
        historia: 0,
        arte_literatura: 0,
        ciencia: 0,
        deportes: 0,
      },
    };
  },

  validateMove(state, userId, move): ValidationResult {
    if (state.phase === 'finished') {
      return { ok: false, code: 'GAME_FINISHED', message: 'La partida ya terminó.' };
    }

    if (state.gameMode === 'quick_quiz') {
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
      if (move.type === 'next_question') {
        if (state.phase !== 'reveal') {
          return { ok: false, code: 'INVALID_PHASE', message: 'Aún no ha terminado la pregunta actual.' };
        }
        return { ok: true };
      }
      return { ok: false, code: 'INVALID_MOVE', message: 'Acción no válida en modo Quiz rápido.' };
    }

    // Board mode
    const activeTeam = state.teams[state.activeTeamIndex];
    const activeUid = getActiveMemberUid(activeTeam);

    if (move.type === 'roll_dice') {
      if (state.phase !== 'roll') {
        return { ok: false, code: 'INVALID_PHASE', message: 'Ahora no toca tirar el dado.' };
      }
      if (userId !== activeUid) {
        return { ok: false, code: 'NOT_YOUR_TURN', message: 'Es el turno de otro compañero.' };
      }
      return { ok: true };
    }

    if (move.type === 'choose_destination') {
      if (state.phase !== 'choose_destination') {
        return { ok: false, code: 'INVALID_PHASE', message: 'Primero debes tirar el dado.' };
      }
      if (userId !== activeUid) {
        return { ok: false, code: 'NOT_YOUR_TURN', message: 'Es el turno de otro compañero.' };
      }
      if (!state.validDestinations.includes(move.spaceId)) {
        return { ok: false, code: 'INVALID_DESTINATION', message: 'Esa casilla no es alcanzable con tu tirada.' };
      }
      return { ok: true };
    }

    if (move.type === 'choose_category') {
      if (state.phase !== 'choose_category') {
        return { ok: false, code: 'INVALID_PHASE', message: 'Ahora no toca elegir categoría.' };
      }
      if (userId !== state.categoryChooserUid) {
        return { ok: false, code: 'NOT_YOUR_TURN', message: 'No te toca elegir la categoría.' };
      }
      return { ok: true };
    }

    if (move.type === 'submit_answer') {
      if (state.phase !== 'question') {
        return { ok: false, code: 'INVALID_PHASE', message: 'No hay ninguna pregunta activa.' };
      }
      if (userId !== activeUid) {
        return { ok: false, code: 'NOT_YOUR_TURN', message: 'En este turno responde tu compañero designado.' };
      }
      return { ok: true };
    }

    if (move.type === 'continue_turn') {
      if (state.phase !== 'reveal') {
        return { ok: false, code: 'INVALID_PHASE', message: 'Aún no se ha resuelto la pregunta.' };
      }
      if (userId !== activeUid && userId !== state.hostId) {
        return { ok: false, code: 'NOT_YOUR_TURN', message: 'Solo el jugador activo o el anfitrión pueden continuar.' };
      }
      return { ok: true };
    }

    return { ok: false, code: 'INVALID_MOVE', message: 'Acción no válida en modo Tablero.' };
  },

  applyMove(state, userId, move, ctx): TrivialServerState {
    if (state.gameMode === 'quick_quiz') {
      if (move.type === 'submit_answer') {
        const responseMs = Math.max(
          0,
          Math.min(ctx.nowMs - state.questionStartedAtMs, state.config.secondsPerQuestion * 1000)
        );
        const updated: TrivialQuickQuizServerState = {
          ...state,
          answers: {
            ...state.answers,
            [userId]: { optionIndex: move.optionIndex, responseMs },
          },
        };
        const allAnswered = updated.playerOrder.every((uid) => uid in updated.answers);
        return allAnswered ? scoreQuickQuizRound(updated) : updated;
      }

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
    }

    // Board mode
    const activeTeam = state.teams[state.activeTeamIndex]!;

    if (move.type === 'roll_dice') {
      const diceRoll = Math.floor(ctx.rng() * 6) + 1;
      const validDestinations = getReachableTrivialSpaces(activeTeam.position, diceRoll);
      return {
        ...state,
        phase: 'choose_destination',
        diceRoll,
        validDestinations,
        reveal: null,
        lastBanner: `${activeTeam.name} saca un ${diceRoll}.`,
      };
    }

    if (move.type === 'choose_destination') {
      const space = TRIVIAL_BOARD_MAP.get(move.spaceId)!;
      const nextTeams = state.teams.map((t, idx) =>
        idx === state.activeTeamIndex ? { ...t, position: space.id } : t
      );

      if (space.kind === 'roll_again') {
        const nextCursor =
          activeTeam.memberIds.length > 0
            ? (activeTeam.turnCursor + 1) % activeTeam.memberIds.length
            : 0;
        const rotatedTeams = nextTeams.map((t, idx) =>
          idx === state.activeTeamIndex ? { ...t, turnCursor: nextCursor } : t
        );
        return {
          ...state,
          teams: rotatedTeams,
          phase: 'roll',
          diceRoll: null,
          validDestinations: [],
          currentCategory: null,
          currentQuestion: null,
          isFinalQuestion: false,
          isWedgeAttempt: false,
          deadlineAtMs: null,
          lastBanner: `¡Casilla Vuelve a tirar! Repite ${activeTeam.name}.`,
        };
      }

      if (space.kind === 'hub') {
        const isFinal = activeTeam.wedges.length >= 6;
        if (isFinal) {
          const rivalIdx =
            state.teams.length > 1
              ? (state.activeTeamIndex + 1) % state.teams.length
              : state.activeTeamIndex;
          const rivalTeam = nextTeams[rivalIdx]!;
          const chooserUid = getActiveMemberUid(rivalTeam);
          return {
            ...state,
            teams: nextTeams,
            phase: 'choose_category',
            validDestinations: [],
            isFinalQuestion: true,
            isWedgeAttempt: false,
            categoryChooserTeamId: rivalTeam.id,
            categoryChooserUid: chooserUid,
            deadlineAtMs: ctx.nowMs + 20_000,
            lastBanner:
              rivalTeam.id === activeTeam.id
                ? '¡Pregunta final en el centro! Elige categoría.'
                : `¡Pregunta final para ${activeTeam.name}! Elige categoría ${rivalTeam.name}.`,
          };
        }

        const chooserUid = getActiveMemberUid(nextTeams[state.activeTeamIndex]);
        return {
          ...state,
          teams: nextTeams,
          phase: 'choose_category',
          validDestinations: [],
          isFinalQuestion: false,
          isWedgeAttempt: false,
          categoryChooserTeamId: activeTeam.id,
          categoryChooserUid: chooserUid,
          deadlineAtMs: ctx.nowMs + 20_000,
          lastBanner: `Centro: ${activeTeam.name} elige categoría.`,
        };
      }

      const category = space.category!;
      const drawn = drawQuestion({ ...state, teams: nextTeams }, category, ctx.rng);
      const isWedgeAttempt = space.kind === 'wedge' && !activeTeam.wedges.includes(category);
      return {
        ...state,
        teams: nextTeams,
        decksByCategory: drawn.decksByCategory,
        deckCursorByCategory: drawn.deckCursorByCategory,
        phase: 'question',
        validDestinations: [],
        categoryChooserTeamId: null,
        categoryChooserUid: null,
        isFinalQuestion: false,
        isWedgeAttempt,
        currentCategory: category,
        currentQuestion: drawn.question,
        questionStartedAtMs: ctx.nowMs,
        deadlineAtMs: ctx.nowMs + state.config.secondsPerQuestion * 1000,
        reveal: null,
        lastBanner: isWedgeAttempt
          ? `¡Quesito de ${TRIVIAL_CATEGORY_META[category].label} en juego!`
          : null,
      };
    }

    if (move.type === 'choose_category') {
      const drawn = drawQuestion(state, move.category, ctx.rng);
      return {
        ...state,
        decksByCategory: drawn.decksByCategory,
        deckCursorByCategory: drawn.deckCursorByCategory,
        phase: 'question',
        currentCategory: move.category,
        currentQuestion: drawn.question,
        questionStartedAtMs: ctx.nowMs,
        deadlineAtMs: ctx.nowMs + state.config.secondsPerQuestion * 1000,
        reveal: null,
        lastBanner: state.isFinalQuestion
          ? `¡Pregunta final de ${TRIVIAL_CATEGORY_META[move.category].label}!`
          : `Categoría elegida: ${TRIVIAL_CATEGORY_META[move.category].label}.`,
      };
    }

    if (move.type === 'submit_answer') {
      return resolveBoardAnswer(state, move.optionIndex, ctx);
    }

    // continue_turn
    if (state.reveal?.wonGame) {
      return {
        ...state,
        phase: 'finished',
        finishedAtMs: ctx.nowMs,
        deadlineAtMs: null,
      };
    }

    const nextTeamIndex = state.lastAnswerCorrect
      ? state.activeTeamIndex
      : (state.activeTeamIndex + 1) % state.teams.length;

    return {
      ...state,
      phase: 'roll',
      activeTeamIndex: nextTeamIndex,
      categoryChooserTeamId: null,
      categoryChooserUid: null,
      isFinalQuestion: false,
      isWedgeAttempt: false,
      diceRoll: null,
      validDestinations: [],
      currentCategory: null,
      currentQuestion: null,
      deadlineAtMs: null,
      reveal: null,
      turnNumber: state.lastAnswerCorrect ? state.turnNumber : state.turnNumber + 1,
      lastBanner: `Turno de ${state.teams[nextTeamIndex]?.name ?? 'el equipo'}.`,
    };
  },

  resolveTimeout(state, ctx): TrivialServerState | null {
    if (state.gameMode === 'quick_quiz') {
      if (state.phase !== 'question') return null;
      if (ctx.nowMs < state.deadlineAtMs) return null;
      return scoreQuickQuizRound(state);
    }

    // Board mode
    if (state.deadlineAtMs === null || ctx.nowMs < state.deadlineAtMs) return null;

    if (state.phase === 'question') {
      return resolveBoardAnswer(state, null, ctx);
    }

    if (state.phase === 'choose_category') {
      const activeTeam = state.teams[state.activeTeamIndex]!;
      const missing = TRIVIAL_CATEGORIES.filter((c) => !activeTeam.wedges.includes(c));
      const pool = missing.length > 0 ? missing : [...TRIVIAL_CATEGORIES];
      const autoCat = pool[Math.floor(ctx.rng() * pool.length)] ?? 'geografia';
      const drawn = drawQuestion(state, autoCat, ctx.rng);
      return {
        ...state,
        decksByCategory: drawn.decksByCategory,
        deckCursorByCategory: drawn.deckCursorByCategory,
        phase: 'question',
        currentCategory: autoCat,
        currentQuestion: drawn.question,
        questionStartedAtMs: ctx.nowMs,
        deadlineAtMs: ctx.nowMs + state.config.secondsPerQuestion * 1000,
        lastBanner: `Categoría automática: ${TRIVIAL_CATEGORY_META[autoCat].label}.`,
      };
    }

    return null;
  },

  checkWinner(state): WinnerCheckResult | null {
    if (state.phase !== 'finished') return null;

    if (state.gameMode === 'quick_quiz') {
      const ranked = buildQuickQuizRanked(state);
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
    }

    const rankedTeams = buildBoardRankedTeams(state);
    const winningTeam = rankedTeams[0];
    const placements: NonNullable<WinnerCheckResult['placements']> = [];
    rankedTeams.forEach((team, tIdx) => {
      for (const uid of team.memberIds) {
        placements.push({
          uid,
          rank: tIdx + 1,
          score: team.wedges.length * 100 + team.correctCount * 10,
          label: `${team.name} · ${team.wedges.length}/6 quesitos · ${team.correctCount} ac.`,
        });
      }
    });

    return {
      finished: true,
      winnerIds: winningTeam ? [...winningTeam.memberIds] : [],
      placements,
      summary: winningTeam
        ? `¡Gana ${winningTeam.name} con ${winningTeam.wedges.length}/6 quesitos!`
        : 'Partida finalizada.',
    };
  },

  projectPublicState(state): TrivialPublicState {
    if (state.gameMode === 'quick_quiz') {
      const q = state.questions[state.currentIndex];
      const out: TrivialQuickQuizPublicState = {
        gameMode: 'quick_quiz',
        phase: state.phase,
        packTitle: state.packTitle,
        currentIndex: state.currentIndex,
        totalQuestions: state.questions.length,
        question:
          state.phase !== 'finished' && q
            ? { prompt: q.prompt, options: q.options, category: q.categoryLabel }
            : null,
        questionStartedAtMs: state.questionStartedAtMs,
        deadlineAtMs: state.phase === 'question' ? state.deadlineAtMs : null,
        answeredIds: Object.keys(state.answers),
        scores: state.scores,
        streaks: state.streaks,
        correctCounts: state.correctCounts,
        reveal: state.phase === 'reveal' ? state.lastReveal : null,
      };
      return out;
    }

    const activeTeam = state.teams[state.activeTeamIndex]!;
    const projectedTeams: TrivialBoardTeamState[] = state.teams.map((t) => ({
      id: t.id,
      name: t.name,
      color: t.color,
      memberIds: t.memberIds,
      turnCursor: t.turnCursor,
      activePlayerUid: getActiveMemberUid(t),
      position: t.position,
      wedges: t.wedges,
      correctCount: t.correctCount,
      wrongCount: t.wrongCount,
    }));

    const out: TrivialBoardPublicState = {
      gameMode: 'board',
      phase: state.phase,
      packTitle: state.packTitle,
      teams: projectedTeams,
      activeTeamIndex: state.activeTeamIndex,
      activeTeamId: activeTeam.id,
      activePlayerUid: getActiveMemberUid(activeTeam),
      categoryChooserUid: state.categoryChooserUid,
      categoryChooserTeamId: state.categoryChooserTeamId,
      isFinalQuestion: state.isFinalQuestion,
      isWedgeAttempt: state.isWedgeAttempt,
      diceRoll: state.diceRoll,
      validDestinations: state.validDestinations,
      currentCategory: state.currentCategory,
      question:
        (state.phase === 'question' || state.phase === 'reveal') && state.currentQuestion
          ? {
              prompt: state.currentQuestion.prompt,
              options: state.currentQuestion.options,
              category: state.currentQuestion.category,
              categoryLabel: state.currentQuestion.categoryLabel,
            }
          : null,
      questionStartedAtMs: state.questionStartedAtMs,
      deadlineAtMs: state.deadlineAtMs,
      reveal: state.phase === 'reveal' ? state.reveal : null,
      lastBanner: state.lastBanner,
      turnNumber: state.turnNumber,
      winnerTeamId: state.winnerTeamId,
    };
    return out;
  },

  projectPlayerSecret(state, userId): TrivialPlayerSecret | null {
    if (state.gameMode === 'quick_quiz') {
      if (!state.playerOrder.includes(userId)) return null;
      return {
        selectedOptionIndex: state.answers[userId]?.optionIndex ?? null,
      };
    }
    const inAnyTeam = state.teams.some((t) => t.memberIds.includes(userId));
    if (!inAnyTeam) return null;
    return {
      selectedOptionIndex:
        state.phase === 'reveal' ? (state.reveal?.selectedOptionIndex ?? null) : null,
    };
  },

  getTurnSummary(state): TurnSummary {
    if (state.phase === 'finished') {
      return {
        activePlayerIds: [],
        phase: 'finished',
        turnNumber: state.gameMode === 'quick_quiz' ? state.questions.length : state.turnNumber,
        deadlineAtMs: null,
      };
    }

    if (state.gameMode === 'quick_quiz') {
      if (state.phase === 'reveal') {
        return {
          activePlayerIds: state.playerOrder,
          phase: 'reveal',
          turnNumber: state.currentIndex + 1,
          deadlineAtMs: null,
        };
      }
      return {
        activePlayerIds: state.playerOrder.filter((uid) => !(uid in state.answers)),
        phase: 'question',
        turnNumber: state.currentIndex + 1,
        deadlineAtMs: state.deadlineAtMs,
      };
    }

    const activeUid =
      state.phase === 'choose_category'
        ? state.categoryChooserUid
        : getActiveMemberUid(state.teams[state.activeTeamIndex]);
    return {
      activePlayerIds: activeUid ? [activeUid] : [],
      phase: state.phase,
      turnNumber: state.turnNumber,
      deadlineAtMs: state.deadlineAtMs,
    };
  },

  extractMatchResult(state, players, ctx): MatchResult | null {
    if (state.phase !== 'finished') return null;

    if (state.gameMode === 'quick_quiz') {
      const ranked = buildQuickQuizRanked(state);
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
    }

    const rankedTeams = buildBoardRankedTeams(state);
    const teamRankMap = new Map<string, { rank: number; won: boolean; score: number; accuracy: number }>();
    rankedTeams.forEach((team, idx) => {
      const totalQ = team.correctCount + team.wrongCount;
      for (const uid of team.memberIds) {
        teamRankMap.set(uid, {
          rank: idx + 1,
          won: team.id === state.winnerTeamId || (state.winnerTeamId === null && idx === 0),
          score: team.wedges.length * 100 + team.correctCount * 10,
          accuracy: totalQ > 0 ? team.correctCount / totalQ : 0,
        });
      }
    });

    return {
      kind: 'competitive',
      gameType: 'trivial',
      scoringCategory: 'puzzle_quiz',
      durationMs: Math.max(0, (state.finishedAtMs ?? ctx.nowMs) - state.startedAtMs),
      placements: players.map((p) => {
        const entry = teamRankMap.get(p.uid);
        return {
          uid: p.uid,
          isGuest: p.isGuest,
          rank: entry?.rank ?? rankedTeams.length,
          won: Boolean(entry?.won),
          score: entry?.score ?? 0,
          accuracy: entry?.accuracy ?? 0,
        };
      }),
    };
  },

  onPlayerLeave(state, userId, ctx): TrivialServerState {
    if (state.phase === 'finished') return state;

    if (state.gameMode === 'quick_quiz') {
      const playerOrder = state.playerOrder.filter((uid) => uid !== userId);
      if (playerOrder.length === 0) {
        return { ...state, playerOrder, phase: 'finished', finishedAtMs: ctx.nowMs };
      }
      const updated: TrivialQuickQuizServerState = { ...state, playerOrder };
      if (updated.phase === 'question' && playerOrder.every((uid) => uid in updated.answers)) {
        return scoreQuickQuizRound(updated);
      }
      return updated;
    }

    // Board mode
    const nextTeams = state.teams
      .map((t) => {
        const filtered = t.memberIds.filter((uid) => uid !== userId);
        return {
          ...t,
          memberIds: filtered,
          turnCursor: filtered.length > 0 ? t.turnCursor % filtered.length : 0,
        };
      })
      .filter((t) => t.memberIds.length > 0);

    if (nextTeams.length === 0) {
      return { ...state, phase: 'finished', finishedAtMs: ctx.nowMs, deadlineAtMs: null };
    }
    if (state.initialTeamCount >= 2 && nextTeams.length === 1) {
      return {
        ...state,
        teams: nextTeams,
        activeTeamIndex: 0,
        winnerTeamId: nextTeams[0]!.id,
        phase: 'finished',
        finishedAtMs: ctx.nowMs,
        deadlineAtMs: null,
        lastBanner: `¡Gana ${nextTeams[0]!.name} por abandono del resto de equipos!`,
      };
    }

    const nextActiveTeamIndex = state.activeTeamIndex % nextTeams.length;
    const nextChooserUid =
      state.categoryChooserUid === userId
        ? getActiveMemberUid(nextTeams.find((t) => t.id === state.categoryChooserTeamId) ?? nextTeams[0])
        : state.categoryChooserUid;

    return {
      ...state,
      teams: nextTeams,
      activeTeamIndex: nextActiveTeamIndex,
      categoryChooserUid: nextChooserUid,
    };
  },
};
