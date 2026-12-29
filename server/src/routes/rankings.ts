import { Router } from 'express';
import { requireAuth, requireGoogleUser } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { createRateLimiter } from '../middleware/rateLimit.js';
import { getSeasonDetail, listGroupRecords, listSeasons } from '../services/statsService.js';
import { isSalonUnlockedForUser } from '../services/userService.js';

export const rankingsRouter = Router();

const rankingsLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 60,
  keyPrefix: 'rankings_read',
});

rankingsRouter.get(
  '/rankings/group-records',
  requireAuth,
  requireGoogleUser,
  rankingsLimiter,
  async (req, res, next) => {
    try {
      const unlocked = await isSalonUnlockedForUser(req.auth!);
      if (!unlocked) {
        throw new AppError(403, 'SALON_LOCKED', 'Introduce primero la clave del salón.');
      }
      const records = await listGroupRecords();
      res.json({ records });
    } catch (err) {
      next(err);
    }
  }
);

rankingsRouter.get(
  '/rankings/seasons',
  requireAuth,
  requireGoogleUser,
  rankingsLimiter,
  async (req, res, next) => {
    try {
      const unlocked = await isSalonUnlockedForUser(req.auth!);
      if (!unlocked) {
        throw new AppError(403, 'SALON_LOCKED', 'Introduce primero la clave del salón.');
      }
      const seasons = await listSeasons();
      res.json({ seasons });
    } catch (err) {
      next(err);
    }
  }
);

rankingsRouter.get(
  '/rankings/seasons/:seasonId',
  requireAuth,
  requireGoogleUser,
  rankingsLimiter,
  async (req, res, next) => {
    try {
      const unlocked = await isSalonUnlockedForUser(req.auth!);
      if (!unlocked) {
        throw new AppError(403, 'SALON_LOCKED', 'Introduce primero la clave del salón.');
      }
      const seasonId = String(req.params.seasonId);
      if (!/^(all-time|\d{4}-\d{2})$/.test(seasonId)) {
        throw new AppError(400, 'INVALID_SEASON', 'Temporada no válida.');
      }
      const detail = await getSeasonDetail(seasonId);
      res.json(detail);
    } catch (err) {
      next(err);
    }
  }
);
