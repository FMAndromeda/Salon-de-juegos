import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut as fbSignOut, type User } from 'firebase/auth';
import type { SessionResponse, ThemePreference } from '@salon/shared';
import { apiRequest } from '../lib/api';
import {
  auth,
  loginAsAnonymousGuest,
  loginWithGooglePopup,
  type AuthActionError,
} from '../lib/firebase';
import { applyTheme, getInitialTheme } from '../lib/theme';

interface AuthContextValue {
  user: User | null;
  session: SessionResponse | null;
  loading: boolean;
  theme: ThemePreference;
  authError: AuthActionError | null;
  clearAuthError: () => void;
  signInWithGoogle: () => Promise<boolean>;
  signInAsGuest: (displayName: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  unlockSalon: (accessCode: string) => Promise<void>;
  toggleTheme: () => Promise<void>;
  refreshSession: (displayName?: string) => Promise<SessionResponse | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<SessionResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [theme, setTheme] = useState<ThemePreference>(() => getInitialTheme());
  const [authError, setAuthError] = useState<AuthActionError | null>(null);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const syncWithBackend = useCallback(async (fbUser: User, displayName?: string) => {
    const token = await fbUser.getIdToken();
    const res = await fetch('/api/auth/session', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(displayName ? { displayName } : {}),
    });
    if (!res.ok) {
      throw new Error('No se pudo cargar el perfil de usuario.');
    }
    const data = (await res.json()) as SessionResponse;
    setSession(data);
    if (data.preferences?.theme) {
      setTheme(data.preferences.theme);
      applyTheme(data.preferences.theme);
    }
    return data;
  }, []);

  useEffect(() => {
    if (!auth) {
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setUser(fbUser);
      if (!fbUser) {
        setSession(null);
        setLoading(false);
        return;
      }
      try {
        await syncWithBackend(fbUser);
      } catch (err) {
        console.error('Error sincronizando sesión:', err);
        setSession({
          uid: fbUser.uid,
          displayName: fbUser.displayName || 'Jugador',
          photoURL: fbUser.photoURL,
          isGuest: fbUser.isAnonymous,
          role: 'member',
          salonUnlocked: false,
          canAccessSalonQueries: false,
          requiresAccessCode: false,
          preferences: { theme: getInitialTheme() },
        });
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, [syncWithBackend]);

  const signInWithGoogle = useCallback(async (): Promise<boolean> => {
    setAuthError(null);
    try {
      await loginWithGooglePopup();
      return true;
    } catch (err) {
      const e = err as AuthActionError;
      setAuthError({
        message: e.message || 'No se pudo iniciar sesión.',
        showOpenInBrowser: e.showOpenInBrowser,
      });
      return false;
    }
  }, []);

  const signInAsGuest = useCallback(
    async (displayName: string): Promise<boolean> => {
      setAuthError(null);
      try {
        await loginAsAnonymousGuest();
        if (auth?.currentUser) {
          await syncWithBackend(auth.currentUser, displayName);
        }
        return true;
      } catch (err) {
        const e = err as AuthActionError;
        setAuthError({
          message: e.message || 'No se pudo entrar como invitado.',
        });
        return false;
      }
    },
    [syncWithBackend]
  );

  const signOut = useCallback(async () => {
    if (!auth) return;
    await fbSignOut(auth);
    setSession(null);
    setAuthError(null);
  }, []);

  const unlockSalon = useCallback(async (accessCode: string) => {
    const next = await apiRequest<SessionResponse>('/auth/unlock', {
      method: 'POST',
      body: { accessCode },
    });
    setSession(next);
  }, []);

  const refreshSession = useCallback(
    async (displayName?: string) => {
      if (!auth?.currentUser) return null;
      return syncWithBackend(auth.currentUser, displayName);
    },
    [syncWithBackend]
  );

  const toggleTheme = useCallback(async () => {
    const next: ThemePreference = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    applyTheme(next);
    if (auth?.currentUser) {
      apiRequest('/me/preferences', {
        method: 'PATCH',
        body: { theme: next },
      }).catch(() => {});
    }
  }, [theme]);

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        loading,
        theme,
        authError,
        clearAuthError: () => setAuthError(null),
        signInWithGoogle,
        signInAsGuest,
        signOut,
        unlockSalon,
        toggleTheme,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider.');
  return ctx;
}
