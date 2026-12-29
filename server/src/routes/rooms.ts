import { Router } from 'express';
import {
  CreateRoomInputSchema,
  JoinRoomInputSchema,
  SetPlayerTeamInputSchema,
  SubmitMoveInputSchema,
  UpdateRoomConfigInputSchema,
  isValidRoomCode,
  normalizeRoomCode,
} from '@salon/shared';
import { requireAuth, requireGoogleUser } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { createRateLimiter } from '../middleware/rateLimit.js';
import { roomService } from '../services/roomService.js';
import { isSalonUnlockedForUser } from '../services/userService.js';

export const roomsRouter = Router();

const createLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 12, keyPrefix: 'room_create' });
const moveLimiter = createRateLimiter({ windowMs: 10_000, maxRequests: 30, keyPrefix: 'room_move' });
const previewLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 40, keyPrefix: 'room_preview' });

function parseCodeParam(raw: unknown): string {
  const code = normalizeRoomCode(String(raw ?? ''));
  if (!isValidRoomCode(code)) {
    throw new AppError(400, 'INVALID_ROOM_CODE', 'El código debe tener 6 caracteres válidos.');
  }
  return code;
}

roomsRouter.get('/rooms/:code/preview', previewLimiter, async (req, res, next) => {
  try {
    const code = parseCodeParam(req.params.code);
    const preview = await roomService.getRoomPreview(code);
    res.json(preview);
  } catch (err) {
    next(err);
  }
});

roomsRouter.post('/rooms', requireAuth, requireGoogleUser, createLimiter, async (req, res, next) => {
  try {
    const unlocked = await isSalonUnlockedForUser(req.auth!);
    if (!unlocked) {
      throw new AppError(403, 'SALON_LOCKED', 'Introduce primero la clave de acceso al salón.');
    }
    const input = CreateRoomInputSchema.parse(req.body);
    const proto = req.headers['x-forwarded-proto']?.toString().split(',')[0]?.trim() || req.protocol;
    const host = req.headers['x-forwarded-host']?.toString().split(',')[0]?.trim() || req.get('host');
    const requestOrigin = host ? `${proto}://${host}` : undefined;

    const room = await roomService.createRoom(req.auth!, input, { requestOrigin });
    res.status(201).json({ room });
  } catch (err) {
    next(err);
  }
});

roomsRouter.post('/rooms/:code/join', requireAuth, moveLimiter, async (req, res, next) => {
  try {
    const code = parseCodeParam(req.params.code);
    const input = JoinRoomInputSchema.parse(req.body ?? {});
    const room = await roomService.joinRoom(req.auth!, code, input.displayName);
    res.json({ room });
  } catch (err) {
    next(err);
  }
});

roomsRouter.patch('/rooms/:code/config', requireAuth, moveLimiter, async (req, res, next) => {
  try {
    const code = parseCodeParam(req.params.code);
    const input = UpdateRoomConfigInputSchema.parse(req.body ?? {});
    const room = await roomService.updateConfig(req.auth!, code, input);
    res.json({ room });
  } catch (err) {
    next(err);
  }
});

roomsRouter.patch('/rooms/:code/team', requireAuth, moveLimiter, async (req, res, next) => {
  try {
    const code = parseCodeParam(req.params.code);
    const input = SetPlayerTeamInputSchema.parse(req.body ?? {});
    const room = await roomService.setPlayerTeam(req.auth!, code, input);
    res.json({ room });
  } catch (err) {
    next(err);
  }
});

roomsRouter.post('/rooms/:code/start', requireAuth, moveLimiter, async (req, res, next) => {
  try {
    const code = parseCodeParam(req.params.code);
    const room = await roomService.startGame(req.auth!, code);
    res.json({ room });
  } catch (err) {
    next(err);
  }
});

roomsRouter.post('/rooms/:code/move', requireAuth, moveLimiter, async (req, res, next) => {
  try {
    const code = parseCodeParam(req.params.code);
    const { move } = SubmitMoveInputSchema.parse(req.body);
    const room = await roomService.submitMove(req.auth!, code, move);
    res.json({ room });
  } catch (err) {
    next(err);
  }
});

roomsRouter.post('/rooms/:code/tick', requireAuth, moveLimiter, async (req, res, next) => {
  try {
    const code = parseCodeParam(req.params.code);
    const room = await roomService.tickRoom(req.auth!, code);
    res.json({ room });
  } catch (err) {
    next(err);
  }
});

roomsRouter.post('/rooms/:code/leave', requireAuth, moveLimiter, async (req, res, next) => {
  try {
    const code = parseCodeParam(req.params.code);
    const result = await roomService.leaveRoom(req.auth!, code);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

roomsRouter.post('/rooms/:code/rematch', requireAuth, moveLimiter, async (req, res, next) => {
  try {
    const code = parseCodeParam(req.params.code);
    const room = await roomService.rematch(req.auth!, code);
    res.json({ room });
  } catch (err) {
    next(err);
  }
});

roomsRouter.post('/rooms/:code/archive', requireAuth, moveLimiter, async (req, res, next) => {
  try {
    const code = parseCodeParam(req.params.code);
    const room = await roomService.archiveRoom(req.auth!, code);
    res.json({ room });
  } catch (err) {
    next(err);
  }
});
