import { Router } from 'express';
import { DiscordTableIdSchema, DiscordTableInputSchema } from '@salon/shared';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  deleteDiscordTable,
  listDiscordTables,
  upsertDiscordTable,
} from '../services/discordService.js';

export const discordRouter = Router();

discordRouter.get('/discord/tables', requireAuth, async (_req, res, next) => {
  try {
    const tables = await listDiscordTables();
    res.json({ tables });
  } catch (err) {
    next(err);
  }
});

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
