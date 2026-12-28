import React from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Dices, LogOut, Moon, Settings, Sun, Trophy } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

interface AppShellProps {
  children: React.ReactNode;
  headerExtra?: React.ReactNode;
  onOpenAdmin?: () => void;
  hideLogoLink?: boolean;
}

export function AppShell({ children, headerExtra, onOpenAdmin, hideLogoLink }: AppShellProps) {
  const { session, theme, toggleTheme, signOut } = useAuth();

  return (
    <div className="h-dvh flex flex-col overflow-hidden bg-[var(--bg)] text-[var(--text)]">
      <header className="shrink-0 pt-safe border-b border-[var(--border)] bg-[var(--surface)]/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between gap-2 px-4">
          {hideLogoLink ? (
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent)] text-[#14120c]">
                <Dices className="h-5 w-5" />
              </span>
              <span className="font-display text-lg font-semibold tracking-tight">
                Salón de Juegos
              </span>
            </div>
          ) : (
            <Link to="/" className="flex items-center gap-2.5 min-w-0">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)] text-[#14120c]">
                <Dices className="h-5 w-5" />
              </span>
              <span className="font-display truncate text-lg font-semibold tracking-tight">
                Salón de Juegos
              </span>
            </Link>
          )}

          <div className="flex items-center gap-1.5">
            {headerExtra}

            {session?.canAccessSalonQueries && (
              <>
                <Link
                  to="/rankings"
                  aria-label="Ranking y Copa del Salón"
                  title="Ranking"
                  className="flex h-10 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 text-xs font-semibold text-[var(--text)] hover:brightness-110"
                >
                  <Trophy className="h-4 w-4 text-[var(--accent)]" />
                  <span className="hidden sm:inline">Ranking</span>
                </Link>
                <Link
                  to="/packs"
                  aria-label="Bancos de preguntas"
                  title="Bancos"
                  className="flex h-10 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 text-xs font-semibold text-[var(--text)] hover:brightness-110"
                >
                  <BookOpen className="h-4 w-4" />
                  <span className="hidden sm:inline">Bancos</span>
                </Link>
              </>
            )}

            {session?.role === 'admin' && onOpenAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                aria-label="Gestionar mesas de voz"
                title="Gestionar mesas de voz"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--text)] hover:brightness-110"
              >
                <Settings className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
              title={theme === 'dark' ? 'Modo claro' : 'Modo oscuro'}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--text)] hover:brightness-110"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {session && (
              <button
                type="button"
                onClick={signOut}
                aria-label="Cerrar sesión"
                title={`Salir (${session.displayName})`}
                className="flex h-10 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 text-sm font-medium hover:brightness-110"
              >
                {session.photoURL ? (
                  <img
                    src={session.photoURL}
                    alt={session.displayName}
                    className="h-6 w-6 rounded-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--accent-soft)] text-xs font-bold text-[var(--accent)]">
                    {session.displayName.charAt(0).toUpperCase()}
                  </span>
                )}
                <LogOut className="h-4 w-4 text-[var(--text-muted)]" />
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto w-full max-w-4xl px-4 py-5 pb-safe">{children}</div>
      </main>
    </div>
  );
}
