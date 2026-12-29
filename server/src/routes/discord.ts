import { Router } from 'express';
import { DiscordTableIdSchema, DiscordTableInputSchema } from '@salon/shared';
import { requireAdmin, requireAuth, requireGoogleUser } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { createRateLimiter } from '../middleware/rateLimit.js';
import {
  deleteDiscordTable,
  listDiscordTables,
  upsertDiscordTable,
} from '../services/discordService.js';
import { isSalonUnlockedForUser } from '../services/userService.js';

export const discordRouter = Router();

const discordReadLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 60,
  keyPrefix: 'discord_read',
});

discordRouter.get(
  '/discord/tables',
  requireAuth,
  requireGoogleUser,
  discordReadLimiter,
  async (req, res, next) => {
    try {
      const unlocked = await isSalonUnlockedForUser(req.auth!);
      if (!unlocked) {
        throw new AppError(403, 'SALON_LOCKED', 'Introduce primero la clave del salón.');
      }
      const tables = await listDiscordTables({ onlyActive: !req.auth!.isAdmin });
      res.json({ tables });
    } catch (err) {
      next(err);
    }
  }
);

discordRouter.post('/admin/discord/tables', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const input = DiscordTableInputSchema.parse(req.body);
    const table = await upsertDiscordTable(input);
    res.status(201).json({ table });
  } catch (err) {
    next(err);
  }
});

discordRouter.delete('/admin/discord/tables/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const parsed = DiscordTableIdSchema.safeParse(req.params.id);
    if (!parsed.success) {
      throw new AppError(400, 'INVALID_TABLE_ID', 'ID de mesa inválido.');
    }
    await deleteDiscordTable(parsed.data);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
