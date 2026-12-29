import {
  generateRoomCode,
  normalizeRoomCode,
  type CreateRoomInput,
  type DiscordTableSnapshot,
  type GameType,
  type PlayMode,
  type RoomPlayer,
  type RoomPreview,
  type RoomPublicDoc,
  type RoomSecretDoc,
  type SetPlayerTeamInput,
  type UpdateRoomConfigInput,
} from '@salon/shared';
import { db } from '../config/firebase.js';
import { env } from '../config/env.js';
import { getGameEngine } from '../games/registry.js';
import type { EngineContext } from '../games/engine.js';
import { isVerifiedGoogleAuth, type AuthContext } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { getDiscordTableSnapshot, notifyRoomCreatedInDiscord } from './discordService.js';
import { getPackForEngine } from './packService.js';
import { onMatchFinished as defaultOnMatchFinished } from './statsHook.js';
import { isSalonUnlockedForUser } from './userService.js';

const ROOMS_COL = 'rooms';
const SECRETS_SUBCOL = 'secrets';
const SERVER_STATE_SUBCOL = 'serverState';
const SERVER_STATE_DOC_ID = 'main';

const LIVE_TTL_MS = 24 * 60 * 60 * 1000;
const ASYNC_TTL_MS = 14 * 24 * 60 * 60 * 1000;
const ARCHIVED_TTL_MS = 2 * 60 * 60 * 1000;

export interface RoomServerStateDoc {
  version: number;
  gameType: GameType;
  roundNumber: number;
  state: Record<string, unknown>;
  updatedAtMs: number;
  expiresAtMs: number;
}

export interface RoomTx {
  getRoom(code: string): Promise<RoomPublicDoc | null>;
  getServerState(code: string): Promise<RoomServerStateDoc | null>;
  setRoom(code: string, doc: RoomPublicDoc): void;
  setServerState(code: string, doc: RoomServerStateDoc): void;
  deleteServerState(code: string): void;
  setSecret(code: string, uid: string, doc: RoomSecretDoc): void;
  deleteSecret(code: string, uid: string): void;
}

export interface RoomRepository {
  runTransaction<T>(fn: (tx: RoomTx) => Promise<T>): Promise<T>;
  getRoom(code: string): Promise<RoomPublicDoc | null>;
  cleanupExpiredRooms?(nowMs: number, limit: number): Promise<number>;
}

export const firestoreRoomRepository: RoomRepository = {
  async runTransaction<T>(fn: (tx: RoomTx) => Promise<T>): Promise<T> {
    return db.runTransaction(async (fsTx) => {
      const adapter: RoomTx = {
        async getRoom(code) {
          const snap = await fsTx.get(db.collection(ROOMS_COL).doc(code));
          return snap.exists ? (snap.data() as RoomPublicDoc) : null;
        },
        async getServerState(code) {
          const snap = await fsTx.get(
            db.collection(ROOMS_COL).doc(code).collection(SERVER_STATE_SUBCOL).doc(SERVER_STATE_DOC_ID)
          );
          return snap.exists ? (snap.data() as RoomServerStateDoc) : null;
        },
        setRoom(code, doc) {
          fsTx.set(db.collection(ROOMS_COL).doc(code), doc);
        },
        setServerState(code, doc) {
          fsTx.set(
            db.collection(ROOMS_COL).doc(code).collection(SERVER_STATE_SUBCOL).doc(SERVER_STATE_DOC_ID),
            doc
          );
        },
        deleteServerState(code) {
          fsTx.delete(
            db.collection(ROOMS_COL).doc(code).collection(SERVER_STATE_SUBCOL).doc(SERVER_STATE_DOC_ID)
          );
        },
        setSecret(code, uid, doc) {
          fsTx.set(db.collection(ROOMS_COL).doc(code).collection(SECRETS_SUBCOL).doc(uid), doc);
        },
        deleteSecret(code, uid) {
          fsTx.delete(db.collection(ROOMS_COL).doc(code).collection(SECRETS_SUBCOL).doc(uid));
        },
      };
      return fn(adapter);
    });
  },

  async getRoom(code) {
    const snap = await db.collection(ROOMS_COL).doc(code).get();
    return snap.exists ? (snap.data() as RoomPublicDoc) : null;
  },

  /**
   * Limpieza oportunista gratuita de salas caducadas (evita el coste de borrados Managed TTL).
   */
  async cleanupExpiredRooms(nowMs: number, limit: number): Promise<number> {
    const snap = await db
      .collection(ROOMS_COL)
      .where('expiresAtMs', '<=', nowMs)
      .limit(limit)
      .get();

    if (snap.empty) return 0;

    let deleted = 0;
    for (const roomDoc of snap.docs) {
      const secretsSnap = await roomDoc.ref.collection(SECRETS_SUBCOL).get();
      const serverStateSnap = await roomDoc.ref.collection(SERVER_STATE_SUBCOL).get();
      const batch = db.batch();
      for (const s of secretsSnap.docs) batch.delete(s.ref);
      for (const ss of serverStateSnap.docs) batch.delete(ss.ref);
      batch.delete(roomDoc.ref);
      await batch.commit();
      deleted += 1;
    }
    return deleted;
  },
};

