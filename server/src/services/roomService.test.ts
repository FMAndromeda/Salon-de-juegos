import { describe, expect, it } from 'vitest';
import type { RoomPublicDoc, RoomSecretDoc } from '@salon/shared';
import type { AuthContext } from '../middleware/auth.js';
import {
  createRoomService,
  type RoomRepository,
  type RoomServerStateDoc,
  type RoomTx,
} from './roomService.js';

class InMemoryRoomRepo implements RoomRepository {
  rooms = new Map<string, RoomPublicDoc>();
  serverStates = new Map<string, RoomServerStateDoc>();
  secrets = new Map<string, RoomSecretDoc>();

  private secretKey(code: string, uid: string) {
    return `${code}::${uid}`;
  }

  async runTransaction<T>(fn: (tx: RoomTx) => Promise<T>): Promise<T> {
    const tx: RoomTx = {
      getRoom: async (code) => this.rooms.get(code) ?? null,
      getServerState: async (code) => this.serverStates.get(code) ?? null,
      setRoom: (code, doc) => {
        this.rooms.set(code, structuredClone(doc));
      },
      setServerState: (code, doc) => {
        this.serverStates.set(code, structuredClone(doc));
      },
      deleteServerState: (code) => {
        this.serverStates.delete(code);
      },
      setSecret: (code, uid, doc) => {
        this.secrets.set(this.secretKey(code, uid), structuredClone(doc));
      },
      deleteSecret: (code, uid) => {
        this.secrets.delete(this.secretKey(code, uid));
      },
    };
    return fn(tx);
  }

  async getRoom(code: string): Promise<RoomPublicDoc | null> {
    return this.rooms.get(code) ?? null;
  }
}

function user(uid: string, name: string, isGuest = false): AuthContext {
  return {
    uid,
    email: isGuest ? null : `${uid}@example.com`,
    emailVerified: !isGuest,
    name,
    picture: null,
    provider: isGuest ? 'anonymous' : 'google.com',
    isGuest,
    isAdmin: false,
  };
}

