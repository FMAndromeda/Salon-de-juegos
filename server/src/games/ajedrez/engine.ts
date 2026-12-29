import { Chess } from 'chess.js';
import {
  ajedrezManifest,
  AjedrezConfigSchema,
  AjedrezMoveSchema,
  type AjedrezConfig,
  type AjedrezMove,
  type AjedrezMoveRecord,
  type AjedrezPlayerSecret,
  type AjedrezPublicState,
  type AjedrezTimeControl,
  type MatchResult,
  type RoomPlayer,
  type TurnSummary,
  type WinnerCheckResult,
} from '@salon/shared';
import type { EngineContext, GameEngine, ValidationResult } from '../engine.js';

export interface AjedrezServerState {
  phase: 'playing' | 'finished';
  startedAtMs: number;
  finishedAtMs: number | null;
  fen: string;
  whiteUid: string;
  blackUid: string;
  timeControl: AjedrezTimeControl;
  clockMode: 'none' | 'fischer' | 'per_move';
  incrementMs: number;
  perMoveMs: number;
  whiteRemainingMs: number | null;
  blackRemainingMs: number | null;
  turnStartedAtMs: number;
  moves: AjedrezMoveRecord[];
  lastMove: { from: string; to: string; san: string } | null;
  positionCounts: Record<string, number>;
  drawOfferBy: string | null;
  winnerUid: string | null;
  isDraw: boolean;
  finishReason: string | null;
}

function posKey(fen: string): string {
  return fen.split(' ').slice(0, 4).join(' ');
}

function clockParams(tc: AjedrezTimeControl): {
  clockMode: 'none' | 'fischer' | 'per_move';
  initialMs: number | null;
  incrementMs: number;
  perMoveMs: number;
} {
  switch (tc) {
    case '5+3':
      return { clockMode: 'fischer', initialMs: 5 * 60_000, incrementMs: 3_000, perMoveMs: 0 };
    case '10+5':
      return { clockMode: 'fischer', initialMs: 10 * 60_000, incrementMs: 5_000, perMoveMs: 0 };
    case '15+10':
      return { clockMode: 'fischer', initialMs: 15 * 60_000, incrementMs: 10_000, perMoveMs: 0 };
    case 'async_24h':
      return { clockMode: 'per_move', initialMs: 24 * 3_600_000, incrementMs: 0, perMoveMs: 24 * 3_600_000 };
    case 'async_72h':
      return { clockMode: 'per_move', initialMs: 72 * 3_600_000, incrementMs: 0, perMoveMs: 72 * 3_600_000 };
    case 'none':
    default:
      return { clockMode: 'none', initialMs: null, incrementMs: 0, perMoveMs: 0 };
  }
}

function computeDeadline(state: AjedrezServerState): number | null {
  if (state.phase === 'finished' || state.clockMode === 'none') return null;
  const chess = new Chess(state.fen);
  const rem = chess.turn() === 'w' ? state.whiteRemainingMs : state.blackRemainingMs;
  if (rem === null) return null;
  return state.turnStartedAtMs + rem;
}

function hasInsufficientMaterialFor(chess: Chess, color: 'w' | 'b'): boolean {
  const pieces = chess
    .board()
    .flat()
    .filter((p): p is NonNullable<typeof p> => p !== null && p.color === color && p.type !== 'k');
  if (pieces.length === 0) return true;
  if (pieces.length === 1 && (pieces[0]!.type === 'b' || pieces[0]!.type === 'n')) return true;
  return false;
}

function activeUidOf(state: AjedrezServerState): string {
  const chess = new Chess(state.fen);
  return chess.turn() === 'w' ? state.whiteUid : state.blackUid;
}

export const ajedrezEngine: GameEngine<
  AjedrezConfig,
  AjedrezServerState,
  AjedrezPublicState,
  AjedrezPlayerSecret,
  AjedrezMove
