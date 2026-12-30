import { z } from 'zod';
import type { EngineFamily, GameType, TurnSummary, WinnerCheckResult } from './game.js';

export type RoomStatus = 'waiting' | 'playing' | 'finished' | 'archived';
export type RoomVisibility = 'lobby' | 'code_only';
export type PlayMode = 'live' | 'async';

export interface DiscordTableSnapshot {
  id: string;
  name: string;
  inviteUrl: string;
}

export interface RoomPlayer {
  uid: string;
  displayName: string;
  photoURL: string | null;
  isGuest: boolean;
  order: number;
  teamId: string | null;
  ready: boolean;
  joinedAtMs: number;
}

export interface RoomPublicDoc<
  TConfig = Record<string, unknown>,
  TPublicState = Record<string, unknown>
> {
  id: string;
  code: string;
  gameType: GameType;
  engineFamily: EngineFamily;
  status: RoomStatus;
  visibility: RoomVisibility;
  isOpenInLobby: boolean;
  playMode: PlayMode;
  hostId: string;
  memberIds: string[];
  players: Record<string, RoomPlayer>;
  maxPlayers: number;
  config: TConfig;
  discordTableId: string | null;
  discordTableSnapshot: DiscordTableSnapshot | null;
  turn: TurnSummary | null;
  gameState: TPublicState | null;
  winnerSummary: WinnerCheckResult | null;
  roundNumber: number;
  createdAtMs: number;
  updatedAtMs: number;
  expiresAtMs: number;
}

export interface RoomPreview {
  code: string;
  gameType: GameType;
  gameName: string;
  status: RoomStatus;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  discordTableSnapshot: Pick<DiscordTableSnapshot, 'id' | 'name'> | null;
  isJoinable: boolean;
}

export interface RoomSecretDoc<TSecret = Record<string, unknown>> {
  roomId: string;
  userId: string;
  gameType: GameType;
  roundNumber: number;
  data: TSecret;
  updatedAtMs: number;
  expiresAtMs: number;
}

export const DisplayNameSchema = z
  .string()
  .trim()
  .min(2, 'El apodo debe tener al menos 2 caracteres.')
  .max(30, 'El apodo no puede superar 30 caracteres.');

export const RoomVisibilitySchema = z.enum(['lobby', 'code_only']);

export const CreateRoomInputSchema = z.object({
  gameType: z.enum([
    'impostor',
    'quien-soy',
    'wordle-race',
    'sudoku-race',
    'trivial',
    'pasapalabra',
    'oca',
    'parchis',
    'domino',
    'ajedrez',
    'coop-geo',
    'coop-history',
    'coop-cinema',
    'hundir-flota',
    'conquista-hex',
    'connections-race',
  ]),
  visibility: RoomVisibilitySchema.default('lobby'),
  playMode: z.enum(['live', 'async']).optional().default('live'),
  discordTableId: z.string().trim().min(1).max(64).nullable().optional(),
  announceInDiscord: z.boolean().optional().default(false),
  config: z.record(z.unknown()).optional(),
  displayName: DisplayNameSchema.optional(),
});

export type CreateRoomInput = z.infer<typeof CreateRoomInputSchema>;

export const JoinRoomInputSchema = z.object({
  displayName: DisplayNameSchema.optional(),
});

export type JoinRoomInput = z.infer<typeof JoinRoomInputSchema>;

export const UpdateRoomConfigInputSchema = z.object({
  config: z.record(z.unknown()).optional(),
  visibility: RoomVisibilitySchema.optional(),
  playMode: z.enum(['live', 'async']).optional(),
  discordTableId: z.string().trim().min(1).max(64).nullable().optional(),
});

export type UpdateRoomConfigInput = z.infer<typeof UpdateRoomConfigInputSchema>;

export const SubmitMoveInputSchema = z.object({
  move: z.record(z.unknown()),
});

export type SubmitMoveInput = z.infer<typeof SubmitMoveInputSchema>;

export const SetPlayerTeamInputSchema = z.object({
  targetUid: z.string().trim().min(1).max(128).optional(),
  teamId: z.string().trim().min(1).max(32).nullable(),
});

export type SetPlayerTeamInput = z.infer<typeof SetPlayerTeamInputSchema>;
