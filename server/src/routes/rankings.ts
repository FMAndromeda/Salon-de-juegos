import { Router } from 'express';
import { requireAuth, requireGoogleUser } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { getSeasonDetail, listSeasons } from '../services/statsService.js';
import { isSalonUnlockedForUser } from '../services/userService.js';

export const rankingsRouter = Router();

rankingsRouter.get('/rankings/seasons', requireAuth, requireGoogleUser, async (req, res, next) => {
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
});

rankingsRouter.get('/rankings/seasons/:seasonId', requireAuth, requireGoogleUser, async (req, res, next) => {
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
});