function computeExpiresAt(playMode: PlayMode, status: RoomPublicDoc['status'], nowMs: number): number {
  if (status === 'archived') return nowMs + ARCHIVED_TTL_MS;
  return nowMs + (playMode === 'async' ? ASYNC_TTL_MS : LIVE_TTL_MS);
}

function computeIsOpenInLobby(
  visibility: RoomPublicDoc['visibility'],
  status: RoomPublicDoc['status']
): boolean {
  return visibility === 'lobby' && (status === 'waiting' || status === 'playing');
}

function nextPlayerOrder(players: Record<string, RoomPlayer>): number {
  const values = Object.values(players);
  if (values.length === 0) return 0;
  return Math.max(...values.map((p) => p.order)) + 1;
}

export interface RoomServiceDeps {
  repo: RoomRepository;
  now?: () => number;
  rng?: () => number;
  resolveDiscordTable?: (tableId: string | null | undefined) => Promise<DiscordTableSnapshot | null>;
  notifyDiscord?: typeof notifyRoomCreatedInDiscord;
  loadPack?: EngineContext['loadPack'];
  onMatchFinished?: typeof defaultOnMatchFinished;
  isSalonUnlocked?: (auth: AuthContext) => Promise<boolean>;
}

export function createRoomService(deps: RoomServiceDeps) {
  const repo = deps.repo;
  const now = deps.now ?? (() => Date.now());
  const rng = deps.rng ?? (() => Math.random());
  const resolveDiscordTable = deps.resolveDiscordTable ?? getDiscordTableSnapshot;
  const notifyDiscord = deps.notifyDiscord ?? notifyRoomCreatedInDiscord;
  const loadPack = deps.loadPack ?? getPackForEngine;
  const onMatchFinished = deps.onMatchFinished ?? defaultOnMatchFinished;
  const checkSalonUnlocked = deps.isSalonUnlocked ?? isSalonUnlockedForUser;

  function buildCtx(playMode: PlayMode = 'live', nowMs: number = now()): EngineContext {
    return { nowMs, rng, playMode, loadPack };
  }

  return {
    async createRoom(
      auth: AuthContext,
      input: CreateRoomInput,
      options?: { requestOrigin?: string }
    ): Promise<RoomPublicDoc> {
      const engine = getGameEngine(input.gameType);
      if (!engine) {
        throw new AppError(400, 'GAME_NOT_AVAILABLE', 'Ese juego todavía no está disponible.');
      }

      const parsedConfig = engine.parseConfig(input.config ?? engine.manifest.defaultConfig);
      const discordTableSnapshot = await resolveDiscordTable(input.discordTableId);
      const nowMs = now();
      const displayName = (input.displayName?.trim() || auth.name).slice(0, 30);
      const playMode: PlayMode =
        engine.manifest.supportsAsync && input.playMode === 'async' ? 'async' : 'live';

      // Limpieza oportunista sin bloquear ni romper la creación si hay un fallo menor
      if (repo.cleanupExpiredRooms) {
        repo.cleanupExpiredRooms(nowMs, 5).catch((err) => {
          console.warn('Limpieza oportunista de salas falló:', err);
        });
      }

      let createdRoom: RoomPublicDoc | null = null;

      for (let attempt = 0; attempt < 6; attempt++) {
        const candidateCode = generateRoomCode(rng);
        const result = await repo.runTransaction(async (tx) => {
          const existing = await tx.getRoom(candidateCode);
          if (existing) return null;

          const expiresAtMs = computeExpiresAt(playMode, 'waiting', nowMs);
          const room: RoomPublicDoc = {
            id: candidateCode,
            code: candidateCode,
            gameType: engine.manifest.id,
            engineFamily: engine.manifest.engineFamily,
            status: 'waiting',
            visibility: input.visibility,
            isOpenInLobby: computeIsOpenInLobby(input.visibility, 'waiting'),
            playMode,
            hostId: auth.uid,
            memberIds: [auth.uid],
            players: {
              [auth.uid]: {
                uid: auth.uid,
                displayName,
                photoURL: auth.isGuest ? null : auth.picture,
                isGuest: auth.isGuest,
                order: 0,
                teamId: null,
                ready: true,
                joinedAtMs: nowMs,
              },
            },
            maxPlayers: engine.manifest.maxPlayers,
            config: parsedConfig,
            discordTableId: discordTableSnapshot?.id ?? null,
            discordTableSnapshot,
            turn: null,
            gameState: null,
            winnerSummary: null,
            roundNumber: 1,
            createdAtMs: nowMs,
            updatedAtMs: nowMs,
            expiresAtMs,
          };

          tx.setRoom(candidateCode, room);
          return room;
        });

        if (result) {
          createdRoom = result;
          break;
        }
      }

      if (!createdRoom) {
        throw new AppError(500, 'ROOM_CODE_EXHAUSTED', 'No se pudo generar un código de sala libre.');
      }

      if (input.announceInDiscord) {
        const origin = env.publicAppUrl || options?.requestOrigin || '';
        const roomUrl = origin ? `${origin}/room/${createdRoom.code}` : `/room/${createdRoom.code}`;
        notifyDiscord({
          roomCode: createdRoom.code,
          gameName: engine.manifest.name,
          hostName: displayName,
          discordTableName: discordTableSnapshot?.name ?? null,
          roomUrl,
        }).catch(() => {});
      }

      return createdRoom;
    },

    async getRoomPreview(rawCode: string): Promise<RoomPreview> {
      const code = normalizeRoomCode(rawCode);
      const room = await repo.getRoom(code);
      if (!room) {
        throw new AppError(404, 'ROOM_NOT_FOUND', 'No existe ninguna sala con ese código.');
      }
      if (room.status === 'archived') {
        throw new AppError(410, 'ROOM_ARCHIVED', 'Esta sala ya se cerró.');
      }
      const engine = getGameEngine(room.gameType);
      const host = room.players[room.hostId];
      const playerCount = room.memberIds.length;
      return {
        code: room.code,
        gameType: room.gameType,
        gameName: engine?.manifest.name ?? room.gameType,
        status: room.status,
        hostName: host?.displayName ?? 'Anfitrión',
        playerCount,
        maxPlayers: room.maxPlayers,
        discordTableSnapshot: room.discordTableSnapshot
          ? { id: room.discordTableSnapshot.id, name: room.discordTableSnapshot.name }
          : null,
        isJoinable: room.status === 'waiting' && playerCount < room.maxPlayers,
      };
    },

    async joinRoom(auth: AuthContext, rawCode: string, customName?: string): Promise<RoomPublicDoc> {
      const code = normalizeRoomCode(rawCode);
      const nowMs = now();
      const displayName = (customName?.trim() || auth.name).slice(0, 30);

      return repo.runTransaction(async (tx) => {
        const room = await tx.getRoom(code);
        if (!room) {
          throw new AppError(404, 'ROOM_NOT_FOUND', 'No existe ninguna sala con ese código.');
        }
        if (room.status === 'archived') {
          throw new AppError(410, 'ROOM_ARCHIVED', 'Esta sala ya se cerró.');
        }

        // Idempotente si ya pertenece a la sala (incluye reconexión en mitad de partida)
        if (room.memberIds.includes(auth.uid)) {
          const existingPlayer = room.players[auth.uid];
          if (existingPlayer && customName && customName.trim().length >= 2 && existingPlayer.displayName !== displayName) {
            const updated: RoomPublicDoc = {
              ...room,
              players: {
                ...room.players,
                [auth.uid]: { ...existingPlayer, displayName },
              },
              updatedAtMs: nowMs,
            };
            tx.setRoom(code, updated);
            return updated;
          }
          return room;
        }

        if (room.status !== 'waiting') {
          throw new AppError(409, 'GAME_IN_PROGRESS', 'La partida ya empezó. Espera a la siguiente ronda.');
        }
        if (room.memberIds.length >= room.maxPlayers) {
          throw new AppError(409, 'ROOM_FULL', 'La sala ya está completa.');
        }

        const newPlayer: RoomPlayer = {
          uid: auth.uid,
          displayName,
          photoURL: auth.isGuest ? null : auth.picture,
          isGuest: auth.isGuest,
          order: nextPlayerOrder(room.players),
          teamId: null,
          ready: true,
          joinedAtMs: nowMs,
        };

        const updated: RoomPublicDoc = {
          ...room,
          memberIds: [...room.memberIds, auth.uid],
          players: { ...room.players, [auth.uid]: newPlayer },
          updatedAtMs: nowMs,
          expiresAtMs: computeExpiresAt(room.playMode, room.status, nowMs),
        };
        tx.setRoom(code, updated);
        return updated;
      });
    },

    async updateConfig(
      auth: AuthContext,
      rawCode: string,
      input: UpdateRoomConfigInput
    ): Promise<RoomPublicDoc> {
      const code = normalizeRoomCode(rawCode);
      const existing = await repo.getRoom(code);
      if (!existing) throw new AppError(404, 'ROOM_NOT_FOUND', 'Sala no encontrada.');
      if (existing.hostId !== auth.uid) {
        throw new AppError(403, 'HOST_ONLY', 'Solo el anfitrión puede cambiar la configuración.');
      }
      if (existing.status !== 'waiting') {
        throw new AppError(409, 'INVALID_STATUS', 'No puedes cambiar ajustes con la partida iniciada.');
      }

      let discordTableSnapshot: DiscordTableSnapshot | null | undefined = undefined;
      if (input.discordTableId !== undefined) {
        if (input.discordTableId === null) {
          discordTableSnapshot = null;
        } else {
          if (!isVerifiedGoogleAuth(auth)) {
            throw new AppError(
              403,
              'GOOGLE_ACCOUNT_REQUIRED',
              'Esta función requiere iniciar sesión con tu cuenta de Google.'
            );
          }
          const unlocked = await checkSalonUnlocked(auth);
          if (!unlocked) {
            throw new AppError(403, 'SALON_LOCKED', 'Introduce primero la clave de acceso al salón.');
          }
          discordTableSnapshot = await resolveDiscordTable(input.discordTableId);
        }
      }
      const nowMs = now();

      return repo.runTransaction(async (tx) => {
        const room = await tx.getRoom(code);
        if (!room) throw new AppError(404, 'ROOM_NOT_FOUND', 'Sala no encontrada.');
        if (room.hostId !== auth.uid) {
          throw new AppError(403, 'HOST_ONLY', 'Solo el anfitrión puede cambiar la configuración.');
        }
        if (room.status !== 'waiting') {
          throw new AppError(409, 'INVALID_STATUS', 'No puedes cambiar ajustes con la partida iniciada.');
        }
        const engine = getGameEngine(room.gameType);
        if (!engine) throw new AppError(400, 'GAME_NOT_AVAILABLE', 'Juego no disponible.');

        const visibility = input.visibility ?? room.visibility;
        const nextPlayMode: PlayMode =
          input.playMode !== undefined
            ? engine.manifest.supportsAsync && input.playMode === 'async'
              ? 'async'
              : 'live'
            : room.playMode;
        const nextConfig =
          input.config !== undefined ? engine.parseConfig(input.config) : room.config;

        const updated: RoomPublicDoc = {
          ...room,
          visibility,
          playMode: nextPlayMode,
          isOpenInLobby: computeIsOpenInLobby(visibility, room.status),
          config: nextConfig,
          discordTableId:
            discordTableSnapshot === undefined
              ? room.discordTableId
              : discordTableSnapshot?.id ?? null,
          discordTableSnapshot:
            discordTableSnapshot === undefined
              ? room.discordTableSnapshot
              : discordTableSnapshot,
          updatedAtMs: nowMs,
          expiresAtMs: computeExpiresAt(nextPlayMode, room.status, nowMs),
        };
        tx.setRoom(code, updated);
        return updated;
      });
    },

    async setPlayerTeam(
      auth: AuthContext,
      rawCode: string,
      input: SetPlayerTeamInput
    ): Promise<RoomPublicDoc> {
      const code = normalizeRoomCode(rawCode);
      const nowMs = now();

      return repo.runTransaction(async (tx) => {
        const room = await tx.getRoom(code);
        if (!room) throw new AppError(404, 'ROOM_NOT_FOUND', 'Sala no encontrada.');
        if (!room.memberIds.includes(auth.uid)) {
          throw new AppError(403, 'NOT_MEMBER', 'No perteneces a esta sala.');
        }
        if (room.status !== 'waiting') {
          throw new AppError(409, 'INVALID_STATUS', 'No puedes cambiar de equipo con la partida iniciada.');
        }
        const targetUid = input.targetUid ?? auth.uid;
        if (targetUid !== auth.uid && room.hostId !== auth.uid) {
          throw new AppError(403, 'HOST_ONLY', 'Solo el anfitrión puede mover a otros jugadores.');
        }
        const player = room.players[targetUid];
        if (!player) {
          throw new AppError(404, 'PLAYER_NOT_FOUND', 'Ese jugador no está en la sala.');
        }
        const engine = getGameEngine(room.gameType);
        if (!engine || !engine.manifest.supportsTeams) {
          throw new AppError(400, 'TEAMS_NOT_SUPPORTED', 'Este juego no admite equipos.');
        }

        const updated: RoomPublicDoc = {
          ...room,
          players: {
            ...room.players,
            [targetUid]: {
              ...player,
              teamId: input.teamId,
            },
          },
          updatedAtMs: nowMs,
          expiresAtMs: computeExpiresAt(room.playMode, room.status, nowMs),
        };
        tx.setRoom(code, updated);
        return updated;
      });
    },

    async startGame(auth: AuthContext, rawCode: string): Promise<RoomPublicDoc> {
      const code = normalizeRoomCode(rawCode);
      const nowMs = now();

      return repo.runTransaction(async (tx) => {
        const room = await tx.getRoom(code);
        if (!room) throw new AppError(404, 'ROOM_NOT_FOUND', 'Sala no encontrada.');
        if (room.hostId !== auth.uid) {
          throw new AppError(403, 'HOST_ONLY', 'Solo el anfitrión puede iniciar la partida.');
        }
        if (room.status !== 'waiting') {
          throw new AppError(409, 'INVALID_STATUS', 'La partida ya está en curso o finalizada.');
        }

        const engine = getGameEngine(room.gameType);
        if (!engine) throw new AppError(400, 'GAME_NOT_AVAILABLE', 'Juego no disponible.');

        const players = Object.values(room.players).sort((a, b) => a.order - b.order);
        if (players.length < engine.manifest.minPlayers) {
          throw new AppError(
            400,
            'NOT_ENOUGH_PLAYERS',
            `Necesitáis al menos ${engine.manifest.minPlayers} jugadores para empezar.`
          );
        }

        const ctx = buildCtx(room.playMode, nowMs);
        const parsedConfig = engine.parseConfig(room.config);
        const serverState = await engine.initState(players, parsedConfig, ctx);
        const publicState = engine.projectPublicState(serverState);
        const turn = engine.getTurnSummary(serverState);
        const expiresAtMs = computeExpiresAt(room.playMode, 'playing', ctx.nowMs);

        const updated: RoomPublicDoc = {
          ...room,
          status: 'playing',
          isOpenInLobby: computeIsOpenInLobby(room.visibility, 'playing'),
          config: parsedConfig,
          gameState: publicState,
          turn,
          winnerSummary: null,
          updatedAtMs: ctx.nowMs,
          expiresAtMs,
        };

        tx.setRoom(code, updated);
        tx.setServerState(code, {
          version: 1,
          gameType: room.gameType,
          roundNumber: room.roundNumber,
          state: serverState,
          updatedAtMs: ctx.nowMs,
          expiresAtMs,
        });

        for (const p of players) {
          const secretData = engine.projectPlayerSecret(serverState, p.uid);
          if (secretData) {
            tx.setSecret(code, p.uid, {
              roomId: code,
              userId: p.uid,
              gameType: room.gameType,
              roundNumber: room.roundNumber,
              data: secretData,
              updatedAtMs: ctx.nowMs,
              expiresAtMs,
            });
          }
        }

        return updated;
      });
    },

    async submitMove(auth: AuthContext, rawCode: string, rawMove: unknown): Promise<RoomPublicDoc> {
      const code = normalizeRoomCode(rawCode);
      const nowMs = now();

      const txResult = await repo.runTransaction(async (tx) => {
        const room = await tx.getRoom(code);
        if (!room) throw new AppError(404, 'ROOM_NOT_FOUND', 'Sala no encontrada.');
        if (!room.memberIds.includes(auth.uid)) {
          throw new AppError(403, 'NOT_MEMBER', 'No perteneces a esta sala.');
        }
        if (room.status !== 'playing') {
          throw new AppError(409, 'NOT_PLAYING', 'La partida no está activa en este momento.');
        }

        const engine = getGameEngine(room.gameType);
        if (!engine) throw new AppError(400, 'GAME_NOT_AVAILABLE', 'Juego no disponible.');

        const serverDoc = await tx.getServerState(code);
        if (!serverDoc) {
          throw new AppError(500, 'MISSING_STATE', 'Falta el estado interno de la partida.');
        }

        const ctx = buildCtx(room.playMode, nowMs);
        const move = engine.parseMove(rawMove);
        const validation = engine.validateMove(serverDoc.state, auth.uid, move, ctx);
        if (!validation.ok) {
          throw new AppError(400, validation.code, validation.message);
        }

        const nextServerState = engine.applyMove(serverDoc.state, auth.uid, move, ctx);
        const winner = engine.checkWinner(nextServerState, ctx);
        const nextStatus: RoomPublicDoc['status'] = winner?.finished ? 'finished' : 'playing';
        const expiresAtMs = computeExpiresAt(room.playMode, nextStatus, ctx.nowMs);

        const updated: RoomPublicDoc = {
          ...room,
          status: nextStatus,
          isOpenInLobby: computeIsOpenInLobby(room.visibility, nextStatus),
          gameState: engine.projectPublicState(nextServerState),
          turn: engine.getTurnSummary(nextServerState),
          winnerSummary: winner?.finished ? winner : null,
          updatedAtMs: ctx.nowMs,
          expiresAtMs,
        };

        tx.setRoom(code, updated);
        tx.setServerState(code, {
          ...serverDoc,
          version: serverDoc.version + 1,
          state: nextServerState,
          updatedAtMs: ctx.nowMs,
          expiresAtMs,
        });

        for (const uid of room.memberIds) {
          const secretData = engine.projectPlayerSecret(nextServerState, uid);
          if (secretData) {
            tx.setSecret(code, uid, {
              roomId: code,
              userId: uid,
              gameType: room.gameType,
              roundNumber: room.roundNumber,
              data: secretData,
              updatedAtMs: ctx.nowMs,
              expiresAtMs,
            });
          }
        }

        const players = Object.values(room.players);
        const matchResult = winner?.finished
          ? engine.extractMatchResult(nextServerState, players, ctx)
          : null;

        return { updated, matchResult, players };
      });

      if (txResult.matchResult) {
        await onMatchFinished(txResult.matchResult, {
          roomCode: code,
          players: txResult.players,
        });
      }
      return txResult.updated;
    },

    async tickRoom(auth: AuthContext, rawCode: string): Promise<RoomPublicDoc> {
      const code = normalizeRoomCode(rawCode);
      const nowMs = now();

      const txResult = await repo.runTransaction(async (tx) => {
        const room = await tx.getRoom(code);
        if (!room) throw new AppError(404, 'ROOM_NOT_FOUND', 'Sala no encontrada.');
        if (!room.memberIds.includes(auth.uid)) {
          throw new AppError(403, 'NOT_MEMBER', 'No perteneces a esta sala.');
        }
        const engine = getGameEngine(room.gameType);
        if (!engine?.resolveTimeout || room.status !== 'playing') {
          return { updated: room, matchResult: null, players: [] as RoomPlayer[] };
        }

        const serverDoc = await tx.getServerState(code);
        if (!serverDoc) {
          return { updated: room, matchResult: null, players: [] as RoomPlayer[] };
        }

        const ctx = buildCtx(room.playMode, nowMs);
        const resolved = engine.resolveTimeout(serverDoc.state, ctx);
        if (!resolved) {
          return { updated: room, matchResult: null, players: [] as RoomPlayer[] };
        }

        const winner = engine.checkWinner(resolved, ctx);
        const nextStatus: RoomPublicDoc['status'] = winner?.finished ? 'finished' : 'playing';
        const expiresAtMs = computeExpiresAt(room.playMode, nextStatus, ctx.nowMs);
        const updated: RoomPublicDoc = {
          ...room,
          status: nextStatus,
          isOpenInLobby: computeIsOpenInLobby(room.visibility, nextStatus),
          gameState: engine.projectPublicState(resolved),
          turn: engine.getTurnSummary(resolved),
          winnerSummary: winner?.finished ? winner : null,
          updatedAtMs: ctx.nowMs,
          expiresAtMs,
        };
        tx.setRoom(code, updated);
        tx.setServerState(code, {
          ...serverDoc,
          version: serverDoc.version + 1,
          state: resolved,
          updatedAtMs: ctx.nowMs,
          expiresAtMs,
        });

        for (const uid of room.memberIds) {
          const secretData = engine.projectPlayerSecret(resolved, uid);
          if (secretData) {
            tx.setSecret(code, uid, {
              roomId: code,
              userId: uid,
              gameType: room.gameType,
              roundNumber: room.roundNumber,
              data: secretData,
              updatedAtMs: ctx.nowMs,
              expiresAtMs,
            });
          }
        }

        const players = Object.values(room.players);
        const matchResult = winner?.finished
          ? engine.extractMatchResult(resolved, players, ctx)
          : null;

        return { updated, matchResult, players };
      });

      if (txResult.matchResult) {
        await onMatchFinished(txResult.matchResult, {
          roomCode: code,
          players: txResult.players,
        });
      }
      return txResult.updated;
    },

    async leaveRoom(auth: AuthContext, rawCode: string): Promise<{ archived: boolean; room: RoomPublicDoc }> {
      const code = normalizeRoomCode(rawCode);
      const nowMs = now();

      const txResult = await repo.runTransaction(async (tx) => {
        const room = await tx.getRoom(code);
        if (!room) throw new AppError(404, 'ROOM_NOT_FOUND', 'Sala no encontrada.');
        const ctx = buildCtx(room.playMode, nowMs);
        if (!room.memberIds.includes(auth.uid)) {
          return {
            archived: room.status === 'archived',
            room,
            matchResult: null,
            players: [] as RoomPlayer[],
          };
        }

        const remainingIds = room.memberIds.filter((uid) => uid !== auth.uid);
        const remainingPlayers = { ...room.players };
        delete remainingPlayers[auth.uid];
        tx.deleteSecret(code, auth.uid);

        if (remainingIds.length === 0) {
          const expiresAtMs = computeExpiresAt(room.playMode, 'archived', ctx.nowMs);
          const archivedRoom: RoomPublicDoc = {
            ...room,
            status: 'archived',
            isOpenInLobby: false,
            memberIds: [],
            players: {},
            updatedAtMs: ctx.nowMs,
            expiresAtMs,
          };
          tx.setRoom(code, archivedRoom);
          tx.deleteServerState(code);
          return {
            archived: true,
            room: archivedRoom,
            matchResult: null,
            players: [] as RoomPlayer[],
          };
        }

        const nextHostId =
          room.hostId === auth.uid
            ? (Object.values(remainingPlayers).sort((a, b) => a.order - b.order)[0]?.uid ??
              remainingIds[0]!)
            : room.hostId;

        let nextStatus = room.status;
        let nextGameState = room.gameState;
        let nextTurn = room.turn;
        let nextWinner = room.winnerSummary;
        let matchResult = null;
        const allPlayers = Object.values(room.players);

        if (room.status === 'playing') {
          const engine = getGameEngine(room.gameType);
          const serverDoc = await tx.getServerState(code);
          if (engine?.onPlayerLeave && serverDoc) {
            const adapted = engine.onPlayerLeave(serverDoc.state, auth.uid, ctx);
            const winner = engine.checkWinner(adapted, ctx);
            nextStatus = winner?.finished ? 'finished' : 'playing';
            nextGameState = engine.projectPublicState(adapted);
            nextTurn = engine.getTurnSummary(adapted);
            nextWinner = winner?.finished ? winner : null;
            const expiresAtMs = computeExpiresAt(room.playMode, nextStatus, ctx.nowMs);
            tx.setServerState(code, {
              ...serverDoc,
              version: serverDoc.version + 1,
              state: adapted,
              updatedAtMs: ctx.nowMs,
              expiresAtMs,
            });
            for (const uid of remainingIds) {
              const secretData = engine.projectPlayerSecret(adapted, uid);
              if (secretData) {
                tx.setSecret(code, uid, {
                  roomId: code,
                  userId: uid,
                  gameType: room.gameType,
                  roundNumber: room.roundNumber,
                  data: secretData,
                  updatedAtMs: ctx.nowMs,
                  expiresAtMs,
                });
              }
            }
            if (winner?.finished) {
              matchResult = engine.extractMatchResult(adapted, allPlayers, ctx);
            }
          }
        }

        const expiresAtMs = computeExpiresAt(room.playMode, nextStatus, ctx.nowMs);
        const updated: RoomPublicDoc = {
          ...room,
          status: nextStatus,
          isOpenInLobby: computeIsOpenInLobby(room.visibility, nextStatus),
          hostId: nextHostId,
          memberIds: remainingIds,
          players: remainingPlayers,
          gameState: nextGameState,
          turn: nextTurn,
          winnerSummary: nextWinner,
          updatedAtMs: ctx.nowMs,
          expiresAtMs,
        };
        tx.setRoom(code, updated);
        return { archived: false, room: updated, matchResult, players: allPlayers };
      });

      if (txResult.matchResult) {
        await onMatchFinished(txResult.matchResult, {
          roomCode: code,
          players: txResult.players,
        });
      }
      return { archived: txResult.archived, room: txResult.room };
    },

    async rematch(auth: AuthContext, rawCode: string): Promise<RoomPublicDoc> {
      const code = normalizeRoomCode(rawCode);
      const nowMs = now();

      return repo.runTransaction(async (tx) => {
        const room = await tx.getRoom(code);
        if (!room) throw new AppError(404, 'ROOM_NOT_FOUND', 'Sala no encontrada.');
        if (room.hostId !== auth.uid) {
          throw new AppError(403, 'HOST_ONLY', 'Solo el anfitrión puede preparar la revancha.');
        }
        if (room.status !== 'finished') {
          throw new AppError(409, 'INVALID_STATUS', 'La partida aún no ha finalizado.');
        }

        const expiresAtMs = computeExpiresAt(room.playMode, 'waiting', nowMs);
        for (const uid of room.memberIds) {
          tx.deleteSecret(code, uid);
        }
        tx.deleteServerState(code);

        const updated: RoomPublicDoc = {
          ...room,
          status: 'waiting',
          isOpenInLobby: computeIsOpenInLobby(room.visibility, 'waiting'),
          turn: null,
          gameState: null,
          winnerSummary: null,
          roundNumber: room.roundNumber + 1,
          updatedAtMs: nowMs,
          expiresAtMs,
        };
        tx.setRoom(code, updated);
        return updated;
      });
    },

    async archiveRoom(auth: AuthContext, rawCode: string): Promise<RoomPublicDoc> {
      const code = normalizeRoomCode(rawCode);
      const nowMs = now();

      return repo.runTransaction(async (tx) => {
        const room = await tx.getRoom(code);
        if (!room) throw new AppError(404, 'ROOM_NOT_FOUND', 'Sala no encontrada.');
        if (room.hostId !== auth.uid && !auth.isAdmin) {
          throw new AppError(403, 'FORBIDDEN', 'Solo el anfitrión o un administrador pueden cerrar la sala.');
        }

        for (const uid of room.memberIds) {
          tx.deleteSecret(code, uid);
        }
        tx.deleteServerState(code);

        const archived: RoomPublicDoc = {
          ...room,
          status: 'archived',
          isOpenInLobby: false,
          memberIds: [],
          players: {},
          gameState: null,
          winnerSummary: null,
          discordTableId: null,
          discordTableSnapshot: null,
          turn: null,
          updatedAtMs: nowMs,
          expiresAtMs: computeExpiresAt(room.playMode, 'archived', nowMs),
        };
        tx.setRoom(code, archived);
        return archived;
      });
    },
  };
}

export const roomService = createRoomService({ repo: firestoreRoomRepository });
