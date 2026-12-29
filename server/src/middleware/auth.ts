import type { NextFunction, Request, Response } from 'express';
import { adminAuth } from '../config/firebase.js';
import { env } from '../config/env.js';
import { AppError } from './errorHandler.js';

export interface AuthContext {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  name: string;
  picture: string | null;
  provider: string;
  isGuest: boolean;
  isAdmin: boolean;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError(401, 'UNAUTHENTICATED', 'Inicia sesión para continuar.');
    }

    const idToken = authHeader.slice('Bearer '.length).trim();
    if (!idToken) {
      throw new AppError(401, 'UNAUTHENTICATED', 'Token de sesión ausente.');
    }

    const decoded = await adminAuth.verifyIdToken(idToken);
    const provider = decoded.firebase?.sign_in_provider ?? '';
    const isGuest = provider === 'anonymous';
    const email = typeof decoded.email === 'string' ? decoded.email.toLowerCase() : null;
    const emailVerified = Boolean(decoded.email_verified);
    const isAdmin = Boolean(
      !isGuest &&
        provider === 'google.com' &&
        email &&
        emailVerified &&
        env.adminEmails.has(email)
    );

    const fallbackName = isGuest ? 'Invitado' : email?.split('@')[0] || 'Jugador';
    const displayName =
      typeof decoded.name === 'string' && decoded.name.trim().length > 0
        ? decoded.name.trim().slice(0, 30)
        : fallbackName.slice(0, 30);

    req.auth = {
      uid: decoded.uid,
      email,
      emailVerified,
      name: displayName,
      picture: typeof decoded.picture === 'string' ? decoded.picture : null,
      provider,
      isGuest,
      isAdmin,
    };

    next();
  } catch (err) {
    if (err instanceof AppError) {
      next(err);
      return;
    }
    next(new AppError(401, 'INVALID_TOKEN', 'La sesión ha caducado. Vuelve a iniciar sesión.'));
  }
}

export function isVerifiedGoogleAuth(auth: AuthContext): boolean {
  return !auth.isGuest && auth.provider === 'google.com' && auth.emailVerified;
}

export function requireGoogleUser(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  if (!req.auth) {
    next(new AppError(401, 'UNAUTHENTICATED', 'Inicia sesión para continuar.'));
    return;
  }
  if (!isVerifiedGoogleAuth(req.auth)) {
    next(
      new AppError(
        403,
        'GOOGLE_ACCOUNT_REQUIRED',
        'Esta función requiere iniciar sesión con tu cuenta de Google.'
      )
    );
    return;
  }
  next();
}

export function requireAdmin(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  if (!req.auth || !req.auth.isAdmin) {
    next(new AppError(403, 'FORBIDDEN', 'Solo los administradores pueden realizar esta acción.'));
    return;
  }
  next();
}
