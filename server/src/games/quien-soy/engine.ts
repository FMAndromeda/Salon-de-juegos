import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  fuzzyMatchSpanish,
  quienSoyManifest,
  QuienSoyConfigSchema,
  QuienSoyMoveSchema,
  type MatchResult,
  type QuienSoyCategory,
  type QuienSoyConfig,
  type QuienSoyIdentityCard,
  type QuienSoyMove,
  type QuienSoyPendingGuess,
  type QuienSoyPlayerSecret,
  type QuienSoyPublicState,
  type QuienSoySolvedEntry,
  type RoomPlayer,
  type TurnSummary,
  type WinnerCheckResult,
} from '@salon/shared';
import type { EngineContext, GameEngine, ValidationResult } from '../engine.js';

interface DeckCardItem {
  label: string;
  aliases?: string[];
}

type DeckMap = Record<Exclude<QuienSoyCategory, 'random'>, { label: string; items: DeckCardItem[] }>;

const decksPath = path.join(path.dirname(fileURLToPath(import.meta.url)), 'decks.json');
const DECKS = JSON.parse(fs.readFileSync(decksPath, 'utf8')) as DeckMap;
const DECK_KEYS = Object.keys(DECKS) as Array<Exclude<QuienSoyCategory, 'random'>>;

interface StoredIdentity extends QuienSoyIdentityCard {
  aliases: string[];
  assignedByUid: string | null;
}

