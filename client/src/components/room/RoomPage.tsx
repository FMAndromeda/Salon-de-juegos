import React, { Suspense, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ExternalLink, LogIn } from 'lucide-react';
import { normalizeRoomCode, type RoomPreview, type RoomPublicDoc } from '@salon/shared';
import { useAuth } from '../../contexts/AuthContext';
import { getLazyGameView } from '../../games/registry';
import { useDiscordTables } from '../../hooks/useDiscordTables';
import { useRoom } from '../../hooks/useRoom';
import { apiRequest } from '../../lib/api';
import { getStandaloneUrl, isEmbeddedPreview } from '../../lib/firebase';
import { AppShell } from '../layout/AppShell';
import { GameResultsBanner } from './GameResultsBanner';
import { RoomHeader } from './RoomHeader';
import { WaitingRoom } from './WaitingRoom';

export function RoomPage() {
  const { code: rawCode = '' } = useParams();
  const code = normalizeRoomCode(rawCode);
  const navigate = useNavigate();
  const { user, session, loading: authLoading, authError, signInWithGoogle, signInAsGuest } =
    useAuth();

  const [preview, setPreview] = useState<RoomPreview | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [joined, setJoined] = useState(false);
  const [guestName, setGuestName] = useState('');
  const [joining, setJoining] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { room, secret, loading: roomLoading, error: roomError } = useRoom(code, joined && Boolean(user));
  const { tables } = useDiscordTables(room ? [room] : []);

  useEffect(() => {
    if (!code) return;
    setPreviewError(null);
    apiRequest<RoomPreview>(`/rooms/${code}/preview`, { authenticated: false })
      .then(setPreview)
      .catch((err) => {
        setPreviewError(err instanceof Error ? err.message : 'Sala no encontrada.');
      });
  }, [code]);

  // Si el usuario ya está autenticado y pertenece a la sala, intentar join idempotente
  useEffect(() => {
    if (authLoading || !user || !session || joined || previewError) return;
    if (session.isGuest && !guestName && session.displayName === 'Invitado') {
      return;
    }
    let active = true;
    setJoining(true);
    apiRequest<{ room: RoomPublicDoc }>(`/rooms/${code}/join`, {
      method: 'POST',
      body: {},
    })
      .then(() => {
        if (active) {
          setJoined(true);
          setActionError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setActionError(err instanceof Error ? err.message : 'No pudiste unirte a la sala.');
        }
      })
      .finally(() => {
        if (active) setJoining(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, user, session, code, joined, previewError, guestName]);

  async function handleGuestEnter(e: React.FormEvent) {
    e.preventDefault();
    if (guestName.trim().length < 2) {
      setActionError('Introduce un apodo de al menos 2 caracteres.');
      return;
    }
    setJoining(true);
    setActionError(null);
    try {
      const ok = user ? true : await signInAsGuest(guestName.trim());
      if (!ok) return;
      await apiRequest<{ room: RoomPublicDoc }>(`/rooms/${code}/join`, {
        method: 'POST',
        body: { displayName: guestName.trim() },
      });
      setJoined(true);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'No pudiste entrar en la sala.');
    } finally {
      setJoining(false);
    }
  }

  async function handleConfigChange(patch: {
    config?: Record<string, unknown>;
    discordTableId?: string | null;
    visibility?: 'lobby' | 'code_only';
    playMode?: 'live' | 'async';
  }) {
    setIsSubmitting(true);
    setActionError(null);
    try {
      await apiRequest(`/rooms/${code}/config`, { method: 'PATCH', body: patch });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'No se pudo actualizar la configuración.');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleTeamChange(teamId: string | null, targetUid?: string) {
    setIsSubmitting(true);
    setActionError(null);
    try {
      await apiRequest(`/rooms/${code}/team`, {
        method: 'PATCH',
        body: targetUid ? { targetUid, teamId } : { teamId },
      });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'No se pudo cambiar de equipo.');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleStart() {
    setIsSubmitting(true);
    setActionError(null);
    try {
      await apiRequest(`/rooms/${code}/start`, { method: 'POST' });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'No se pudo iniciar la partida.');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleMove(move: unknown) {
    setIsSubmitting(true);
    setActionError(null);
    try {
      await apiRequest(`/rooms/${code}/move`, { method: 'POST', body: { move } });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Acción no válida.');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleTick() {
    try {
      await apiRequest(`/rooms/${code}/tick`, { method: 'POST' });
    } catch {
      // silent tick fallback
    }
  }

  async function handleRematch() {
    setIsSubmitting(true);
    setActionError(null);
    try {
      await apiRequest(`/rooms/${code}/rematch`, { method: 'POST' });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'No se pudo iniciar la revancha.');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleLeave() {
    if (joined && room?.status === 'waiting') {
      try {
        await apiRequest(`/rooms/${code}/leave`, { method: 'POST' });
      } catch {
        // continue back to lobby
      }
    }
    navigate('/');
  }

  if (previewError) {
    return (
      <AppShell>
        <div className="mx-auto max-w-sm py-12 text-center space-y-4">
          <div className="card-salon p-6 space-y-3">
            <h1 className="font-display text-2xl font-bold">Sala no encontrada</h1>
            <p className="text-sm text-[var(--text-muted)]">{previewError}</p>
            <button type="button" onClick={() => navigate('/')} className="btn-primary w-full">
              Volver al salón
            </button>
          </div>
        </div>
      </AppShell>
    );
  }

  if (authLoading || (user && !joined && joining)) {
    return (
      <AppShell>
        <div className="py-16 text-center text-sm text-[var(--text-muted)]">
          Entrando en la sala {code}...
        </div>
      </AppShell>
    );
  }

  // Pantalla de invitación para usuarios aún no unidos / sin sesión
  if (!user || !joined) {
    return (
      <AppShell>
        <div className="mx-auto max-w-md py-8 space-y-4">
          <div className="card-salon p-6 space-y-4 text-center">
            <div className="inline-flex items-center rounded-full bg-[var(--accent-soft)] px-3 py-1 font-mono text-xs font-bold tracking-widest text-[var(--accent)]">
              SALA {code}
            </div>
            <h1 className="font-display text-3xl font-bold">
              {preview?.gameName ?? 'Invitación a partida'}
            </h1>
            {preview && (
              <p className="text-sm text-[var(--text-muted)]">
                Anfitrión: <strong>{preview.hostName}</strong> · {preview.playerCount}/
                {preview.maxPlayers} jugadores
              </p>
            )}

            {!user && (
              <>
                <button
                  type="button"
                  onClick={signInWithGoogle}
                  className="btn-primary w-full flex items-center justify-center gap-2"
                >
                  <LogIn className="h-4 w-4" />
                  Entrar con Google
                </button>

                {(authError || isEmbeddedPreview()) && (
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3 text-xs space-y-1.5">
                    {authError && <p className="text-[var(--danger)]">{authError.message}</p>}
                    {(authError?.showOpenInBrowser || isEmbeddedPreview()) && (
                      <a
                        href={getStandaloneUrl()}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[var(--accent)] underline"
                      >
                        Abrir en el navegador para iniciar sesión
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                )}

                <div className="relative flex items-center py-1">
                  <div className="flex-1 border-t border-[var(--border)]" />
                  <span className="px-3 text-xs text-[var(--text-muted)]">o entra como invitado</span>
                  <div className="flex-1 border-t border-[var(--border)]" />
                </div>
              </>
            )}

            <form onSubmit={handleGuestEnter} className="space-y-3">
              <input
                type="text"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                placeholder="Tu apodo para esta sala"
                maxLength={30}
                className="input-salon w-full text-center"
              />
              <button type="submit" disabled={joining} className="btn-secondary w-full">
                {joining ? 'Entrando...' : 'Unirme a la sala'}
              </button>
            </form>

            {actionError && <p className="text-xs text-[var(--danger)]">{actionError}</p>}
          </div>
        </div>
      </AppShell>
    );
  }

  if (roomLoading || !room) {
    return (
      <AppShell>
        <div className="py-16 text-center text-sm text-[var(--text-muted)]">
          {roomError ?? 'Sincronizando sala...'}
        </div>
      </AppShell>
    );
  }

  const isHost = room.hostId === user.uid;
  const LazyGameView = getLazyGameView(room.gameType);

  return (
    <AppShell>
      <RoomHeader room={room} onLeave={handleLeave} />

      {actionError && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-4 py-2.5 text-sm text-[var(--danger)]"
        >
          {actionError}
        </div>
      )}

      {room.status === 'waiting' && (
        <WaitingRoom
          room={room}
          currentUserId={user.uid}
          tables={tables}
          isSubmitting={isSubmitting}
          onConfigChange={handleConfigChange}
          onTeamChange={handleTeamChange}
          onStart={handleStart}
        />
      )}

      {(room.status === 'playing' || room.status === 'finished') && room.gameState && LazyGameView && (
        <div className="space-y-4">
          {room.status === 'finished' && (
            <GameResultsBanner
              room={room}
              isHost={isHost}
              isSubmitting={isSubmitting}
              onRematch={handleRematch}
            />
          )}

          <Suspense
            fallback={
              <div className="card-salon p-6 text-center text-sm text-[var(--text-muted)]">
                Cargando tablero...
              </div>
            }
          >
            <LazyGameView
              room={room}
              publicState={room.gameState}
              secret={secret}
              currentUserId={user.uid}
              isHost={isHost}
              isSubmitting={isSubmitting}
              onMove={handleMove}
              onTick={handleTick}
            />
          </Suspense>
        </div>
      )}

      {room.status === 'archived' && (
        <div className="card-salon p-6 text-center space-y-3">
          <h2 className="font-display text-xl font-bold">Esta sala se cerró</h2>
          <button type="button" onClick={() => navigate('/')} className="btn-primary w-full">
            Volver al salón
          </button>
        </div>
      )}
    </AppShell>
  );
}