> = {
  manifest: ajedrezManifest,

  parseConfig(rawConfig: unknown): AjedrezConfig {
    return AjedrezConfigSchema.parse(rawConfig ?? {});
  },

  parseMove(rawMove: unknown): AjedrezMove {
    return AjedrezMoveSchema.parse(rawMove);
  },

  initState(players: RoomPlayer[], config: AjedrezConfig, ctx: EngineContext): AjedrezServerState {
    const ordered = [...players].sort((a, b) => a.order - b.order);
    const p0 = ordered[0]!;
    const p1 = ordered[1] ?? ordered[0]!;

    let whiteUid = p0.uid;
    let blackUid = p1.uid;
    if (config.whiteAssignment === 'host_black') {
      whiteUid = p1.uid;
      blackUid = p0.uid;
    } else if (config.whiteAssignment === 'random' && ctx.rng() >= 0.5) {
      whiteUid = p1.uid;
      blackUid = p0.uid;
    }

    let timeControl = config.timeControl;
    if (ctx.playMode === 'async' && (timeControl === '5+3' || timeControl === '10+5' || timeControl === '15+10')) {
      timeControl = 'async_24h';
    }
    const clk = clockParams(timeControl);
    const chess = new Chess();
    const fen = chess.fen();

    return {
      phase: 'playing',
      startedAtMs: ctx.nowMs,
      finishedAtMs: null,
      fen,
      whiteUid,
      blackUid,
      timeControl,
      clockMode: clk.clockMode,
      incrementMs: clk.incrementMs,
      perMoveMs: clk.perMoveMs,
      whiteRemainingMs: clk.initialMs,
      blackRemainingMs: clk.initialMs,
      turnStartedAtMs: ctx.nowMs,
      moves: [],
      lastMove: null,
      positionCounts: { [posKey(fen)]: 1 },
      drawOfferBy: null,
      winnerUid: null,
      isDraw: false,
      finishReason: null,
    };
  },

  validateMove(state, userId, move, ctx): ValidationResult {
    if (state.phase === 'finished') {
      return { ok: false, code: 'GAME_FINISHED', message: 'La partida ya ha terminado.' };
    }
    if (userId !== state.whiteUid && userId !== state.blackUid) {
      return { ok: false, code: 'NOT_PLAYER', message: 'No participas en esta partida.' };
    }

    const oppUid = userId === state.whiteUid ? state.blackUid : state.whiteUid;

    switch (move.type) {
      case 'resign':
        return { ok: true };
      case 'offer_draw': {
        if (state.drawOfferBy === userId) {
          return { ok: false, code: 'ALREADY_OFFERED', message: 'Ya has ofrecido tablas.' };
        }
        if (state.drawOfferBy === oppUid) {
          return { ok: false, code: 'OFFER_PENDING', message: 'Tienes una oferta de tablas pendiente de responder.' };
        }
        return { ok: true };
      }
      case 'respond_draw': {
        if (state.drawOfferBy !== oppUid) {
          return { ok: false, code: 'NO_DRAW_OFFER', message: 'No hay ninguna oferta de tablas pendiente.' };
        }
        return { ok: true };
      }
      case 'make_move': {
        const chess = new Chess(state.fen);
        const turnUid = chess.turn() === 'w' ? state.whiteUid : state.blackUid;
        if (turnUid !== userId) {
          return { ok: false, code: 'NOT_YOUR_TURN', message: 'Es el turno de tu rival.' };
        }
        if (state.clockMode !== 'none') {
          const rem = chess.turn() === 'w' ? state.whiteRemainingMs : state.blackRemainingMs;
          if (rem !== null && rem - Math.max(0, ctx.nowMs - state.turnStartedAtMs) <= 0) {
            return { ok: false, code: 'TIME_EXPIRED', message: 'Se ha agotado el tiempo.' };
          }
        }
        try {
          const res = chess.move({
            from: move.from,
            to: move.to,
            promotion: move.promotion,
          });
          if (!res) {
            return { ok: false, code: 'ILLEGAL_MOVE', message: 'Movimiento no legal.' };
          }
        } catch {
          return { ok: false, code: 'ILLEGAL_MOVE', message: 'Movimiento no legal.' };
        }
        return { ok: true };
      }
    }
  },

  applyMove(state, userId, move, ctx): AjedrezServerState {
    if (move.type === 'resign') {
      const winnerUid = userId === state.whiteUid ? state.blackUid : state.whiteUid;
      return {
        ...state,
        phase: 'finished',
        finishedAtMs: ctx.nowMs,
        drawOfferBy: null,
        winnerUid,
        isDraw: false,
        finishReason: 'Abandono de la partida.',
      };
    }

    if (move.type === 'offer_draw') {
      return {
        ...state,
        drawOfferBy: userId,
      };
    }

    if (move.type === 'respond_draw') {
      if (move.accept) {
        return {
          ...state,
          phase: 'finished',
          finishedAtMs: ctx.nowMs,
          drawOfferBy: null,
          winnerUid: null,
          isDraw: true,
          finishReason: 'Tablas acordadas entre ambos jugadores.',
        };
      }
      return {
        ...state,
        drawOfferBy: null,
      };
    }

    const chess = new Chess(state.fen);
    const moverColor = chess.turn();
    const elapsed = Math.max(0, ctx.nowMs - state.turnStartedAtMs);

    let whiteRemainingMs = state.whiteRemainingMs;
    let blackRemainingMs = state.blackRemainingMs;

    if (state.clockMode === 'fischer') {
      if (moverColor === 'w' && whiteRemainingMs !== null) {
        whiteRemainingMs = Math.max(0, whiteRemainingMs - elapsed) + state.incrementMs;
      } else if (moverColor === 'b' && blackRemainingMs !== null) {
        blackRemainingMs = Math.max(0, blackRemainingMs - elapsed) + state.incrementMs;
      }
    } else if (state.clockMode === 'per_move') {
      if (moverColor === 'w') {
        whiteRemainingMs = state.perMoveMs;
      } else {
        blackRemainingMs = state.perMoveMs;
      }
    }

    const played = chess.move({
      from: move.from,
      to: move.to,
      promotion: move.promotion,
    });
    const nextFen = chess.fen();
    const key = posKey(nextFen);
    const nextCount = (state.positionCounts[key] ?? 0) + 1;
    const positionCounts = { ...state.positionCounts, [key]: nextCount };

    const record: AjedrezMoveRecord = {
      san: played.san,
      from: played.from,
      to: played.to,
      color: moverColor,
      atMs: ctx.nowMs,
    };

    let phase: AjedrezServerState['phase'] = 'playing';
    let finishedAtMs: number | null = null;
    let winnerUid: string | null = null;
    let isDraw = false;
    let finishReason: string | null = null;

    if (chess.isCheckmate()) {
      phase = 'finished';
      finishedAtMs = ctx.nowMs;
      winnerUid = moverColor === 'w' ? state.whiteUid : state.blackUid;
      finishReason = `¡Jaque mate de ${moverColor === 'w' ? 'blancas' : 'negras'}!`;
    } else if (chess.isStalemate()) {
      phase = 'finished';
      finishedAtMs = ctx.nowMs;
      isDraw = true;
      finishReason = 'Tablas por rey ahogado.';
    } else if (chess.isInsufficientMaterial()) {
      phase = 'finished';
      finishedAtMs = ctx.nowMs;
      isDraw = true;
      finishReason = 'Tablas por material insuficiente.';
    } else if (chess.isDrawByFiftyMoves()) {
      phase = 'finished';
      finishedAtMs = ctx.nowMs;
      isDraw = true;
      finishReason = 'Tablas por regla de las 50 jugadas.';
    } else if (nextCount >= 3) {
      phase = 'finished';
      finishedAtMs = ctx.nowMs;
      isDraw = true;
      finishReason = 'Tablas por triple repetición.';
    }

    return {
      ...state,
      phase,
      finishedAtMs,
      fen: nextFen,
      whiteRemainingMs,
      blackRemainingMs,
      turnStartedAtMs: ctx.nowMs,
      moves: [...state.moves, record],
      lastMove: { from: played.from, to: played.to, san: played.san },
      positionCounts,
      drawOfferBy: null,
      winnerUid,
      isDraw,
      finishReason,
    };
  },

  resolveTimeout(state, ctx): AjedrezServerState | null {
    if (state.phase === 'finished' || state.clockMode === 'none') return null;
    const chess = new Chess(state.fen);
    const turnColor = chess.turn();
    const rem = turnColor === 'w' ? state.whiteRemainingMs : state.blackRemainingMs;
    if (rem === null) return null;
    const left = rem - Math.max(0, ctx.nowMs - state.turnStartedAtMs);
    if (left > 0) return null;

    const oppColor: 'w' | 'b' = turnColor === 'w' ? 'b' : 'w';
    const oppUid = oppColor === 'w' ? state.whiteUid : state.blackUid;
    const drawByInsufficient = hasInsufficientMaterialFor(chess, oppColor);

    return {
      ...state,
      phase: 'finished',
      finishedAtMs: ctx.nowMs,
      whiteRemainingMs: turnColor === 'w' ? 0 : state.whiteRemainingMs,
      blackRemainingMs: turnColor === 'b' ? 0 : state.blackRemainingMs,
      drawOfferBy: null,
      winnerUid: drawByInsufficient ? null : oppUid,
      isDraw: drawByInsufficient,
      finishReason: drawByInsufficient
        ? 'Tiempo agotado, pero el rival no tiene material para mate: tablas.'
        : `Bandera caída: ganan las ${oppColor === 'w' ? 'blancas' : 'negras'} por tiempo.`,
    };
  },

  onPlayerLeave(state, userId, ctx): AjedrezServerState {
    if (state.phase === 'finished') return state;
    if (userId !== state.whiteUid && userId !== state.blackUid) return state;
    const winnerUid = userId === state.whiteUid ? state.blackUid : state.whiteUid;
    return {
      ...state,
      phase: 'finished',
      finishedAtMs: ctx.nowMs,
      drawOfferBy: null,
      winnerUid,
      isDraw: false,
      finishReason: 'Victoria por abandono del rival.',
    };
  },

  checkWinner(state): WinnerCheckResult | null {
    if (state.phase !== 'finished') return null;
    if (state.isDraw || !state.winnerUid) {
      return {
        finished: true,
        winnerIds: [state.whiteUid, state.blackUid],
        placements: [
          { uid: state.whiteUid, rank: 1, label: 'Blancas · Tablas' },
          { uid: state.blackUid, rank: 1, label: 'Negras · Tablas' },
        ],
        summary: state.finishReason ?? 'Tablas.',
      };
    }
    const loserUid = state.winnerUid === state.whiteUid ? state.blackUid : state.whiteUid;
    const winLabel = state.winnerUid === state.whiteUid ? 'Blancas · Victoria' : 'Negras · Victoria';
    const loseLabel = loserUid === state.whiteUid ? 'Blancas' : 'Negras';
    return {
      finished: true,
      winnerIds: [state.winnerUid],
      placements: [
        { uid: state.winnerUid, rank: 1, label: winLabel },
        { uid: loserUid, rank: 2, label: loseLabel },
      ],
      summary: state.finishReason ?? 'Partida finalizada.',
    };
  },

  projectPublicState(state): AjedrezPublicState {
    const chess = new Chess(state.fen);
    return {
      phase: state.phase,
      fen: state.fen,
      turnColor: chess.turn(),
      whiteUid: state.whiteUid,
      blackUid: state.blackUid,
      clockMode: state.clockMode,
      timeControl: state.timeControl,
      whiteRemainingMs: state.whiteRemainingMs,
      blackRemainingMs: state.blackRemainingMs,
      turnStartedAtMs: state.turnStartedAtMs,
      deadlineAtMs: computeDeadline(state),
      inCheck: chess.inCheck(),
      lastMove: state.lastMove,
      moves: state.moves,
      drawOfferBy: state.drawOfferBy,
      finishReason: state.finishReason,
      winnerUid: state.winnerUid,
      isDraw: state.isDraw,
    };
  },

  projectPlayerSecret(state, userId): AjedrezPlayerSecret | null {
    if (userId === state.whiteUid) return { color: 'w' };
    if (userId === state.blackUid) return { color: 'b' };
    return null;
  },

  getTurnSummary(state): TurnSummary {
    return {
      activePlayerIds: state.phase === 'finished' ? [] : [activeUidOf(state)],
      phase: state.phase,
      turnNumber: state.moves.length + 1,
      deadlineAtMs: computeDeadline(state),
    };
  },

  extractMatchResult(state, players, ctx): MatchResult | null {
    if (state.phase !== 'finished') return null;
    const isGuest = (uid: string) => players.find((p) => p.uid === uid)?.isGuest ?? false;
    const durationMs = Math.max(0, (state.finishedAtMs ?? ctx.nowMs) - state.startedAtMs);

    if (state.isDraw || !state.winnerUid) {
      return {
        kind: 'competitive',
        gameType: 'ajedrez',
        scoringCategory: 'duel',
        durationMs,
        placements: [
          { uid: state.whiteUid, isGuest: isGuest(state.whiteUid), rank: 1, won: false, drew: true },
          { uid: state.blackUid, isGuest: isGuest(state.blackUid), rank: 1, won: false, drew: true },
        ],
      };
    }

    const loserUid = state.winnerUid === state.whiteUid ? state.blackUid : state.whiteUid;
    return {
      kind: 'competitive',
      gameType: 'ajedrez',
      scoringCategory: 'duel',
      durationMs,
      placements: [
        { uid: state.winnerUid, isGuest: isGuest(state.winnerUid), rank: 1, won: true },
        { uid: loserUid, isGuest: isGuest(loserUid), rank: 2, won: false },
      ],
    };
  },
};
