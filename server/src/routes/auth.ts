import { Router } from 'express';
import { z } from 'zod';
import { DisplayNameSchema, UnlockSalonSchema, UpdatePreferencesSchema } from '@salon/shared';
import { requireAuth, requireGoogleUser } from '../middleware/auth.js';
import { createRateLimiter } from '../middleware/rateLimit.js';
import { syncSession, unlockSalon, updateUserPreferences } from '../services/userService.js';

export const authRouter = Router();

const authLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 25, keyPrefix: 'auth' });
const SessionBodySchema = z.object({ displayName: DisplayNameSchema.optional() }).optional();

authRouter.post('/auth/session', authLimiter, requireAuth, async (req, res, next) => {
  try {
    const body = SessionBodySchema.parse(req.body);
    const session = await syncSession(req.auth!, body?.displayName);
    res.json(session);
  } catch (err) {
    next(err);
  }
});

authRouter.post('/auth/unlock', authLimiter, requireAuth, requireGoogleUser, async (req, res, next) => {
  try {
    const { accessCode } = UnlockSalonSchema.parse(req.body);
    const session = await unlockSalon(req.auth!, accessCode);
    res.json(session);
  } catch (err) {
    next(err);
  }
});

authRouter.patch('/me/preferences', authLimiter, requireAuth, async (req, res, next) => {
  try {
    const prefs = UpdatePreferencesSchema.parse(req.body);
    const saved = await updateUserPreferences(req.auth!, prefs);
    res.json({ preferences: saved });
  } catch (err) {
    next(err);
  }
});
