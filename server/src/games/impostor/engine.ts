import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  fuzzyMatchSpanish,
  impostorManifest,
  ImpostorConfigSchema,
  ImpostorMoveSchema,
  type ImpostorCategory,
  type ImpostorClue,
  type ImpostorConfig,
  type ImpostorMove,
  type ImpostorPlayerSecret,
  type ImpostorPublicState,
  type ImpostorVoteSummary,
  type MatchResult,
  type RoomPlayer,
  type TurnSummary,
  type WinnerCheckResult,
} from '@salon/shared';
import type { EngineContext, GameEngine, ValidationResult } from '../engine.js';

interface DeckWordItem {
  word: string;
  aliases?: string[];
}

type DeckMap = Record<Exclude<ImpostorCategory, 'random'>, { label: string; items: DeckWordItem[] }>;

const decksPath = path.join(path.dirname(fileURLToPath(import.meta.url)), 'decks.json');
const DECKS = JSON.parse(fs.readFileSync(decksPath, 'utf8')) as DeckMap;
const DECK_KEYS = Object.keys(DECKS) as Array<Exclude<ImpostorCategory, 'random'>>;

export interface ImpostorServerState {
  phase: 'clues' | 'voting' | 'last_chance' | 'finished';
  startedAtMs: number;
  finishedAtMs: number | null;
  round: number;
  config: ImpostorConfig;
  playerOrder: string[];
  turnOrder: string[];
  currentTurnIndex: number;
  aliveIds: string[];
  eliminatedIds: string[];
  impostorIds: string[];
  activeImpostorIds: string[];
  categoryKey: Exclude<ImpostorCategory, 'random'>;
  categoryLabel: string;
  word: string;
  aliases: string[];
  clues: ImpostorClue[];
  votes: Record<string, string>;
  lastVoteResult: ImpostorVoteSummary | null;
  lastChanceImpostorUid: string | null;
  lastChanceGuess: { guess: string; correct: boolean } | null;
  winnerSide: 'crew' | 'impostors' | null;
  winnerReason: string | null;
  /** Anfitrión capturado para permisos de voz (avanzar turno / abrir votación) */
  hostId: string | null;
  hostOverrideId?: string;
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

function pickCategory(configCat: ImpostorCategory, rng: () => number): Exclude<ImpostorCategory, 'random'> {
  if (configCat !== 'random' && DECKS[configCat]) return configCat;
  const idx = Math.floor(rng() * DECK_KEYS.length);
  return DECK_KEYS[idx] ?? 'lugares';
}

function effectiveImpostorCount(playerCount: number, requested: 1 | 2): number {
  if (requested === 2 && playerCount >= 6) return 2;
  return 1;
}

function buildAliveOrder(state: ImpostorServerState): string[] {
  const aliveSet = new Set(state.aliveIds);
  return state.turnOrder.filter((uid) => aliveSet.has(uid));
}

function finishState(
  state: ImpostorServerState,
  winnerSide: 'crew' | 'impostors',
  reason: string,
  nowMs: number
): ImpostorServerState {
  return {
    ...state,
    phase: 'finished',
    winnerSide,
    winnerReason: reason,
    finishedAtMs: nowMs,
    lastChanceImpostorUid: null,
  };
}

function startNextClueRound(state: ImpostorServerState): ImpostorServerState {
  const aliveOrder = buildAliveOrder(state);
  return {
    ...state,
    phase: 'clues',
    round: state.round + 1,
    turnOrder: aliveOrder,
    currentTurnIndex: 0,
    votes: {},
  };
}

function resolveVotes(state: ImpostorServerState, nowMs: number): ImpostorServerState {
  const tally: Record<string, number> = {};
  for (const choice of Object.values(state.votes)) {
    tally[choice] = (tally[choice] ?? 0) + 1;
  }

  let topKey: string | null = null;
  let topCount = 0;
  let isTie = false;

  for (const [key, count] of Object.entries(tally)) {
    if (count > topCount) {
      topKey = key;
      topCount = count;
      isTie = false;
    } else if (count === topCount && count > 0) {
      isTie = true;
    }
  }

  const skipped = topKey === 'skip' || topKey === null;
  const voteSummaryBase = {
    round: state.round,
    votes: { ...state.votes },
    tally,
  };

  if (isTie || skipped || topKey === null) {
    const nextWithSummary: ImpostorServerState = {
      ...state,
      lastVoteResult: {
        ...voteSummaryBase,
        eliminatedUid: null,
        wasImpostor: false,
        isTie,
        skipped: skipped && !isTie,
      },
    };
    if (state.config.eliminationMode === 'single_vote') {
      return finishState(
        nextWithSummary,
        'impostors',
        isTie
          ? 'Empate en la votación única: el impostor se sale con la suya.'
          : 'El grupo decidió no acusar a nadie: ganan los impostores.',
        nowMs
      );
    }
    return startNextClueRound(nextWithSummary);
  }

  const eliminatedUid = topKey;
  const wasImpostor = state.activeImpostorIds.includes(eliminatedUid);
  const aliveIds = state.aliveIds.filter((uid) => uid !== eliminatedUid);
  const eliminatedIds = [...state.eliminatedIds, eliminatedUid];
  const activeImpostorIds = state.activeImpostorIds.filter((uid) => uid !== eliminatedUid);

  const updated: ImpostorServerState = {
    ...state,
    aliveIds,
    eliminatedIds,
    activeImpostorIds,
    lastVoteResult: {
      ...voteSummaryBase,
      eliminatedUid,
      wasImpostor,
      isTie: false,
      skipped: false,
    },
  };

  // Si ya no quedan impostores activos
  if (activeImpostorIds.length === 0) {
    if (state.config.allowLastChanceGuess) {
      return {
        ...updated,
        phase: 'last_chance',
        lastChanceImpostorUid: eliminatedUid,
        votes: {},
      };
    }
    return finishState(
      updated,
      'crew',
      '¡Impostor descubierto! El grupo gana la partida.',
      nowMs
    );
  }

  // Quedan impostores activos
  const aliveCrewCount = aliveIds.length - activeImpostorIds.length;
  if (state.config.eliminationMode === 'single_vote') {
    return finishState(
      updated,
      'impostors',
      wasImpostor
        ? 'Cazasteis a uno, pero aún quedaba otro impostor en pie.'
        : 'Expulsasteis a un inocente en la votación final: ganan los impostores.',
      nowMs
    );
  }

  if (aliveCrewCount <= activeImpostorIds.length) {
    return finishState(
      updated,
      'impostors',
      'Los impostores igualan en número al grupo y toman el control.',
      nowMs
    );
  }

  return startNextClueRound(updated);
}

export const impostorEngine: GameEngine<
  ImpostorConfig,
  ImpostorServerState,
  ImpostorPublicState,
  ImpostorPlayerSecret,
  ImpostorMove
> = {
  manifest: impostorManifest,

  parseConfig(rawConfig: unknown): ImpostorConfig {
    return ImpostorConfigSchema.parse(rawConfig ?? {});
  },

  parseMove(rawMove: unknown): ImpostorMove {
    return ImpostorMoveSchema.parse(rawMove);
  },

  async initState(
    players: RoomPlayer[],
    config: ImpostorConfig,
    ctx: EngineContext
  ): Promise<ImpostorServerState> {
    const orderedPlayers = [...players].sort((a, b) => a.order - b.order);
    const playerOrder = orderedPlayers.map((p) => p.uid);
    const shuffledForTurn = shuffle(playerOrder, ctx.rng);

    const impostorTotal = effectiveImpostorCount(playerOrder.length, config.impostorCount);
    const impostorIds = shuffle(playerOrder, ctx.rng).slice(0, impostorTotal);

    let categoryKey: Exclude<ImpostorCategory, 'random'> = 'lugares';
    let categoryLabel = '';
    let word = '';
    let aliases: string[] = [];

    if (config.packSource === 'custom' && config.customPackId && ctx.loadPack) {
      const pack = await ctx.loadPack(config.customPackId);
      if (pack && pack.gameType === 'impostor' && pack.items.length >= 1) {
        const itemIdx = Math.floor(ctx.rng() * pack.items.length);
        const picked = pack.items[itemIdx] ?? pack.items[0]!;
        categoryKey = 'lugares';
        categoryLabel = picked.category?.trim() || pack.title;
        word = picked.prompt;
        aliases = picked.aliases ?? [];
      }
    }

    if (!word) {
      categoryKey = pickCategory(config.category, ctx.rng);
      const deck = DECKS[categoryKey];
      const itemIdx = Math.floor(ctx.rng() * deck.items.length);
      const picked = deck.items[itemIdx] ?? { word: 'Aeropuerto' };
      categoryLabel = deck.label;
      word = picked.word;
      aliases = picked.aliases ?? [];
    }

    return {
      phase: 'clues',
      startedAtMs: ctx.nowMs,
      finishedAtMs: null,
      round: 1,
      config: { ...config, impostorCount: impostorTotal as 1 | 2 },
      playerOrder,
      turnOrder: shuffledForTurn,
      currentTurnIndex: 0,
      aliveIds: [...playerOrder],
      eliminatedIds: [],
      impostorIds,
      activeImpostorIds: [...impostorIds],
      categoryKey,
      categoryLabel,
      word,
      aliases,
      clues: [],
      votes: {},
      lastVoteResult: null,
      lastChanceImpostorUid: null,
      lastChanceGuess: null,
      winnerSide: null,
      winnerReason: null,
      hostId: orderedPlayers[0]?.uid ?? null,
    };
  },

  validateMove(state, userId, move): ValidationResult {
    if (state.phase === 'finished') {
      return { ok: false, code: 'GAME_FINISHED', message: 'La partida ya ha terminado.' };
    }
    if (!state.playerOrder.includes(userId)) {
      return { ok: false, code: 'NOT_PLAYER', message: 'No participas en esta partida.' };
    }

    const activeUid = state.turnOrder[state.currentTurnIndex] ?? null;

    switch (move.type) {
      case 'submit_clue': {
        if (state.phase !== 'clues' || state.config.clueMode !== 'text') {
          return { ok: false, code: 'INVALID_PHASE', message: 'Ahora no se envían pistas escritas.' };
        }
        if (!state.aliveIds.includes(userId)) {
          return { ok: false, code: 'ELIMINATED', message: 'Has sido eliminado de esta ronda.' };
        }
        if (activeUid !== userId) {
          return { ok: false, code: 'NOT_YOUR_TURN', message: 'Espera a tu turno para dar la pista.' };
        }
        return { ok: true };
      }

      case 'advance_turn': {
        if (state.phase !== 'clues' || state.config.clueMode !== 'voice') {
          return { ok: false, code: 'INVALID_PHASE', message: 'Solo disponible durante el turno por voz.' };
        }
        if (!state.aliveIds.includes(userId)) {
          return { ok: false, code: 'ELIMINATED', message: 'No puedes avanzar turno estando eliminado.' };
        }
        if (activeUid !== userId && state.hostId !== userId) {
          return {
            ok: false,
            code: 'NOT_ALLOWED',
            message: 'Solo quien habla o el anfitrión pueden pasar turno.',
          };
        }
        return { ok: true };
      }

      case 'start_voting': {
        if (state.phase !== 'clues') {
          return { ok: false, code: 'INVALID_PHASE', message: 'La votación ya está en curso.' };
        }
        if (!state.aliveIds.includes(userId)) {
          return { ok: false, code: 'ELIMINATED', message: 'Solo jugadores activos pueden iniciar votación.' };
        }
        if (state.config.clueMode === 'text' && state.clues.filter((c) => c.round === state.round).length === 0) {
          return { ok: false, code: 'NEED_CLUES', message: 'Dad al menos una pista antes de votar.' };
        }
        return { ok: true };
      }

      case 'cast_vote': {
        if (state.phase !== 'voting') {
          return { ok: false, code: 'INVALID_PHASE', message: 'La votación no está abierta todavía.' };
        }
        if (!state.aliveIds.includes(userId)) {
          return { ok: false, code: 'ELIMINATED', message: 'Los jugadores eliminados no pueden votar.' };
        }
        if (move.targetUid !== 'skip' && !state.aliveIds.includes(move.targetUid)) {
          return { ok: false, code: 'INVALID_TARGET', message: 'Ese jugador ya no está en la ronda.' };
        }
        if (move.targetUid === userId) {
          return { ok: false, code: 'SELF_VOTE', message: 'No puedes votarte a ti mismo.' };
        }
        return { ok: true };
      }

      case 'impostor_guess':
      case 'skip_last_chance': {
        if (state.phase !== 'last_chance') {
          return { ok: false, code: 'INVALID_PHASE', message: 'No hay última oportunidad activa.' };
        }
        if (state.lastChanceImpostorUid !== userId) {
          return { ok: false, code: 'NOT_IMPOSTOR', message: 'Solo el impostor descubierto puede responder.' };
        }
        return { ok: true };
      }
    }
  },

  applyMove(state, userId, move, ctx): ImpostorServerState {
    switch (move.type) {
      case 'submit_clue': {
        const nextClues = [
          ...state.clues,
          { round: state.round, uid: userId, text: move.text, submittedAtMs: ctx.nowMs },
        ];
        const nextIndex = state.currentTurnIndex + 1;
        if (nextIndex >= state.turnOrder.length) {
          return {
            ...state,
            clues: nextClues,
            phase: 'voting',
            currentTurnIndex: 0,
            votes: {},
          };
        }
        return {
          ...state,
          clues: nextClues,
          currentTurnIndex: nextIndex,
        };
      }

      case 'advance_turn': {
        const nextIndex = state.currentTurnIndex + 1;
        if (nextIndex >= state.turnOrder.length) {
          return {
            ...state,
            phase: 'voting',
            currentTurnIndex: 0,
            votes: {},
          };
        }
        return {
          ...state,
          currentTurnIndex: nextIndex,
        };
      }

      case 'start_voting': {
        return {
          ...state,
          phase: 'voting',
          votes: {},
        };
      }

      case 'cast_vote': {
        const nextVotes = { ...state.votes, [userId]: move.targetUid };
        const updated = { ...state, votes: nextVotes };
        const allVoted = state.aliveIds.every((uid) => uid in nextVotes);
        if (!allVoted) return updated;
        return resolveVotes(updated, ctx.nowMs);
      }

      case 'impostor_guess': {
        const correct = fuzzyMatchSpanish(move.guess, state.word, state.aliases);
        const withGuess: ImpostorServerState = {
          ...state,
          lastChanceGuess: { guess: move.guess, correct },
        };
        return finishState(
          withGuess,
          correct ? 'impostors' : 'crew',
          correct
            ? `¡Robo épico! El impostor acertó la palabra ("${state.word}") y gana la partida.`
            : `El impostor falló con "${move.guess}". ¡Victoria para el grupo!`,
          ctx.nowMs
        );
      }

      case 'skip_last_chance': {
        return finishState(
          {
            ...state,
            lastChanceGuess: { guess: '—', correct: false },
          },
          'crew',
          'El impostor se rindió. ¡Victoria para el grupo!',
          ctx.nowMs
        );
      }
    }
  },

  checkWinner(state): WinnerCheckResult | null {
    if (state.phase !== 'finished' || !state.winnerSide) {
      return null;
    }

    const impostorSet = new Set(state.impostorIds);
    const winnerIds =
      state.winnerSide === 'impostors'
        ? [...state.impostorIds]
        : state.playerOrder.filter((uid) => !impostorSet.has(uid));

    const placements = state.playerOrder.map((uid) => {
      const isImp = impostorSet.has(uid);
      const won = state.winnerSide === 'impostors' ? isImp : !isImp;
      return {
        uid,
        rank: won ? 1 : 2,
        label: isImp ? 'Impostor' : 'Inocente',
      };
    });

    return {
      finished: true,
      winnerIds,
      placements,
      summary: state.winnerReason ?? 'Partida finalizada.',
      reveal: {
        word: state.word,
        categoryLabel: state.categoryLabel,
        impostorIds: state.impostorIds,
        lastChanceGuess: state.lastChanceGuess,
      },
    };
  },

  projectPublicState(state): ImpostorPublicState {
    const isFinished = state.phase === 'finished';
    return {
      phase: state.phase,
      round: state.round,
      clueMode: state.config.clueMode,
      impostorCount: state.impostorIds.length,
      showCategoryToImpostor: state.config.showCategoryToImpostor,
      allowLastChanceGuess: state.config.allowLastChanceGuess,
      eliminationMode: state.config.eliminationMode,
      turnOrder: state.turnOrder,
      currentTurnIndex: state.currentTurnIndex,
      aliveIds: state.aliveIds,
      eliminatedIds: state.eliminatedIds,
      clues: state.clues,
      votedIds: Object.keys(state.votes),
      lastVoteResult: state.lastVoteResult,
      lastChanceImpostorUid: state.lastChanceImpostorUid,
      categoryLabel:
        state.config.showCategoryToImpostor || isFinished ? state.categoryLabel : null,
      revealedWord: isFinished ? state.word : null,
      revealedImpostorIds: isFinished ? state.impostorIds : [],
      lastChanceGuess: state.lastChanceGuess,
    };
  },

  projectPlayerSecret(state, userId): ImpostorPlayerSecret | null {
    if (!state.playerOrder.includes(userId)) return null;
    const isImpostor = state.impostorIds.includes(userId);
    if (isImpostor) {
      return {
        role: 'impostor',
        word: null,
        categoryLabel: state.config.showCategoryToImpostor ? state.categoryLabel : null,
      };
    }
    return {
      role: 'crew',
      word: state.word,
      categoryLabel: state.categoryLabel,
    };
  },

  getTurnSummary(state): TurnSummary {
    if (state.phase === 'finished') {
      return { activePlayerIds: [], phase: 'finished', turnNumber: state.round, deadlineAtMs: null };
    }
    if (state.phase === 'last_chance') {
      return {
        activePlayerIds: state.lastChanceImpostorUid ? [state.lastChanceImpostorUid] : [],
        phase: 'last_chance',
        turnNumber: state.round,
        deadlineAtMs: null,
      };
    }
    if (state.phase === 'voting') {
      const pending = state.aliveIds.filter((uid) => !(uid in state.votes));
      return { activePlayerIds: pending, phase: 'voting', turnNumber: state.round, deadlineAtMs: null };
    }
    const active = state.turnOrder[state.currentTurnIndex];
    return {
      activePlayerIds: active ? [active] : [],
      phase: 'clues',
      turnNumber: state.round,
      deadlineAtMs: null,
    };
  },

  extractMatchResult(state, players, ctx): MatchResult | null {
    if (state.phase !== 'finished' || !state.winnerSide) return null;
    const impostorSet = new Set(state.impostorIds);
    return {
      kind: 'competitive',
      gameType: 'impostor',
      scoringCategory: 'party_board',
      durationMs: Math.max(0, (state.finishedAtMs ?? ctx.nowMs) - state.startedAtMs),
      placements: players.map((p) => {
        const isImp = impostorSet.has(p.uid);
        const won = state.winnerSide === 'impostors' ? isImp : !isImp;
        return {
          uid: p.uid,
          isGuest: p.isGuest,
          rank: won ? 1 : 2,
          won,
        };
      }),
    };
  },

  onPlayerLeave(state, userId, ctx): ImpostorServerState {
    if (state.phase === 'finished') return state;
    if (!state.aliveIds.includes(userId)) return state;

    const aliveIds = state.aliveIds.filter((uid) => uid !== userId);
    const eliminatedIds = [...state.eliminatedIds, userId];
    const activeImpostorIds = state.activeImpostorIds.filter((uid) => uid !== userId);
    const turnOrder = state.turnOrder.filter((uid) => uid !== userId);
    const votes = { ...state.votes };
    delete votes[userId];

    const updated: ImpostorServerState = {
      ...state,
      aliveIds,
      eliminatedIds,
      activeImpostorIds,
      turnOrder,
      currentTurnIndex: turnOrder.length > 0 ? state.currentTurnIndex % turnOrder.length : 0,
      votes,
      hostId: state.hostId === userId ? (aliveIds[0] ?? null) : state.hostId,
    };

    if (activeImpostorIds.length === 0) {
      return finishState(updated, 'crew', 'El impostor abandonó la sala. Ganan los inocentes.', ctx.nowMs);
    }
    const aliveCrew = aliveIds.length - activeImpostorIds.length;
    if (aliveCrew <= activeImpostorIds.length) {
      return finishState(
        updated,
        'impostors',
        'No quedan suficientes inocentes tras la salida. Ganan los impostores.',
        ctx.nowMs
      );
    }
    if (state.phase === 'voting' && aliveIds.every((uid) => uid in votes)) {
      return resolveVotes(updated, ctx.nowMs);
    }
    return updated;
  },
};
