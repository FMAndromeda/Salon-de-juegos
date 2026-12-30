import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Clock,
  Crown,
  ExternalLink,
  Hash,
  Headphones,
  Play,
  Shuffle,
  Sparkles,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import {
  GAME_CATALOG,
  getGameManifest,
  isValidRoomCode,
  normalizeRoomCode,
  type GameManifest,
  type GameType,
  type PlayMode,
} from '@salon/shared';
import { useAuth } from '../../contexts/AuthContext';
import { useDiscordTables } from '../../hooks/useDiscordTables';
import { useLobbyRooms } from '../../hooks/useLobbyRooms';
import { apiRequest } from '../../lib/api';
import { getStandaloneUrl, isEmbeddedPreview } from '../../lib/firebase';
import { AdminTablesModal } from '../admin/AdminTablesModal';
import { AccessCodeGate } from '../auth/AccessCodeGate';
import { AppShell } from '../layout/AppShell';
import { DiscordVoiceBar } from './DiscordVoiceBar';

type CatalogFilter = 'all' | 'party' | 'puzzle' | 'board' | 'strategy' | 'coop';

const CATALOG_FILTERS: Array<{ id: CatalogFilter; label: string }> = [
  { id: 'all', label: 'Todos' },
  { id: 'party', label: 'Party y voz' },
  { id: 'puzzle', label: 'Puzles y quiz' },
  { id: 'board', label: 'Mesa' },
  { id: 'strategy', label: 'Estrategia' },
  { id: 'coop', label: 'Cooperativos' },
];

function matchesCatalogFilter(game: GameManifest<any>, filter: CatalogFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'coop') return game.scoringCategory === 'cooperative';
  if (filter === 'strategy') return game.engineFamily === 5;
  if (filter === 'board') return game.engineFamily === 4;
  if (filter === 'puzzle') return game.scoringCategory === 'puzzle_quiz';
  return game.id === 'impostor' || game.id === 'quien-soy';
}

