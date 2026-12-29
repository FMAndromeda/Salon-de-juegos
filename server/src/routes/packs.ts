import { Router } from 'express';
import { ContentPackInputSchema, PACK_GAME_TYPES, type PackGameType } from '@salon/shared';
import { requireAuth, requireGoogleUser } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { createRateLimiter } from '../middleware/rateLimit.js';
import {
  createPack,
  deletePack,
  getPackDoc,
  listPackSummaries,
  updatePack,
} from '../services/packService.js';
import { isSalonUnlockedForUser } from '../services/userService.js';

export const packsRouter = Router();

const packLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 25, keyPrefix: 'packs' });
const packReadLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 60,
  keyPrefix: 'packs_read',
});

function parsePackId(raw: unknown): string {
  const id = String(raw ?? '');
  if (!/^pack-[0-9a-f]{12}$/.test(id)) {
    throw new AppError(400, 'INVALID_PACK_ID', 'ID de banco no válido.');
  }
  return id;
}

async function ensureSalonAccess(req: Parameters<typeof isSalonUnlockedForUser>[0]) {
  const unlocked = await isSalonUnlockedForUser(req);
  if (!unlocked) {
    throw new AppError(403, 'SALON_LOCKED', 'Introduce primero la clave del salón.');
  }
}

packsRouter.get('/packs', requireAuth, requireGoogleUser, packReadLimiter, async (req, res, next) => {
  try {
    await ensureSalonAccess(req.auth!);
    const rawType = typeof req.query.gameType === 'string' ? req.query.gameType : undefined;
    const gameType =
      rawType && (PACK_GAME_TYPES as readonly string[]).includes(rawType)
        ? (rawType as PackGameType)
        : undefined;
    const packs = await listPackSummaries(gameType);
    res.json({ packs });
  } catch (err) {
    next(err);
  }
});

packsRouter.get('/packs/:id', requireAuth, requireGoogleUser, packReadLimiter, async (req, res, next) => {
  try {
    await ensureSalonAccess(req.auth!);
    const id = parsePackId(req.params.id);
    const pack = await getPackDoc(id);
    if (!pack) {
      throw new AppError(404, 'PACK_NOT_FOUND', 'Banco no encontrado.');
    }
    res.json({ pack });
  } catch (err) {
    next(err);
  }
});

packsRouter.post('/packs', requireAuth, requireGoogleUser, packLimiter, async (req, res, next) => {
  try {
    await ensureSalonAccess(req.auth!);
    const input = ContentPackInputSchema.parse(req.body);
    const pack = await createPack(req.auth!, input);
    res.status(201).json({ pack });
  } catch (err) {
    next(err);
  }
});

packsRouter.put('/packs/:id', requireAuth, requireGoogleUser, packLimiter, async (req, res, next) => {
  try {
    await ensureSalonAccess(req.auth!);
    const id = parsePackId(req.params.id);
    const input = ContentPackInputSchema.parse(req.body);
    const pack = await updatePack(req.auth!, id, input);
    res.json({ pack });
  } catch (err) {
    next(err);
  }
});

packsRouter.delete('/packs/:id', requireAuth, requireGoogleUser, packLimiter, async (req, res, next) => {
  try {
    await ensureSalonAccess(req.auth!);
    const id = parsePackId(req.params.id);
    await deletePack(req.auth!, id);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