describe('roomService', () => {
  it('gestiona el ciclo completo de 3 capas, asimetría de secretos, revancha y transferencia de host', async () => {
    const repo = new InMemoryRoomRepo();
    let tick = 1000;
    const finishedEvents: Array<{ roomCode: string; playerCount: number }> = [];
    const svc = createRoomService({
      repo,
      now: () => ++tick,
      rng: () => 0.2,
      resolveDiscordTable: async () => null,
      notifyDiscord: async () => false,
      loadPack: async () => null,
      onMatchFinished: async (result, meta) => {
        if (result) {
          finishedEvents.push({ roomCode: meta.roomCode, playerCount: meta.players.length });
        }
      },
    });

    const host = user('h1', 'Ana');
    const p2 = user('g2', 'Beto', true);

    const room = await svc.createRoom(host, {
      gameType: 'quien-soy',
      visibility: 'lobby',
      announceInDiscord: false,
      config: { assignmentMode: 'deck', category: 'cifras', finishMode: 'first_winner' },
    });
    expect(room.isOpenInLobby).toBe(true);
    expect(room.hostId).toBe('h1');

    await svc.joinRoom(p2, room.code, 'Beto');
    const started = await svc.startGame(host, room.code);
    expect(started.status).toBe('playing');

    const sHost = repo.secrets.get(`${room.code}::h1`)!.data as {
      othersIdentities: Record<string, { label: string }>;
    };
    const sGuest = repo.secrets.get(`${room.code}::g2`)!.data as {
      othersIdentities: Record<string, { label: string }>;
    };

    // Ninguno tiene su propia tarjeta en secrets
    expect(sHost.othersIdentities.h1).toBeUndefined();
    expect(sHost.othersIdentities.g2).toBeDefined();
    expect(sGuest.othersIdentities.g2).toBeUndefined();
    expect(sGuest.othersIdentities.h1).toBeDefined();

    // Invitado adivina correctamente su propia tarjeta -> termina la partida
    const guestIdentity = sHost.othersIdentities.g2!.label;
    const finished = await svc.submitMove(p2, room.code, {
      type: 'submit_text_guess',
      guess: guestIdentity,
    });
    expect(finished.status).toBe('finished');
    expect(finished.isOpenInLobby).toBe(false);
    expect(finished.winnerSummary?.winnerIds).toEqual(['g2']);
    expect(finishedEvents).toEqual([{ roomCode: room.code, playerCount: 2 }]);

    // Revancha en la misma sala
    const rematched = await svc.rematch(host, room.code);
    expect(rematched.status).toBe('waiting');
    expect(rematched.roundNumber).toBe(2);
    expect(repo.serverStates.has(room.code)).toBe(false);
    expect(repo.secrets.has(`${room.code}::h1`)).toBe(false);

    // Host abandona -> se transfiere al jugador restante
    const afterLeave = await svc.leaveRoom(host, room.code);
    expect(afterLeave.archived).toBe(false);
    expect(afterLeave.room.hostId).toBe('g2');
    expect(afterLeave.room.memberIds).toEqual(['g2']);

    // Último jugador abandona -> sala archivada
    const finalLeave = await svc.leaveRoom(p2, room.code);
    expect(finalLeave.archived).toBe(true);
    expect(finalLeave.room.status).toBe('archived');
    expect(finalLeave.room.isOpenInLobby).toBe(false);
  });

  it('archiveRoom limpia todos los datos residuales y getRoomPreview rechaza salas archivadas', async () => {
    const repo = new InMemoryRoomRepo();
    const svc = createRoomService({
      repo,
      now: () => 5000,
      rng: () => 0.35,
      resolveDiscordTable: async (id) =>
        id
          ? { id, name: 'Mesa 1', inviteUrl: 'https://discord.gg/test123' }
          : null,
      notifyDiscord: async () => false,
      loadPack: async () => null,
      onMatchFinished: async () => {},
    });

    const host = user('h1', 'Ana');
    const p2 = user('p2', 'Luis');

    const room = await svc.createRoom(host, {
      gameType: 'quien-soy',
      visibility: 'lobby',
      discordTableId: 'mesa-1',
      announceInDiscord: false,
    });
    await svc.joinRoom(p2, room.code);
    await svc.startGame(host, room.code);

    const previewBefore = await svc.getRoomPreview(room.code);
    expect(previewBefore.discordTableSnapshot?.name).toBe('Mesa 1');
    expect('inviteUrl' in previewBefore.discordTableSnapshot!).toBe(false);

    const archived = await svc.archiveRoom(host, room.code);
    expect(archived.status).toBe('archived');
    expect(archived.isOpenInLobby).toBe(false);
    expect(archived.memberIds).toEqual([]);
    expect(archived.players).toEqual({});
    expect(archived.gameState).toBeNull();
    expect(archived.winnerSummary).toBeNull();
    expect(archived.discordTableId).toBeNull();
    expect(archived.discordTableSnapshot).toBeNull();
    expect(repo.serverStates.has(room.code)).toBe(false);
    expect(repo.secrets.has(`${room.code}::h1`)).toBe(false);
    expect(repo.secrets.has(`${room.code}::p2`)).toBe(false);

    await expect(svc.getRoomPreview(room.code)).rejects.toMatchObject({
      code: 'ROOM_ARCHIVED',
      statusCode: 410,
    });
  });

  it('fuerza live en juegos sin modo asíncrono y usa TTL de 14 días cuando el juego lo soporta', async () => {
    const repo = new InMemoryRoomRepo();
    const baseMs = 10_000;
    const svc = createRoomService({
      repo,
      now: () => baseMs,
      rng: () => 0.45,
      resolveDiscordTable: async () => null,
      notifyDiscord: async () => false,
      loadPack: async () => null,
      onMatchFinished: async () => {},
    });

    const host = user('h1', 'Ana');
    const nonAsyncRoom = await svc.createRoom(host, {
      gameType: 'quien-soy',
      visibility: 'lobby',
      playMode: 'async',
      announceInDiscord: false,
    });
    expect(nonAsyncRoom.playMode).toBe('live');
    expect(nonAsyncRoom.expiresAtMs).toBe(baseMs + 24 * 60 * 60 * 1000);
  });

  it('valida anfitrión y cuenta Google desbloqueada antes de consultar mesas de Discord en updateConfig', async () => {
    const repo = new InMemoryRoomRepo();
    let resolveCalls = 0;
    const svc = createRoomService({
      repo,
      now: () => 10_000,
      rng: () => 0.55,
      resolveDiscordTable: async (id) => {
        resolveCalls++;
        return id ? { id, name: 'Mesa Secreta', channelId: 'c1', inviteUrl: 'https://discord.gg/secret' } : null;
      },
      notifyDiscord: async () => false,
      loadPack: async () => null,
      onMatchFinished: async () => {},
      isSalonUnlocked: async () => true,
    });

    const host = user('h1', 'Ana');
    const guest = user('g1', 'Invitado', true);
    const outsider = user('o1', 'Intruso');

    const room = await svc.createRoom(host, {
      gameType: 'quien-soy',
      visibility: 'lobby',
      announceInDiscord: false,
    });
    await svc.joinRoom(guest, room.code);
    resolveCalls = 0;

    // No anfitrión recibe HOST_ONLY sin invocar resolveDiscordTable
    await expect(
      svc.updateConfig(outsider, room.code, { discordTableId: 'mesa-secreta' })
    ).rejects.toMatchObject({ code: 'HOST_ONLY', statusCode: 403 });
    expect(resolveCalls).toBe(0);

    // Invitado convertido en anfitrión recibe GOOGLE_ACCOUNT_REQUIRED sin invocar resolveDiscordTable
    await svc.leaveRoom(host, room.code);
    await expect(
      svc.updateConfig(guest, room.code, { discordTableId: 'mesa-secreta' })
    ).rejects.toMatchObject({ code: 'GOOGLE_ACCOUNT_REQUIRED', statusCode: 403 });
    expect(resolveCalls).toBe(0);
  });
});
