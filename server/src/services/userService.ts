import crypto from 'node:crypto';
import type { SessionResponse, ThemePreference, UserProfile } from '@salon/shared';
import { db } from '../config/firebase.js';
import { env } from '../config/env.js';
import { isVerifiedGoogleAuth, type AuthContext } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';

const USERS_COL = 'users';

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const snap = await db.collection(USERS_COL).doc(uid).get();
  if (!snap.exists) return null;
  return snap.data() as UserProfile;
}

export async function syncSession(
  auth: AuthContext,
  overrideDisplayName?: string
): Promise<SessionResponse> {
  const nowMs = Date.now();
  const ref = db.collection(USERS_COL).doc(auth.uid);
  const accessCodeRequired = env.salonAccessCode.length > 0;

  const profile = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const existing = snap.exists ? (snap.data() as UserProfile) : null;

    const cleanOverride = overrideDisplayName?.trim().slice(0, 30);
    const displayName =
      cleanOverride && cleanOverride.length >= 2
        ? cleanOverride
        : existing?.displayName || auth.name;

    const role = auth.isAdmin ? 'admin' : 'member';
    const salonUnlocked = auth.isGuest
      ? false
      : !accessCodeRequired || auth.isAdmin || Boolean(existing?.salonUnlocked);

    const next: UserProfile = {
      uid: auth.uid,
      displayName,
      photoURL: auth.isGuest ? null : auth.picture ?? existing?.photoURL ?? null,
      email: auth.isGuest ? null : auth.email ?? existing?.email ?? null,
      isGuest: auth.isGuest,
      role,
      salonUnlocked,
      preferences: existing?.preferences ?? { theme: 'dark' },
      createdAtMs: existing?.createdAtMs ?? nowMs,
      lastSeenAtMs: nowMs,
    };

    tx.set(ref, next);
    return next;
  });

  return {
    uid: profile.uid,
    displayName: profile.displayName,
    photoURL: profile.photoURL,
    isGuest: profile.isGuest,
    role: profile.role,
    salonUnlocked: profile.salonUnlocked,
    canAccessSalonQueries: Boolean(
      auth.provider === 'google.com' && auth.emailVerified && profile.salonUnlocked
    ),
    requiresAccessCode: !auth.isGuest && accessCodeRequired && !profile.salonUnlocked,
    preferences: profile.preferences,
  };
}

export async function unlockSalon(auth: AuthContext, accessCode: string): Promise<SessionResponse> {
  if (auth.isGuest) {
    throw new AppError(403, 'GOOGLE_ACCOUNT_REQUIRED', 'Los invitados entran directamente con código de sala.');
  }
  if (!env.salonAccessCode) {
    return syncSession(auth);
  }
  if (!safeEqual(accessCode.trim(), env.salonAccessCode)) {
    throw new AppError(403, 'INVALID_ACCESS_CODE', 'La clave del salón no es correcta.');
  }

  const ref = db.collection(USERS_COL).doc(auth.uid);
  const nowMs = Date.now();
  await ref.set({ salonUnlocked: true, lastSeenAtMs: nowMs }, { merge: true });
  return syncSession(auth);
}

export async function updateUserPreferences(
  auth: AuthContext,
  prefs: { theme: ThemePreference }
): Promise<{ theme: ThemePreference }> {
  const ref = db.collection(USERS_COL).doc(auth.uid);
  const snap = await ref.get();
  if (!snap.exists) {
    await syncSession(auth);
  }
  await ref.update({ preferences: { theme: prefs.theme }, lastSeenAtMs: Date.now() });
  return prefs;
}

export async function isSalonUnlockedForUser(auth: AuthContext): Promise<boolean> {
  if (!isVerifiedGoogleAuth(auth)) return false;
  if (!env.salonAccessCode || auth.isAdmin) return true;
  const profile = await getUserProfile(auth.uid);
  return Boolean(profile?.salonUnlocked);
}
