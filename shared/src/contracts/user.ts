import { z } from 'zod';

export type UserRole = 'member' | 'admin';
export type ThemePreference = 'dark' | 'light';

export interface UserPreferences {
  theme: ThemePreference;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  photoURL: string | null;
  email: string | null;
  isGuest: boolean;
  role: UserRole;
  salonUnlocked: boolean;
  preferences: UserPreferences;
  createdAtMs: number;
  lastSeenAtMs: number;
}

export interface SessionResponse {
  uid: string;
  displayName: string;
  photoURL: string | null;
  isGuest: boolean;
  role: UserRole;
  salonUnlocked: boolean;
  canAccessSalonQueries: boolean;
  requiresAccessCode: boolean;
  preferences: UserPreferences;
}

export const UpdatePreferencesSchema = z.object({
  theme: z.enum(['dark', 'light']),
});

export const UnlockSalonSchema = z.object({
  accessCode: z.string().trim().min(1, 'Introduce la clave del salón.').max(64),
});