export function LobbyPage() {
  const navigate = useNavigate();
  const { user, session, loading: authLoading, authError, signInWithGoogle, signInAsGuest } =
    useAuth();
  const { myRooms, openRooms, allActiveRooms, loading: roomsLoading } = useLobbyRooms();
  const { tables } = useDiscordTables(allActiveRooms);

  const [joinCode, setJoinCode] = useState('');
  const [joinError, setJoinError] = useState<string | null>(null);
  const [guestName, setGuestName] = useState('');
  const [guestOpen, setGuestOpen] = useState(false);
  const [creatingKey, setCreatingKey] = useState<string | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const [catalogFilter, setCatalogFilter] = useState<CatalogFilter>('all');
  const [adminOpen, setAdminOpen] = useState(false);
  const [webhookConfigured, setWebhookConfigured] = useState(false);

  const filteredCatalog = GAME_CATALOG.filter((g) => matchesCatalogFilter(g, catalogFilter));
  const sortedMyRooms = [...myRooms].sort((a, b) => {
    const aTurn = Boolean(user && a.status === 'playing' && a.turn?.activePlayerIds.includes(user.uid));
    const bTurn = Boolean(user && b.status === 'playing' && b.turn?.activePlayerIds.includes(user.uid));
    if (aTurn !== bTurn) return aTurn ? -1 : 1;
    return b.updatedAtMs - a.updatedAtMs;
  });

  useEffect(() => {
    apiRequest<{ discordWebhookConfigured: boolean }>('/config/public', { authenticated: false })
      .then((cfg) => setWebhookConfigured(Boolean(cfg.discordWebhookConfigured)))
      .catch(() => {});
  }, []);

  function handleJoinByCode(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = normalizeRoomCode(joinCode);
    if (!isValidRoomCode(cleaned)) {
      setJoinError('Introduce un código válido de 6 caracteres.');
      return;
    }
    setJoinError(null);
    navigate(`/room/${cleaned}`);
  }

  async function handleGuestJoin(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = normalizeRoomCode(joinCode);
    if (!isValidRoomCode(cleaned)) {
      setJoinError('Introduce el código de la sala a la que te han invitado.');
      return;
    }
    if (guestName.trim().length < 2) {
      setJoinError('El apodo debe tener al menos 2 caracteres.');
      return;
    }
    setJoinError(null);
    const ok = await signInAsGuest(guestName.trim());
    if (ok) {
      navigate(`/room/${cleaned}`);
    }
  }

  async function createRoomQuick(
    gameType: GameType,
    playMode: PlayMode = 'live',
    key: string = `${gameType}:${playMode}`
  ) {
    if (creatingKey) return;
    setCreatingKey(key);
    setCreateError(null);
    try {
      const { room } = await apiRequest<{ room: { code: string } }>('/rooms', {
        method: 'POST',
        body: {
          gameType,
          visibility: 'lobby',
          playMode,
          discordTableId: null,
          announceInDiscord: webhookConfigured,
        },
      });
      navigate(`/room/${room.code}`);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'No se pudo crear la sala.');
    } finally {
      setCreatingKey(null);
    }
  }

  function handleRandomGame() {
    const enabledFiltered = filteredCatalog.filter((g) => g.enabled);
    const pool = enabledFiltered.length > 0 ? enabledFiltered : GAME_CATALOG.filter((g) => g.enabled);
    if (pool.length === 0) return;
    const pick = pool[Math.floor(Math.random() * pool.length)]!;
    void createRoomQuick(pick.id, 'live', 'random');
  }

  if (authLoading) {
    return (
      <AppShell hideLogoLink>
        <div className="py-16 text-center text-sm text-[var(--text-muted)]">
          Cargando tu salón...
        </div>
      </AppShell>
    );
  }

  // Vista pública acogedora antes de iniciar sesión (sin lecturas privadas)
  if (!user || !session) {
    return (
      <AppShell hideLogoLink>
        <div className="space-y-6 py-4">
          <section className="space-y-3 text-center">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent)]">
              <Sparkles className="h-3.5 w-3.5" />
              Salas privadas para tu grupo
            </div>
            <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">
              Noche de juegos, desde cualquier móvil
            </h1>
            <p className="mx-auto max-w-xl text-sm text-[var(--text-muted)] sm:text-base">
              Crea una sala en segundos, comparte el enlace en vuestra llamada de Discord y jugad al instante sin instalar nada.
            </p>
          </section>

          <section className="mx-auto max-w-md card-salon p-5 space-y-4">
            <button
              type="button"
              onClick={signInWithGoogle}
              className="btn-primary w-full flex items-center justify-center gap-2.5"
            >
              <span>Continuar con Google</span>
              <ArrowRight className="h-4 w-4" />
            </button>

            {(authError || isEmbeddedPreview()) && (
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3 text-center text-xs space-y-2">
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
              <span className="px-3 text-xs text-[var(--text-muted)]">o entra con código</span>
              <div className="flex-1 border-t border-[var(--border)]" />
            </div>

            {!guestOpen ? (
              <form onSubmit={handleJoinByCode} className="flex gap-2">
                <input
                  type="text"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="CÓDIGO"
                  maxLength={6}
                  className="input-salon flex-1 min-w-0 font-mono uppercase tracking-widest text-center"
                />
                <button
                  type="button"
                  onClick={() => setGuestOpen(true)}
                  className="btn-secondary px-4 text-sm whitespace-nowrap"
                >
                  Invitado
                </button>
              </form>
            ) : (
              <form onSubmit={handleGuestJoin} className="space-y-2.5">
                <input
                  type="text"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="Código de sala (6 letras)"
                  maxLength={6}
                  className="input-salon w-full font-mono uppercase tracking-widest text-center"
                />
                <input
                  type="text"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="Tu apodo"
                  maxLength={30}
                  className="input-salon w-full"
                />
                <button type="submit" className="btn-secondary w-full">
                  Entrar como invitado
                </button>
              </form>
            )}

            {joinError && <p className="text-xs text-[var(--danger)] text-center">{joinError}</p>}
          </section>

          <section className="space-y-3">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Juegos disponibles ({filteredCatalog.length})
              </h2>
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {CATALOG_FILTERS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setCatalogFilter(f.id)}
                    className={`shrink-0 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                      catalogFilter === f.id
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'border-[var(--border)] bg-[var(--surface-muted)]/60 text-[var(--text-muted)]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {filteredCatalog.map((game) => (
                <article key={game.id} className="card-salon p-5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-xl font-semibold">{game.name}</h3>
                    <span className="rounded-full bg-[var(--surface-muted)] px-2.5 py-1 text-xs font-medium text-[var(--text-muted)]">
                      {game.minPlayers}–{game.maxPlayers} jug.
                    </span>
                  </div>
                  <p className="text-sm text-[var(--text-muted)]">{game.description}</p>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
                    <span className="text-[var(--accent)]">{game.durationLabel}</span>
                    {game.supportsAsync && (
                      <span className="rounded-full bg-[var(--surface-muted)] px-2 py-0.5 text-[10px] text-[var(--text-muted)]">
                        Directo / Asíncrono
                      </span>
                    )}
                    {game.scoringCategory === 'cooperative' && (
                      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] text-emerald-700 dark:text-emerald-300">
                        Cooperativo
                      </span>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>
      </AppShell>
    );
  }

  if (session.requiresAccessCode) {
    return (
      <AppShell hideLogoLink>
        <AccessCodeGate />
      </AppShell>
    );
  }

  return (
    <AppShell onOpenAdmin={() => setAdminOpen(true)}>
      <div className="space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-3xl font-bold tracking-tight">
              Hola, {session.displayName}
            </h1>
            <p className="text-sm text-[var(--text-muted)]">
              {session.isGuest
                ? 'Has entrado como invitado. Puedes volver a tus salas activas o unirte con otro código.'
                : 'Abre una sala o únete a una partida en marcha.'}
            </p>
          </div>
          {!session.isGuest && (
            <button
              type="button"
              disabled={creatingKey !== null}
              onClick={handleRandomGame}
              className="btn-primary px-5 flex items-center justify-center gap-2 shrink-0"
            >
              <Shuffle className="h-4 w-4" />
              {creatingKey === 'random' ? 'Abriendo...' : 'Juego aleatorio'}
            </button>
          )}
        </div>

        {createError && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-4 py-2.5 text-sm text-[var(--danger)]">
            <span>{createError}</span>
            <button
              type="button"
              aria-label="Cerrar aviso"
              onClick={() => setCreateError(null)}
              className="rounded-lg p-1 hover:bg-[var(--danger)]/15"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {session.canAccessSalonQueries && (
          <div className="grid grid-cols-2 gap-2.5 sm:hidden">
            <Link
              to="/rankings"
              className="btn-secondary flex items-center justify-center gap-2 text-sm"
            >
              <Trophy className="h-4 w-4 text-[var(--accent)]" />
              Copa del Salón
            </Link>
            <Link
              to="/packs"
              className="btn-secondary flex items-center justify-center gap-2 text-sm"
            >
              <BookOpen className="h-4 w-4" />
              Bancos JSON
            </Link>
          </div>
        )}

        {/* 1. Mis partidas activas */}
        <section className="space-y-2.5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Mis partidas activas
          </h2>
          {roomsLoading ? (
            <div className="card-salon p-4 text-sm text-[var(--text-muted)]">Cargando salas...</div>
          ) : sortedMyRooms.length === 0 ? (
            <div className="card-salon p-4 text-sm text-[var(--text-muted)]">
              Aún no estás en ninguna partida. Crea una sala o introduce un código para empezar.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {sortedMyRooms.map((room) => {
                const manifest = getGameManifest(room.gameType);
                const isMyTurn = room.turn?.activePlayerIds.includes(user.uid);
                return (
                  <button
                    key={room.code}
                    type="button"
                    onClick={() => navigate(`/room/${room.code}`)}
                    className={`card-salon flex flex-col gap-2 p-4 text-left transition hover:border-[var(--accent)] ${
                      isMyTurn && room.status === 'playing' ? 'border-[var(--accent)]/70' : ''
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="font-display text-lg font-semibold">
                        {manifest?.name ?? room.gameType}
                      </span>
                      <span className="rounded-md bg-[var(--surface-muted)] px-2 py-0.5 font-mono text-xs font-bold tracking-wider">
                        {room.code}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" />
                        {room.memberIds.length}/{room.maxPlayers}
                      </span>
                      <span>
                        {room.status === 'waiting' && 'En espera'}
                        {room.status === 'playing' && 'En juego'}
                        {room.status === 'finished' && 'Finalizada'}
                      </span>
                      {room.playMode === 'async' && (
                        <span className="rounded-full bg-[var(--surface-muted)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text)]">
                          Asíncrono
                        </span>
                      )}
                      {room.discordTableSnapshot && (
                        <span className="inline-flex items-center gap-1 text-[var(--discord)]">
                          <Headphones className="h-3.5 w-3.5" />
                          {room.discordTableSnapshot.name}
                        </span>
                      )}
                      {isMyTurn && room.status === 'playing' && (
                        <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 font-bold text-[var(--accent)]">
                          ¡Tu turno!
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* 2. Salas abiertas (solo cuentas Google con acceso) */}
        {session.canAccessSalonQueries && (
          <section className="space-y-2.5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Salas abiertas
            </h2>
            {openRooms.length === 0 ? (
              <div className="card-salon p-4 text-sm text-[var(--text-muted)]">
                No hay otras salas abiertas ahora mismo.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {openRooms.map((room) => {
                  const manifest = getGameManifest(room.gameType);
                  const host = room.players[room.hostId];
                  const canJoin = room.status === 'waiting' && room.memberIds.length < room.maxPlayers;
                  return (
                    <div
                      key={room.code}
                      className="card-salon flex items-center justify-between gap-3 p-4"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate font-display text-lg font-semibold">
                            {manifest?.name ?? room.gameType}
                          </span>
                          <span className="font-mono text-xs text-[var(--text-muted)]">
                            {room.code}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                          <span className="inline-flex items-center gap-1">
                            <Crown className="h-3 w-3" /> {host?.displayName ?? 'Anfitrión'}
                          </span>
                          <span>
                            {room.memberIds.length}/{room.maxPlayers}
                          </span>
                          {room.playMode === 'async' && (
                            <span className="rounded-full bg-[var(--surface-muted)] px-1.5 py-0.5 text-[10px]">
                              Asíncrono
                            </span>
                          )}
                          {room.discordTableSnapshot && (
                            <span className="text-[var(--discord)]">
                              {room.discordTableSnapshot.name}
                            </span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!canJoin}
                        onClick={() => navigate(`/room/${room.code}`)}
                        className="btn-secondary px-4 text-sm flex items-center gap-1.5 shrink-0"
                      >
                        <Play className="h-3.5 w-3.5" />
                        {canJoin ? 'Entrar' : 'En juego'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* 3. Unirse por código */}
        <section className="card-salon p-4 space-y-2.5">
          <div className="flex items-center gap-2">
            <Hash className="h-4 w-4 text-[var(--accent)]" />
            <h2 className="text-sm font-semibold">Unirse por código</h2>
          </div>
          <form onSubmit={handleJoinByCode} className="flex gap-2">
            <input
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="Ej. K7M9PQ"
              maxLength={6}
              className="input-salon flex-1 min-w-0 font-mono uppercase tracking-widest"
            />
            <button type="submit" className="btn-secondary px-5">
              Unirme
            </button>
          </form>
          {joinError && <p className="text-xs text-[var(--danger)]">{joinError}</p>}
        </section>

        {/* Mesas de voz de Discord */}
        <DiscordVoiceBar
          tables={tables}
          canManage={session.role === 'admin'}
          onManage={() => setAdminOpen(true)}
        />

        {/* Acceso rápido por juego */}
        {!session.isGuest && (
          <section className="space-y-2.5">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Elige juego y abre sala ({filteredCatalog.length})
              </h2>
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {CATALOG_FILTERS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setCatalogFilter(f.id)}
                    className={`shrink-0 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                      catalogFilter === f.id
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'border-[var(--border)] bg-[var(--surface-muted)]/60 text-[var(--text-muted)]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {filteredCatalog.map((game) => {
                const liveKey = `${game.id}:live`;
                const asyncKey = `${game.id}:async`;
                return (
                  <article key={game.id} className="card-salon flex flex-col justify-between gap-3 p-4">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-display text-xl font-semibold">{game.name}</h3>
                        <span className="text-xs text-[var(--text-muted)]">
                          {game.minPlayers}–{game.maxPlayers} · {game.durationLabel}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--text-muted)]">{game.tagline}</p>
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {game.supportsAsync && (
                          <span className="rounded-full bg-[var(--surface-muted)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-muted)]">
                            Directo / Asíncrono
                          </span>
                        )}
                        {game.scoringCategory === 'cooperative' && (
                          <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                            Cooperativo
                          </span>
                        )}
                      </div>
                    </div>
                    {game.supportsAsync ? (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={creatingKey !== null}
                          onClick={() => void createRoomQuick(game.id, 'live', liveKey)}
                          className="btn-secondary flex-1 text-sm"
                        >
                          {creatingKey === liveKey ? 'Abriendo...' : 'Abrir sala'}
                        </button>
                        <button
                          type="button"
                          disabled={creatingKey !== null}
                          onClick={() => void createRoomQuick(game.id, 'async', asyncKey)}
                          className="btn-secondary px-3.5 text-xs flex items-center gap-1.5 shrink-0"
                          title="Crear partida asíncrona (14 días)"
                        >
                          <Clock className="h-3.5 w-3.5" />
                          {creatingKey === asyncKey ? 'Abriendo...' : 'Asíncrono'}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={creatingKey !== null}
                        onClick={() => void createRoomQuick(game.id, 'live', liveKey)}
                        className="btn-secondary w-full text-sm"
                      >
                        {creatingKey === liveKey ? 'Abriendo...' : 'Abrir sala'}
                      </button>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        )}
      </div>

      <AdminTablesModal
        open={adminOpen}
        tables={tables}
        onClose={() => setAdminOpen(false)}
      />
    </AppShell>
  );
}