export interface QuienSoyServerState {
  phase: 'assigning' | 'playing' | 'finished';
  startedAtMs: number;
  finishedAtMs: number | null;
  config: QuienSoyConfig;
  hostId: string | null;
  playerOrder: string[];
  turnOrder: string[];
  currentTurnIndex: number;
  /** En modo manual_postit: assignerUid -> targetUid (derangement sin autoasignación) */
  assignTargets: Record<string, string>;
  submittedAssignerIds: string[];
  /** Verdad completa solo-servidor */
  identities: Record<string, StoredIdentity>;
  solvedOrder: QuienSoySolvedEntry[];
  pendingGuess: QuienSoyPendingGuess | null;
  attemptCounts: Record<string, number>;
  lastFeedback: {
    uid: string;
    guess: string | null;
    correct: boolean;
    source: 'text' | 'voice';
    atMs: number;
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

/** Genera una permutación cíclica sin puntos fijos (nadie se asigna a sí mismo) */
function buildDerangement(uids: string[], rng: () => number): Record<string, string> {
  const shuffled = shuffle(uids, rng);
  const map: Record<string, string> = {};
  for (let i = 0; i < shuffled.length; i++) {
    const from = shuffled[i]!;
    const to = shuffled[(i + 1) % shuffled.length]!;
    map[from] = to;
  }
  return map;
}

function drawDeckIdentities(
  playerUids: string[],
  category: QuienSoyCategory,
  rng: () => number
): Record<string, StoredIdentity> {
  let pool: Array<{ label: string; aliases: string[]; categoryLabel: string }> = [];
  if (category === 'random') {
    for (const key of DECK_KEYS) {
      const deck = DECKS[key];
      for (const item of deck.items) {
        pool.push({ label: item.label, aliases: item.aliases ?? [], categoryLabel: deck.label });
      }
    }
  } else {
    const deck = DECKS[category];
    pool = deck.items.map((item) => ({
      label: item.label,
      aliases: item.aliases ?? [],
      categoryLabel: deck.label,
    }));
  }

  const shuffledPool = shuffle(pool, rng);
  const identities: Record<string, StoredIdentity> = {};
  for (let i = 0; i < playerUids.length; i++) {
    const uid = playerUids[i]!;
    const picked = shuffledPool[i % shuffledPool.length] ?? {
      label: 'Pingüino',
      aliases: [],
      categoryLabel: 'Animales',
    };
    identities[uid] = {
      label: picked.label,
      categoryLabel: picked.categoryLabel,
      aliases: picked.aliases,
      assignedByUid: null,
    };
  }
  return identities;
}

function getSolvedSet(state: QuienSoyServerState): Set<string> {
  return new Set(state.solvedOrder.map((e) => e.uid));
}

function advanceToNextUnsolved(state: QuienSoyServerState): number {
  const solved = getSolvedSet(state);
  if (state.turnOrder.length === 0) return 0;
  for (let step = 1; step <= state.turnOrder.length; step++) {
    const idx = (state.currentTurnIndex + step) % state.turnOrder.length;
    const candidate = state.turnOrder[idx];
    if (candidate && !solved.has(candidate)) {
      return idx;
    }
  }
  return state.currentTurnIndex;
}

function recordSolved(
  state: QuienSoyServerState,
  targetUid: string,
  guessText: string | null,
  source: 'text' | 'voice',
  nowMs: number
): QuienSoyServerState {
  const identity = state.identities[targetUid];
  const attempts = (state.attemptCounts[targetUid] ?? 0) + 1;
  const nextAttempts = { ...state.attemptCounts, [targetUid]: attempts };

  const entry: QuienSoySolvedEntry = {
    uid: targetUid,
    rank: state.solvedOrder.length + 1,
    identity: identity?.label ?? '—',
    categoryLabel: identity?.categoryLabel ?? null,
    attempts,
    solvedAtMs: nowMs,
  };
  const solvedOrder = [...state.solvedOrder, entry];
  const nextState: QuienSoyServerState = {
    ...state,
    solvedOrder,
    pendingGuess: null,
    attemptCounts: nextAttempts,
    lastFeedback: {
      uid: targetUid,
      guess: guessText ?? identity?.label ?? null,
      correct: true,
      source,
      atMs: nowMs,
    },
  };

  const unsolvedCount = state.playerOrder.length - solvedOrder.length;
  const shouldFinish =
    state.config.finishMode === 'first_winner' ||
    unsolvedCount <= 1 ||
    state.playerOrder.length < 2;

  if (shouldFinish) {
    return {
      ...nextState,
      phase: 'finished',
      finishedAtMs: nowMs,
    };
  }

  return {
    ...nextState,
    currentTurnIndex: advanceToNextUnsolved(nextState),
  };
}

export const quienSoyEngine: GameEngine<
  QuienSoyConfig,
  QuienSoyServerState,
  QuienSoyPublicState,
  QuienSoyPlayerSecret,
  QuienSoyMove
> = {
  manifest: quienSoyManifest,

  parseConfig(rawConfig: unknown): QuienSoyConfig {
    return QuienSoyConfigSchema.parse(rawConfig ?? {});
  },

  parseMove(rawMove: unknown): QuienSoyMove {
    return QuienSoyMoveSchema.parse(rawMove);
  },

  async initState(
    players: RoomPlayer[],
    config: QuienSoyConfig,
    ctx: EngineContext
  ): Promise<QuienSoyServerState> {
    const orderedPlayers = [...players].sort((a, b) => a.order - b.order);
    const playerOrder = orderedPlayers.map((p) => p.uid);
    const turnOrder = shuffle(playerOrder, ctx.rng);

    const isManual = config.assignmentMode === 'manual_postit';
    const normalizedConfig: QuienSoyConfig = {
      ...config,
      allowTextGuess: isManual ? false : config.allowTextGuess,
    };

    let identities: Record<string, StoredIdentity> | null = null;

    if (!isManual && normalizedConfig.packSource === 'custom' && normalizedConfig.customPackId && ctx.loadPack) {
      const pack = await ctx.loadPack(normalizedConfig.customPackId);
      if (pack && pack.gameType === 'quien-soy' && pack.items.length >= 1) {
        const shuffledPool = shuffle(pack.items, ctx.rng);
        const mapped: Record<string, StoredIdentity> = {};
        for (let i = 0; i < playerOrder.length; i++) {
          const uid = playerOrder[i]!;
          const picked = shuffledPool[i % shuffledPool.length] ?? pack.items[0]!;
          mapped[uid] = {
            label: picked.prompt,
            categoryLabel: picked.category?.trim() || pack.title,
            aliases: picked.aliases ?? [],
            assignedByUid: null,
          };
        }
        identities = mapped;
      }
    }

    if (!identities) {
      identities = isManual
        ? {}
        : drawDeckIdentities(playerOrder, normalizedConfig.category, ctx.rng);
    }

    return {
      phase: isManual ? 'assigning' : 'playing',
      startedAtMs: ctx.nowMs,
      finishedAtMs: null,
      config: normalizedConfig,
      hostId: orderedPlayers[0]?.uid ?? null,
      playerOrder,
      turnOrder,
      currentTurnIndex: 0,
      assignTargets: isManual ? buildDerangement(playerOrder, ctx.rng) : {},
      submittedAssignerIds: [],
      identities,
      solvedOrder: [],
      pendingGuess: null,
      attemptCounts: {},
      lastFeedback: null,
    };
  },

  validateMove(state, userId, move): ValidationResult {
    if (state.phase === 'finished') {
      return { ok: false, code: 'GAME_FINISHED', message: 'La partida ya ha terminado.' };
    }
    if (!state.playerOrder.includes(userId)) {
      return { ok: false, code: 'NOT_PLAYER', message: 'No participas en esta partida.' };
    }

    const solved = getSolvedSet(state);
    const activeUid = state.turnOrder[state.currentTurnIndex] ?? null;

    switch (move.type) {
      case 'assign_identity': {
        if (state.phase !== 'assigning') {
          return { ok: false, code: 'INVALID_PHASE', message: 'La fase de asignación ya ha terminado.' };
        }
        if (!state.assignTargets[userId]) {
          return { ok: false, code: 'NO_TARGET', message: 'No tienes jugador asignado.' };
        }
        return { ok: true };
      }

      case 'pass_turn': {
        if (state.phase !== 'playing') {
          return { ok: false, code: 'INVALID_PHASE', message: 'Aún no estáis en turno de preguntas.' };
        }
        if (state.pendingGuess) {
          return { ok: false, code: 'PENDING_GUESS', message: 'Resolved primero el intento actual.' };
        }
        if (activeUid !== userId && state.hostId !== userId) {
          return { ok: false, code: 'NOT_YOUR_TURN', message: 'Solo quien pregunta o el anfitrión pueden pasar turno.' };
        }
        return { ok: true };
      }

      case 'request_guess_check': {
        if (state.phase !== 'playing') {
          return { ok: false, code: 'INVALID_PHASE', message: 'La partida aún está preparando tarjetas.' };
        }
        if (state.pendingGuess) {
          return { ok: false, code: 'PENDING_GUESS', message: 'Ya hay un intento esperando confirmación.' };
        }
        if (solved.has(userId)) {
          return { ok: false, code: 'ALREADY_SOLVED', message: 'Ya has acertado tu tarjeta.' };
        }
        return { ok: true };
      }

      case 'cancel_guess_check': {
        if (!state.pendingGuess) {
          return { ok: false, code: 'NO_PENDING_GUESS', message: 'No hay ningún intento activo.' };
        }
        if (state.pendingGuess.targetUid !== userId && state.hostId !== userId) {
          return { ok: false, code: 'NOT_ALLOWED', message: 'Solo quien intentó o el anfitrión pueden cancelar.' };
        }
        return { ok: true };
      }

      case 'confirm_guess': {
        if (state.phase !== 'playing' || !state.pendingGuess) {
          return { ok: false, code: 'NO_PENDING_GUESS', message: 'No hay ningún intento que confirmar.' };
        }
        if (state.pendingGuess.targetUid === userId) {
          return { ok: false, code: 'SELF_CONFIRM', message: 'Los demás jugadores deben confirmar tu acierto.' };
        }
        return { ok: true };
      }

      case 'submit_text_guess': {
        if (state.phase !== 'playing') {
          return { ok: false, code: 'INVALID_PHASE', message: 'Aún no estáis adivinando.' };
        }
        if (!state.config.allowTextGuess || state.config.assignmentMode !== 'deck') {
          return { ok: false, code: 'TEXT_GUESS_DISABLED', message: 'En este modo se confirma por voz.' };
        }
        if (state.pendingGuess) {
          return { ok: false, code: 'PENDING_GUESS', message: 'Resolved primero el intento por voz.' };
        }
        if (solved.has(userId)) {
          return { ok: false, code: 'ALREADY_SOLVED', message: 'Ya has acertado tu tarjeta.' };
        }
        return { ok: true };
      }
    }
  },

  applyMove(state, userId, move, ctx): QuienSoyServerState {
    switch (move.type) {
      case 'assign_identity': {
        const targetUid = state.assignTargets[userId]!;
        const nextIdentities: Record<string, StoredIdentity> = {
          ...state.identities,
          [targetUid]: {
            label: move.label,
            categoryLabel: move.categoryHint?.trim() || 'Post-it libre',
            aliases: [],
            assignedByUid: userId,
          },
        };
        const submitted = state.submittedAssignerIds.includes(userId)
          ? state.submittedAssignerIds
          : [...state.submittedAssignerIds, userId];

        const allDone = state.playerOrder.every((uid) => submitted.includes(uid));
        return {
          ...state,
          identities: nextIdentities,
          submittedAssignerIds: submitted,
          phase: allDone ? 'playing' : 'assigning',
        };
      }

      case 'pass_turn': {
        return {
          ...state,
          currentTurnIndex: advanceToNextUnsolved(state),
        };
      }

      case 'request_guess_check': {
        return {
          ...state,
          pendingGuess: {
            targetUid: userId,
            spokenGuess: move.spokenGuess?.trim() || null,
            approvals: [],
            rejections: [],
            requestedAtMs: ctx.nowMs,
          },
        };
      }

      case 'cancel_guess_check': {
        return { ...state, pendingGuess: null };
      }

      case 'confirm_guess': {
        const pending = state.pendingGuess!;
        const approvals = pending.approvals.filter((id) => id !== userId);
        const rejections = pending.rejections.filter((id) => id !== userId);
        if (move.correct) approvals.push(userId);
        else rejections.push(userId);

        const eligibleVoters = Math.max(1, state.playerOrder.length - 1);
        const majority = Math.ceil(eligibleVoters / 2);
        const isHostDecision = state.hostId === userId;

        if (isHostDecision || approvals.length >= majority || rejections.length >= majority) {
          const accepted = isHostDecision ? move.correct : approvals.length >= rejections.length;
          if (accepted) {
            return recordSolved(state, pending.targetUid, pending.spokenGuess, 'voice', ctx.nowMs);
          }
          const nextAttempts = {
            ...state.attemptCounts,
            [pending.targetUid]: (state.attemptCounts[pending.targetUid] ?? 0) + 1,
          };
          const nextState: QuienSoyServerState = {
            ...state,
            pendingGuess: null,
            attemptCounts: nextAttempts,
            lastFeedback: {
              uid: pending.targetUid,
              guess: pending.spokenGuess,
              correct: false,
              source: 'voice',
              atMs: ctx.nowMs,
            },
          };
          return {
            ...nextState,
            currentTurnIndex: advanceToNextUnsolved(nextState),
          };
        }

        return {
          ...state,
          pendingGuess: { ...pending, approvals, rejections },
        };
      }

      case 'submit_text_guess': {
        const identity = state.identities[userId];
        const correct = Boolean(
          identity && fuzzyMatchSpanish(move.guess, identity.label, identity.aliases)
        );
        if (correct) {
          return recordSolved(state, userId, move.guess, 'text', ctx.nowMs);
        }
        const nextAttempts = {
          ...state.attemptCounts,
          [userId]: (state.attemptCounts[userId] ?? 0) + 1,
        };
        const nextState: QuienSoyServerState = {
          ...state,
          attemptCounts: nextAttempts,
          lastFeedback: {
            uid: userId,
            guess: move.guess,
            correct: false,
            source: 'text',
            atMs: ctx.nowMs,
          },
        };
        return {
          ...nextState,
          currentTurnIndex: advanceToNextUnsolved(nextState),
        };
      }
    }
  },

  checkWinner(state): WinnerCheckResult | null {
    if (state.phase !== 'finished') return null;

    const solvedMap = new Map(state.solvedOrder.map((e) => [e.uid, e]));
    const first = state.solvedOrder[0];
    const winnerIds = first ? [first.uid] : [];
    const lastRank = state.solvedOrder.length + 1;

    const placements = state.playerOrder.map((uid) => {
      const entry = solvedMap.get(uid);
      if (entry) {
        return {
          uid,
          rank: entry.rank,
          label: `${entry.identity} (${entry.attempts} ${entry.attempts === 1 ? 'intento' : 'intentos'})`,
        };
      }
      return {
        uid,
        rank: lastRank,
        label: state.identities[uid]?.label ?? 'Sin descubrir',
      };
    });

    placements.sort((a, b) => a.rank - b.rank);

    const revealIdentities: Record<string, { label: string; categoryLabel: string | null }> = {};
    for (const [uid, card] of Object.entries(state.identities)) {
      revealIdentities[uid] = { label: card.label, categoryLabel: card.categoryLabel };
    }

    return {
      finished: true,
      winnerIds,
      placements,
      summary: first
        ? state.config.finishMode === 'first_winner'
          ? '¡Tenemos ganador! Acertó su tarjeta en primer lugar.'
          : '¡Podio completado! Aquí están todas las identidades.'
        : 'Partida finalizada.',
      reveal: { identities: revealIdentities },
    };
  },

  projectPublicState(state): QuienSoyPublicState {
    const solvedSet = getSolvedSet(state);
    const revealedIdentities: Record<string, QuienSoyIdentityCard> = {};

    for (const [uid, card] of Object.entries(state.identities)) {
      if (state.phase === 'finished' || solvedSet.has(uid)) {
        revealedIdentities[uid] = {
          label: card.label,
          categoryLabel: card.categoryLabel,
        };
      }
    }

    return {
      phase: state.phase,
      assignmentMode: state.config.assignmentMode,
      finishMode: state.config.finishMode,
      allowTextGuess: state.config.allowTextGuess,
      turnOrder: state.turnOrder,
      currentTurnIndex: state.currentTurnIndex,
      submittedAssignerIds: state.submittedAssignerIds,
      totalPlayers: state.playerOrder.length,
      solvedOrder: state.solvedOrder,
      pendingGuess: state.pendingGuess,
      revealedIdentities,
      attemptCounts: state.attemptCounts,
      lastFeedback: state.lastFeedback,
    };
  },

  projectPlayerSecret(state, userId): QuienSoyPlayerSecret | null {
    if (!state.playerOrder.includes(userId)) return null;

    // INVARIANTE DE SEGURIDAD: el propio userId NUNCA se incluye en othersIdentities
    const othersIdentities: Record<string, QuienSoyIdentityCard> = {};
    if (state.phase === 'playing' || state.phase === 'finished') {
      for (const [otherUid, card] of Object.entries(state.identities)) {
        if (otherUid === userId) continue;
        othersIdentities[otherUid] = {
          label: card.label,
          categoryLabel: card.categoryLabel,
        };
      }
    }

    return {
      phase: state.phase,
      assignTargetUid: state.assignTargets[userId] ?? null,
      hasSubmittedAssignment: state.submittedAssignerIds.includes(userId),
      othersIdentities,
    };
  },

  getTurnSummary(state): TurnSummary {
    if (state.phase === 'finished') {
      return { activePlayerIds: [], phase: 'finished', turnNumber: state.solvedOrder.length, deadlineAtMs: null };
    }
    if (state.phase === 'assigning') {
      const pending = state.playerOrder.filter((uid) => !state.submittedAssignerIds.includes(uid));
      return { activePlayerIds: pending, phase: 'assigning', turnNumber: 0, deadlineAtMs: null };
    }
    if (state.pendingGuess) {
      const others = state.playerOrder.filter((uid) => uid !== state.pendingGuess!.targetUid);
      return { activePlayerIds: others, phase: 'confirming', turnNumber: state.solvedOrder.length + 1, deadlineAtMs: null };
    }
    const active = state.turnOrder[state.currentTurnIndex];
    return {
      activePlayerIds: active ? [active] : [],
      phase: 'playing',
      turnNumber: state.solvedOrder.length + 1,
      deadlineAtMs: null,
    };
  },

  extractMatchResult(state, players, ctx): MatchResult | null {
    if (state.phase !== 'finished') return null;
    const solvedMap = new Map(state.solvedOrder.map((e) => [e.uid, e]));
    const lastRank = state.solvedOrder.length + 1;
    return {
      kind: 'competitive',
      gameType: 'quien-soy',
      scoringCategory: 'party_board',
      durationMs: Math.max(0, (state.finishedAtMs ?? ctx.nowMs) - state.startedAtMs),
      placements: players.map((p) => {
        const entry = solvedMap.get(p.uid);
        const rank = entry ? entry.rank : lastRank;
        return {
          uid: p.uid,
          isGuest: p.isGuest,
          rank,
          won: rank === 1,
        };
      }),
    };
  },

  onPlayerLeave(state, userId, ctx): QuienSoyServerState {
    if (state.phase === 'finished') return state;
    const playerOrder = state.playerOrder.filter((uid) => uid !== userId);
    const turnOrder = state.turnOrder.filter((uid) => uid !== userId);
    const solvedOrder = state.solvedOrder.filter((e) => e.uid !== userId);
    const pendingGuess = state.pendingGuess?.targetUid === userId ? null : state.pendingGuess;
    const hostId = state.hostId === userId ? (playerOrder[0] ?? null) : state.hostId;

    const updated: QuienSoyServerState = {
      ...state,
      hostId,
      playerOrder,
      turnOrder,
      solvedOrder,
      pendingGuess,
      currentTurnIndex: turnOrder.length > 0 ? state.currentTurnIndex % turnOrder.length : 0,
    };

    const unsolved = playerOrder.length - solvedOrder.length;
    if (playerOrder.length < 2 || unsolved <= 1) {
      return { ...updated, phase: 'finished', finishedAtMs: ctx.nowMs };
    }
    return updated;
  },
};
