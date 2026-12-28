import { z } from 'zod';

const DISCORD_HTTPS_INVITE_REGEX = /^https:\/\/(discord\.gg|discord\.com\/invite)\/[A-Za-z0-9_-]{2,64}$/;

export interface DiscordTable {
  id: string;
  name: string;
  inviteUrl: string;
  order: number;
  active: boolean;
  updatedAtMs: number;
}

export const DiscordTableIdSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9-]{2,40}$/, 'Usa solo letras minúsculas, números y guiones.');

export const DiscordInviteUrlSchema = z
  .string()
  .trim()
  .max(256)
  .regex(
    DISCORD_HTTPS_INVITE_REGEX,
    'El enlace debe ser HTTPS permanente (https://discord.gg/... o https://discord.com/invite/...).'
  );

export const DiscordTableInputSchema = z.object({
  id: DiscordTableIdSchema.optional(),
  name: z.string().trim().min(2, 'Nombre demasiado corto.').max(48, 'Máximo 48 caracteres.'),
  inviteUrl: DiscordInviteUrlSchema,
  order: z.number().int().min(0).max(99).default(0),
  active: z.boolean().default(true),
});

export type DiscordTableInput = z.infer<typeof DiscordTableInputSchema>;

export interface CreateRoomWebhookPayload {
  roomCode: string;
  gameName: string;
  hostName: string;
  discordTableName: string | null;
  roomUrl: string;
}
