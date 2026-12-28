import type { NextFunction, Request, Response } from 'express';
import { AppError } from './errorHandler.js';

interface Bucket {
  count: number;
  resetAtMs: number;
}

/**
 * Limitador ligero en memoria por UID/IP para evitar abuso en una instancia Cloud Run.
 * Protege la cuota gratuita de Firestore ante bucles o spam accidental.
 */
export function createRateLimiter(options: {
  windowMs: number;
  maxRequests: number;
  keyPrefix: string;
}) {
  const buckets = new Map<string, Bucket>();

  return (req: Request, _res: Response, next: NextFunction): void => {
    const now = Date.now();
    // Limpieza ocasional para evitar crecimiento de memoria en sesiones largas
    if (buckets.size > 500) {
      for (const [k, b] of buckets.entries()) {
        if (b.resetAtMs <= now) buckets.delete(k);
      }
    }

    const identity = req.auth?.uid || req.ip || 'anon';
    const key = `${options.keyPrefix}:${identity}`;
    const existing = buckets.get(key);

    if (!existing || existing.resetAtMs <= now) {
      buckets.set(key, { count: 1, resetAtMs: now + options.windowMs });
      next();
      return;
    }

    if (existing.count >= options.maxRequests) {
      next(
        new AppError(
          429,
          'RATE_LIMITED',
          'Demasiadas acciones seguidas. Espera unos segundos e inténtalo de nuevo.'
        )
      );
      return;
    }

    existing.count += 1;
    next();
  };
}
