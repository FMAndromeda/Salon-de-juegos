import {
  dominoManifest,
  DominoConfigSchema,
  DominoMoveSchema,
  type DominoConfig,
  type DominoHandSummary,
  type DominoMove,
  type DominoPlayerSecret,
  type DominoPublicState,
  type DominoTile,
  type MatchResult,
  type PlacedDominoTile,
  type RoomPlayer,
  type TurnSummary,
  type WinnerCheckResult,
} from '@salon/shared';
import type { EngineContext, GameEngine, ValidationResult } from '../engine.js';

export interface DominoServerState {
  phase: 'playing' | 'finished';
  startedAtMs: number;
  finishedAtMs: number | null;
  config: DominoConfig;
  mode: 'individual' | 'pairs';
  handNumber: number;
  playerOrder: string[];
  currentTurnIndex: number;
  teams: Record<string, 'team_a' | 'team_b' | null>;
  hands: Record<string, DominoTile[]>;
  boneyard: DominoTile[];
  board: PlacedDominoTile[];
  openLeft: number | null;
  openRight: number | null;
  scores: Record<string, number>;
  consecutivePasses: number;
  lastHandSummary: DominoHandSummary | null;
  lastEvent: string | null;
  winnerIds: string[];
  turnNumber: number;
}

function buildDoubleSixDeck(): DominoTile[] {
  const deck: DominoTile[] = [];
  for (let a = 0; a <= 6; a++) {
    for (let b = a; b <= 6; b++) {
      deck.push({ id: `${a}-${b}`, a, b });
    }
  }
  return deck;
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

function pipSum(hand: DominoTile[]): number {
  return hand.reduce((sum, t) => sum + t.a + t.b, 0);
}

function canPlayTile(tile: DominoTile, openLeft: number | null, openRight: number | null): boolean {
  if (openLeft === null || openRight === null) return true;
  return tile.a === openLeft || tile.b === openLeft || tile.a === openRight || tile.b === openRight;
}

function hasAnyPlayable(hand: DominoTile[], openLeft: number | null, openRight: number | null): boolean {
  return hand.some((t) => canPlayTile(t, openLeft, openRight));
}

function findStarterIndex(playerOrder: string[], hands: Record<string, DominoTile[]>): number {
  let bestDouble = -1;
  let bestDoubleIdx = -1;
  let bestSum = -1;
  let bestSumIdx = 0;

  playerOrder.forEach((uid, idx) => {
    const hand = hands[uid] ?? [];
    for (const tile of hand) {
      if (tile.a === tile.b && tile.a > bestDouble) {
        bestDouble = tile.a;
        bestDoubleIdx = idx;
      }
      const s = tile.a + tile.b;
      if (s > bestSum) {
        bestSum = s;
        bestSumIdx = idx;
      }
    }
  });

  return bestDoubleIdx !== -1 ? bestDoubleIdx : bestSumIdx;
}

function dealNewHand(
  playerOrder: string[],
  rng: () => number,
  fixedStarterIdx: number | null
): { hands: Record<string, DominoTile[]>; boneyard: DominoTile[]; starterIdx: number } {
  const deck = shuffle(buildDoubleSixDeck(), rng);
  const hands: Record<string, DominoTile[]> = {};
  let cursor = 0;
  for (const uid of playerOrder) {
    hands[uid] = deck.slice(cursor, cursor + 7);
    cursor += 7;
  }
  const boneyard = deck.slice(cursor);
  const starterIdx = fixedStarterIdx !== null ? fixedStarterIdx : findStarterIndex(playerOrder, hands);
  return { hands, boneyard, starterIdx };
}

function resolveTeamsAndOrder(
  players: RoomPlayer[],
  requestedMode: 'individual' | 'pairs'
): {
  mode: 'individual' | 'pairs';
  playerOrder: string[];
  teams: Record<string, 'team_a' | 'team_b' | null>;
  scores: Record<string, number>;
} {
  const ordered = [...players].sort((a, b) => a.order - b.order);
  if (requestedMode !== 'pairs' || ordered.length !== 4) {
    const teams: Record<string, 'team_a' | 'team_b' | null> = {};
    const scores: Record<string, number> = {};
    ordered.forEach((p) => {
      teams[p.uid] = null;
      scores[p.uid] = 0;
    });
    return {
      mode: 'individual',
      playerOrder: ordered.map((p) => p.uid),
      teams,
      scores,
    };
  }

  const teamA: string[] = [];
  const teamB: string[] = [];
  for (const p of ordered) {
    if (p.teamId === 'team_a' && teamA.length < 2) teamA.push(p.uid);
    else if (p.teamId === 'team_b' && teamB.length < 2) teamB.push(p.uid);
  }
  for (const p of ordered) {
    if (teamA.includes(p.uid) || teamB.includes(p.uid)) continue;
    if (teamA.length < 2) teamA.push(p.uid);
    else teamB.push(p.uid);
  }

  // Sentarse intercalados A0 -> B0 -> A1 -> B1
  const playerOrder = [teamA[0]!, teamB[0]!, teamA[1]!, teamB[1]!];
  const teams: Record<string, 'team_a' | 'team_b' | null> = {
    [teamA[0]!]: 'team_a',
    [teamA[1]!]: 'team_a',
    [teamB[0]!]: 'team_b',
    [teamB[1]!]: 'team_b',
  };
  return {
    mode: 'pairs',
    playerOrder,
    teams,
    scores: { team_a: 0, team_b: 0 },
  };
}

function finishHand(
  state: DominoServerState,
  hands: Record<string, DominoTile[]>,
  reason: 'domino' | 'blocked',
  callerUid: string,
  ctx: EngineContext
): DominoServerState {
  let winnerUid = callerUid;
  if (reason === 'blocked') {
    const ranked = [...state.playerOrder].sort((a, b) => {
      const diff = pipSum(hands[a]!) - pipSum(hands[b]!);
      if (diff !== 0) return diff;
      return hands[a]!.length - hands[b]!.length;
    });
    winnerUid = ranked[0]!;
  }

  const nextScores = { ...state.scores };
  let pointsAwarded = 0;
  let winnerIds: string[] = [winnerUid];
  let winnerLabel = '';
  let gameOver = false;

  if (state.mode === 'pairs') {
    const winTeam = state.teams[winnerUid]!;
    const loseTeam: 'team_a' | 'team_b' = winTeam === 'team_a' ? 'team_b' : 'team_a';
    pointsAwarded = state.playerOrder
      .filter((uid) => state.teams[uid] === loseTeam)
      .reduce((sum, uid) => sum + pipSum(hands[uid]!), 0);
    nextScores[winTeam] = (nextScores[winTeam] ?? 0) + pointsAwarded;
    winnerIds = state.playerOrder.filter((uid) => state.teams[uid] === winTeam);
    winnerLabel = winTeam === 'team_a' ? 'Equipo A' : 'Equipo B';
    gameOver = state.config.targetScore === 0 || (nextScores[winTeam] ?? 0) >= state.config.targetScore;
  } else {
    pointsAwarded = state.playerOrder
      .filter((uid) => uid !== winnerUid)
      .reduce((sum, uid) => sum + pipSum(hands[uid]!), 0);
    nextScores[winnerUid] = (nextScores[winnerUid] ?? 0) + pointsAwarded;
    winnerLabel = 'Ganador de la mano';
    gameOver = state.config.targetScore === 0 || (nextScores[winnerUid] ?? 0) >= state.config.targetScore;
  }

  const summary: DominoHandSummary = {
    handNumber: state.handNumber,
    reason,
    winnerLabel,
    pointsAwarded,
    atMs: ctx.nowMs,
  };

  if (gameOver) {
    return {
      ...state,
      phase: 'finished',
      finishedAtMs: ctx.nowMs,
      hands,
      scores: nextScores,
      lastHandSummary: summary,
      lastEvent:
        reason === 'domino'
          ? `¡Dominó! +${pointsAwarded} pts (${winnerLabel}).`
          : `¡Tranca cerrada! Gana ${winnerLabel} con menos puntos (+${pointsAwarded} pts).`,
      winnerIds,
      turnNumber: state.turnNumber + 1,
    };
  }

  // Repartir siguiente mano empezando por el ganador
  const nextStarterIdx = state.playerOrder.indexOf(winnerUid);
  const dealt = dealNewHand(state.playerOrder, ctx.rng, nextStarterIdx === -1 ? 0 : nextStarterIdx);
  return {
    ...state,
    handNumber: state.handNumber + 1,
    currentTurnIndex: dealt.starterIdx,
    hands: dealt.hands,
    boneyard: dealt.boneyard,
    board: [],
    openLeft: null,
    openRight: null,
    scores: nextScores,
    consecutivePasses: 0,
    lastHandSummary: summary,
    lastEvent: `Nueva mano #${state.handNumber + 1}: ${winnerLabel} sumó +${pointsAwarded} pts.`,
    turnNumber: state.turnNumber + 1,
  };
}

export const dominoEngine: GameEngine<
  DominoConfig,
  DominoServerState,
  DominoPublicState,
  DominoPlayerSecret,
  DominoMove
> = {
  manifest: dominoManifest,

  parseConfig(rawConfig: unknown): DominoConfig {
    return DominoConfigSchema.parse(rawConfig ?? {});
  },

  parseMove(rawMove: unknown): DominoMove {
    return DominoMoveSchema.parse(rawMove);
  },

  initState(players: RoomPlayer[], config: DominoConfig, ctx: EngineContext): DominoServerState {
    const { mode, playerOrder, teams, scores } = resolveTeamsAndOrder(players, config.mode);
    const dealt = dealNewHand(playerOrder, ctx.rng, null);

    return {
      phase: 'playing',
      startedAtMs: ctx.nowMs,
      finishedAtMs: null,
      config,
      mode,
      handNumber: 1,
      playerOrder,
      currentTurnIndex: dealt.starterIdx,
      teams,
      hands: dealt.hands,
      boneyard: dealt.boneyard,
      board: [],
      openLeft: null,
      openRight: null,
      scores,
      consecutivePasses: 0,
      lastHandSummary: null,
      lastEvent: 'Repartidas 7 fichas por jugador. Empieza el doble más alto.',
      winnerIds: [],
      turnNumber: 1,
    };
  },

  validateMove(state, userId, move): ValidationResult {
    if (state.phase === 'finished') {
      return { ok: false, code: 'GAME_FINISHED', message: 'La partida ya ha terminado.' };
    }
    const activeUid = state.playerOrder[state.currentTurnIndex];
    if (activeUid !== userId) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Es el turno de otro jugador.' };
    }
    const hand = state.hands[userId] ?? [];

    switch (move.type) {
      case 'play_tile': {
        const tile = hand.find((t) => t.id === move.tileId);
        if (!tile) {
          return { ok: false, code: 'TILE_NOT_IN_HAND', message: 'No tienes esa ficha.' };
        }
        if (state.openLeft === null || state.openRight === null) {
          return { ok: true };
        }
        const target = move.side === 'left' ? state.openLeft : state.openRight;
        if (tile.a !== target && tile.b !== target) {
          return { ok: false, code: 'TILE_MISMATCH', message: 'Esa ficha no encaja en ese extremo.' };
        }
        return { ok: true };
      }
      case 'draw_tile': {
        if (hasAnyPlayable(hand, state.openLeft, state.openRight)) {
          return { ok: false, code: 'HAS_PLAYABLE', message: 'Tienes fichas que puedes jugar.' };
        }
        if (state.boneyard.length === 0) {
          return { ok: false, code: 'BONEYARD_EMPTY', message: 'El pozo está vacío: pasa turno.' };
        }
        return { ok: true };
      }
      case 'pass_turn': {
        if (hasAnyPlayable(hand, state.openLeft, state.openRight)) {
          return { ok: false, code: 'HAS_PLAYABLE', message: 'Tienes fichas que puedes jugar.' };
        }
        if (state.boneyard.length > 0) {
          return { ok: false, code: 'MUST_DRAW', message: 'Debes robar del pozo antes de pasar.' };
        }
        return { ok: true };
      }
    }
  },

  applyMove(state, userId, move, ctx): DominoServerState {
    const hands: Record<string, DominoTile[]> = {};
    for (const [uid, h] of Object.entries(state.hands)) hands[uid] = [...h];

    if (move.type === 'draw_tile') {
      const boneyard = [...state.boneyard];
      const drawn = boneyard.shift()!;
      hands[userId]!.push(drawn);
      return {
        ...state,
        hands,
        boneyard,
        lastEvent: 'Ha robado una ficha del pozo.',
      };
    }

    if (move.type === 'pass_turn') {
      const nextPasses = state.consecutivePasses + 1;
      if (nextPasses >= state.playerOrder.length) {
        return finishHand(state, hands, 'blocked', userId, ctx);
      }
      return {
        ...state,
        currentTurnIndex: (state.currentTurnIndex + 1) % state.playerOrder.length,
        consecutivePasses: nextPasses,
        lastEvent: 'Pasó turno.',
        turnNumber: state.turnNumber + 1,
      };
    }

    // play_tile
    const hand = hands[userId]!;
    const idx = hand.findIndex((t) => t.id === move.tileId);
    const tile = hand.splice(idx, 1)[0]!;
    const board = [...state.board];
    let openLeft = state.openLeft;
    let openRight = state.openRight;

    if (openLeft === null || openRight === null) {
      board.push({ id: tile.id, left: tile.a, right: tile.b, isDouble: tile.a === tile.b });
      openLeft = tile.a;
      openRight = tile.b;
    } else if (move.side === 'left') {
      const placed: PlacedDominoTile =
        tile.b === openLeft
          ? { id: tile.id, left: tile.a, right: tile.b, isDouble: tile.a === tile.b }
          : { id: tile.id, left: tile.b, right: tile.a, isDouble: tile.a === tile.b };
      board.unshift(placed);
      openLeft = placed.left;
    } else {
      const placed: PlacedDominoTile =
        tile.a === openRight
          ? { id: tile.id, left: tile.a, right: tile.b, isDouble: tile.a === tile.b }
          : { id: tile.id, left: tile.b, right: tile.a, isDouble: tile.a === tile.b };
      board.push(placed);
      openRight = placed.right;
    }

    const updatedBase: DominoServerState = {
      ...state,
      hands,
      board,
      openLeft,
      openRight,
      consecutivePasses: 0,
      lastEvent: `Colocó [${tile.a}|${tile.b}] en la ${move.side === 'left' ? 'izquierda' : 'derecha'}.`,
    };

    if (hand.length === 0) {
      return finishHand(updatedBase, hands, 'domino', userId, ctx);
    }

    return {
      ...updatedBase,
      currentTurnIndex: (state.currentTurnIndex + 1) % state.playerOrder.length,
      turnNumber: state.turnNumber + 1,
    };
  },

  onPlayerLeave(state, userId, ctx): DominoServerState {
    if (state.phase === 'finished') return state;
    if (!state.playerOrder.includes(userId)) return state;
    const remaining = state.playerOrder.filter((id) => id !== userId);
    const winnerIds =
      state.mode === 'pairs'
        ? remaining.filter((id) => state.teams[id] !== state.teams[userId])
        : remaining;
    return {
      ...state,
      phase: 'finished',
      finishedAtMs: ctx.nowMs,
      winnerIds,
      lastEvent: 'Partida finalizada por abandono de un jugador.',
    };
  },

  checkWinner(state): WinnerCheckResult | null {
    if (state.phase !== 'finished') return null;
    if (state.mode === 'pairs') {
      const winTeam = state.winnerIds[0] ? state.teams[state.winnerIds[0]] : 'team_a';
      const winScore = state.scores[winTeam ?? 'team_a'] ?? 0;
      const loseTeam = winTeam === 'team_a' ? 'team_b' : 'team_a';
      const loseScore = state.scores[loseTeam] ?? 0;
      return {
        finished: true,
        winnerIds: state.winnerIds,
        placements: state.playerOrder.map((uid) => {
          const isWin = state.winnerIds.includes(uid);
          return {
            uid,
            rank: isWin ? 1 : 2,
            score: isWin ? winScore : loseScore,
            label: `${state.teams[uid] === 'team_a' ? 'Equipo A' : 'Equipo B'} · ${isWin ? winScore : loseScore} pts`,
          };
        }),
        summary: `¡Gana el ${winTeam === 'team_a' ? 'Equipo A' : 'Equipo B'} (${winScore} pts)!`,
      };
    }

    const ranked = [...state.playerOrder].sort(
      (a, b) =>
        (state.winnerIds.includes(a) ? 0 : 1) - (state.winnerIds.includes(b) ? 0 : 1) ||
        (state.scores[b] ?? 0) - (state.scores[a] ?? 0) ||
        pipSum(state.hands[a]!) - pipSum(state.hands[b]!)
    );
    return {
      finished: true,
      winnerIds: state.winnerIds,
      placements: ranked.map((uid, idx) => ({
        uid,
        rank: idx + 1,
        score: state.scores[uid] ?? 0,
        label: `${state.scores[uid] ?? 0} pts (${pipSum(state.hands[uid]!)} en mano)`,
      })),
      summary: state.lastHandSummary?.reason === 'blocked' ? '¡Partida cerrada por tranca!' : '¡Dominó!',
    };
  },

  projectPublicState(state): DominoPublicState {
    const handCounts: Record<string, number> = {};
    for (const uid of state.playerOrder) {
      handCounts[uid] = state.hands[uid]?.length ?? 0;
    }
    return {
      phase: state.phase,
      mode: state.mode,
      targetScore: state.config.targetScore,
      handNumber: state.handNumber,
      playerOrder: state.playerOrder,
      currentTurnIndex: state.currentTurnIndex,
      teams: state.teams,
      handCounts,
      boneyardCount: state.boneyard.length,
      board: state.board,
      openLeft: state.openLeft,
      openRight: state.openRight,
      scores: state.scores,
      consecutivePasses: state.consecutivePasses,
      lastHandSummary: state.lastHandSummary,
      lastEvent: state.lastEvent,
      winnerIds: state.winnerIds,
      turnNumber: state.turnNumber,
    };
  },

  projectPlayerSecret(state, userId): DominoPlayerSecret | null {
    const hand = state.hands[userId];
    return hand ? { hand } : null;
  },

  getTurnSummary(state): TurnSummary {
    const active = state.playerOrder[state.currentTurnIndex];
    return {
      activePlayerIds: state.phase === 'finished' || !active ? [] : [active],
      phase: state.phase,
      turnNumber: state.turnNumber,
      deadlineAtMs: null,
    };
  },

  extractMatchResult(state, players, ctx): MatchResult | null {
    if (state.phase !== 'finished') return null;
    const durationMs = Math.max(0, (state.finishedAtMs ?? ctx.nowMs) - state.startedAtMs);
    const ranked =
      state.mode === 'pairs'
        ? state.playerOrder
        : [...state.playerOrder].sort(
            (a, b) =>
              (state.winnerIds.includes(a) ? 0 : 1) - (state.winnerIds.includes(b) ? 0 : 1) ||
              (state.scores[b] ?? 0) - (state.scores[a] ?? 0) ||
              pipSum(state.hands[a]!) - pipSum(state.hands[b]!)
          );

    return {
      kind: 'competitive',
      gameType: 'domino',
      scoringCategory: 'party_board',
      durationMs,
      placements: ranked.map((uid, idx) => {
        const p = players.find((x) => x.uid === uid);
        const won = state.winnerIds.includes(uid);
        const score =
          state.mode === 'pairs'
            ? state.scores[state.teams[uid] ?? 'team_a'] ?? 0
            : state.scores[uid] ?? 0;
        return {
          uid,
          isGuest: p?.isGuest ?? false,
          rank: state.mode === 'pairs' ? (won ? 1 : 2) : idx + 1,
          won,
          score,
        };
      }),
    };
  },
};
