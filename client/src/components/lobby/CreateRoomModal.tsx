import React, { useEffect, useState } from 'react';
import { Bell, Clock, Eye, Lock, X } from 'lucide-react';
import {
  GAME_CATALOG,
  getGameManifest,
  type GameManifest,
  type GameType,
  type PlayMode,
  type RoomPublicDoc,
  type RoomVisibility,
} from '@salon/shared';
import type { DiscordTableWithStatus } from '../../hooks/useDiscordTables';
import { apiRequest } from '../../lib/api';

type CatalogFilter = 'all' | 'party' | 'puzzle' | 'board' | 'coop';

function matchesFilter(game: GameManifest<any>, filter: CatalogFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'coop') return game.scoringCategory === 'cooperative';
  if (filter === 'board') return game.engineFamily === 4;
  if (filter === 'puzzle') return game.scoringCategory === 'puzzle_quiz';
  return game.id === 'impostor' || game.id === 'quien-soy';
}

const FILTERS: Array<{ id: CatalogFilter; label: string }> = [
  { id: 'all', label: 'Todos' },
  { id: 'party', label: 'Party y voz' },
  { id: 'puzzle', label: 'Puzles y quiz' },
  { id: 'board', label: 'Mesa' },
  { id: 'coop', label: 'Cooperativos' },
];

interface CreateRoomModalProps {
  open: boolean;
  initialGameType?: GameType;
  tables: DiscordTableWithStatus[];
  webhookConfigured: boolean;
  onClose: () => void;
  onCreated: (room: RoomPublicDoc) => void;
}

export function CreateRoomModal({
  open,
  initialGameType,
  tables,
  webhookConfigured,
  onClose,
  onCreated,
}: CreateRoomModalProps) {
  const [gameType, setGameType] = useState<GameType>(initialGameType ?? 'impostor');
  const [filter, setFilter] = useState<CatalogFilter>('all');
  const [visibility, setVisibility] = useState<RoomVisibility>('lobby');
  const [playMode, setPlayMode] = useState<PlayMode>('live');
  const [discordTableId, setDiscordTableId] = useState<string>('');
  const [announceInDiscord, setAnnounceInDiscord] = useState(webhookConfigured);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open && initialGameType) {
      setGameType(initialGameType);
      setPlayMode('live');
      setFilter('all');
      setError(null);
    }
  }, [open, initialGameType]);

  if (!open) return null;

  const activeTables = tables.filter((t) => t.active);
  const selectedManifest = getGameManifest(gameType);
  const filteredGames = GAME_CATALOG.filter((g) => g.enabled && matchesFilter(g, filter));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const { room } = await apiRequest<{ room: RoomPublicDoc }>('/rooms', {
        method: 'POST',
        body: {
          gameType,
          visibility,
          playMode: selectedManifest?.supportsAsync ? playMode : 'live',
          discordTableId: discordTableId || null,
          announceInDiscord: webhookConfigured && announceInDiscord,
        },
      });
      onCreated(room);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear la sala.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4">
      <div className="card-salon w-full max-w-lg rounded-b-none sm:rounded-b-[1.25rem] p-5 max-h-[90dvh] overflow-y-auto space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold">Crear nueva sala</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="flex h-10 w-10 items-center justify-center rounded-xl hover:bg-[var(--surface-muted)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Juego
            </label>
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilter(f.id)}
                  className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                    filter === f.id
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border)] bg-[var(--surface-muted)]/60 text-[var(--text-muted)]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 max-h-[260px] overflow-y-auto pr-0.5">
              {filteredGames.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => {
                    setGameType(g.id);
                    if (!g.supportsAsync) setPlayMode('live');
                  }}
                  className={`flex min-h-[60px] flex-col items-start rounded-xl border px-3 py-2.5 text-left transition ${
                    gameType === g.id
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border)] bg-[var(--surface-muted)]/60'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="font-semibold text-sm">{g.name}</span>
                    <span className="text-[11px] text-[var(--text-muted)]">
                      {g.minPlayers}–{g.maxPlayers}
                    </span>
                  </div>
                  <span className="text-[11px] leading-snug text-[var(--text-muted)]">{g.tagline}</span>
                </button>
              ))}
            </div>
          </div>

          {selectedManifest?.supportsAsync && (
            <div className="space-y-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Ritmo de partida
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPlayMode('live')}
                  className={`flex min-h-[48px] items-center justify-center gap-2 rounded-xl border text-sm font-semibold ${
                    playMode === 'live'
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border)] bg-[var(--surface-muted)]/60'
                  }`}
                >
                  En directo
                </button>
                <button
                  type="button"
                  onClick={() => setPlayMode('async')}
                  className={`flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border px-2 text-xs sm:text-sm font-semibold ${
                    playMode === 'async'
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border)] bg-[var(--surface-muted)]/60'
                  }`}
                >
                  <Clock className="h-4 w-4 shrink-0" />
                  Asíncrono (14 d.)
                </button>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Visibilidad
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setVisibility('lobby')}
                className={`flex min-h-[48px] items-center justify-center gap-2 rounded-xl border text-sm font-semibold ${
                  visibility === 'lobby'
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border)] bg-[var(--surface-muted)]/60'
                }`}
              >
                <Eye className="h-4 w-4" />
                En el salón
              </button>
              <button
                type="button"
                onClick={() => setVisibility('code_only')}
                className={`flex min-h-[48px] items-center justify-center gap-2 rounded-xl border text-sm font-semibold ${
                  visibility === 'code_only'
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border)] bg-[var(--surface-muted)]/60'
                }`}
              >
                <Lock className="h-4 w-4" />
                Solo código
              </button>
            </div>
          </div>

          {activeTables.length > 0 && (
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Mesa de voz (opcional)
              </label>
              <select
                value={discordTableId}
                onChange={(e) => setDiscordTableId(e.target.value)}
                className="input-salon w-full"
              >
                <option value="">Sin mesa asignada</option>
                {activeTables.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} {t.occupiedByCode ? `(en uso · ${t.occupiedByCode})` : '(libre)'}
                  </option>
                ))}
              </select>
            </div>
          )}

          {webhookConfigured && (
            <label className="flex min-h-[48px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/60 px-3.5 py-2">
              <span className="flex items-center gap-2 text-sm font-medium">
                <Bell className="h-4 w-4 text-[var(--discord)]" />
                Avisar en el canal de Discord
              </span>
              <input
                type="checkbox"
                checked={announceInDiscord}
                onChange={(e) => setAnnounceInDiscord(e.target.checked)}
                className="h-5 w-5 accent-[var(--accent)]"
              />
            </label>
          )}

          {error && <p className="text-sm text-[var(--danger)]">{error}</p>}

          <button type="submit" disabled={submitting} className="btn-primary w-full">
            {submitting ? 'Creando sala...' : 'Crear sala'}
          </button>
        </form>
      </div>
    </div>
  );
}
