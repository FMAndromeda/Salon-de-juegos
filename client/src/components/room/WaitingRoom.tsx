import { useEffect, useState } from 'react';
import { Crown, Eye, Lock, Play, Users } from 'lucide-react';
import { getGameManifest, type PlayMode, type RoomPublicDoc } from '@salon/shared';
import { loadClientGameModule } from '../../games/registry';
import type { GameConfigFormProps } from '../../games/types';
import type { DiscordTableWithStatus } from '../../hooks/useDiscordTables';

interface WaitingRoomProps {
  room: RoomPublicDoc;
  currentUserId: string;
  tables: DiscordTableWithStatus[];
  isSubmitting: boolean;
  onConfigChange: (patch: {
    config?: Record<string, unknown>;
    discordTableId?: string | null;
    visibility?: 'lobby' | 'code_only';
    playMode?: PlayMode;
  }) => Promise<void>;
  onTeamChange?: (teamId: string | null, targetUid?: string) => Promise<void>;
  onStart: () => Promise<void>;
}

export function WaitingRoom({
  room,
  currentUserId,
  tables,
  isSubmitting,
  onConfigChange,
  onTeamChange,
  onStart,
}: WaitingRoomProps) {
  const isHost = room.hostId === currentUserId;
  const manifest = getGameManifest(room.gameType);
  const players = Object.values(room.players).sort((a, b) => a.order - b.order);
  const canStart = isHost && manifest && players.length >= manifest.minPlayers;

  const [ConfigForm, setConfigForm] =
    useState<React.ComponentType<GameConfigFormProps<any>> | null>(null);

  useEffect(() => {
    let active = true;
    loadClientGameModule(room.gameType).then((mod) => {
      if (active && mod) setConfigForm(() => mod.ConfigForm);
    });
    return () => {
      active = false;
    };
  }, [room.gameType]);

  const activeTables = tables.filter((t) => t.active);

  return (
    <div className="space-y-4">
      <section className="card-salon p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-[var(--accent)]" />
            <h2 className="text-sm font-semibold">
              Jugadores ({players.length}/{room.maxPlayers})
            </h2>
          </div>
          {manifest && players.length < manifest.minPlayers && (
            <span className="text-xs text-[var(--accent)]">
              Mínimo {manifest.minPlayers}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {players.map((p) => (
            <div
              key={p.uid}
              className="flex min-h-[48px] items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/60 px-3.5 py-2"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {p.photoURL ? (
                  <img
                    src={p.photoURL}
                    alt={p.displayName}
                    className="h-7 w-7 rounded-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-xs font-bold text-[var(--accent)]">
                    {p.displayName.charAt(0).toUpperCase()}
                  </span>
                )}
                <span className="truncate text-sm font-semibold">
                  {p.displayName}
                  {p.uid === currentUserId ? ' (tú)' : ''}
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {p.isGuest && (
                  <span className="rounded-full bg-[var(--surface)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-muted)]">
                    Invitado
                  </span>
                )}
                {p.uid === room.hostId && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--accent)]">
                    <Crown className="h-3 w-3" /> Anfitrión
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="card-salon p-4 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Ajustes de la partida</h2>
          {!isHost && (
            <span className="text-xs text-[var(--text-muted)]">Solo el anfitrión edita</span>
          )}
        </div>

        {ConfigForm && (
          <ConfigForm
            config={room.config}
            disabled={!isHost || isSubmitting}
            onChange={(nextConfig) => onConfigChange({ config: nextConfig })}
            room={room}
            currentUserId={currentUserId}
            isHost={isHost}
            isSubmitting={isSubmitting}
            onTeamChange={onTeamChange}
          />
        )}

        <div className="space-y-1.5 border-t border-[var(--border)] pt-3">
          <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Visibilidad
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!isHost || isSubmitting}
              onClick={() => onConfigChange({ visibility: 'lobby' })}
              className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl border text-xs sm:text-sm font-semibold transition ${
                room.visibility === 'lobby'
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border)] bg-[var(--surface-muted)]/60 text-[var(--text-muted)]'
              } ${!isHost || isSubmitting ? 'opacity-70' : ''}`}
            >
              <Eye className="h-4 w-4" />
              En el salón
            </button>
            <button
              type="button"
              disabled={!isHost || isSubmitting}
              onClick={() => onConfigChange({ visibility: 'code_only' })}
              className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl border text-xs sm:text-sm font-semibold transition ${
                room.visibility === 'code_only'
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border)] bg-[var(--surface-muted)]/60 text-[var(--text-muted)]'
              } ${!isHost || isSubmitting ? 'opacity-70' : ''}`}
            >
              <Lock className="h-4 w-4" />
              Solo con código
            </button>
          </div>
        </div>

        {manifest?.supportsAsync && (
          <div className="space-y-1.5 border-t border-[var(--border)] pt-3">
            <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Ritmo de partida
            </label>
            <select
              disabled={!isHost || isSubmitting}
              value={room.playMode}
              onChange={(e) =>
                onConfigChange({ playMode: e.target.value as PlayMode })
              }
              className="input-salon w-full"
            >
              <option value="live">En directo (caduca en 24 h)</option>
              <option value="async">Asíncrono por turnos (caduca en 14 días)</option>
            </select>
          </div>
        )}

        {activeTables.length > 0 && isHost && (
          <div className="space-y-1.5 border-t border-[var(--border)] pt-3">
            <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Mesa de voz
            </label>
            <select
              disabled={isSubmitting}
              value={room.discordTableId ?? ''}
              onChange={(e) =>
                onConfigChange({ discordTableId: e.target.value || null })
              }
              className="input-salon w-full"
            >
              <option value="">Sin mesa asignada</option>
              {activeTables.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                  {t.occupiedByCode && t.occupiedByCode !== room.code
                    ? ` (en uso · ${t.occupiedByCode})`
                    : ''}
                </option>
              ))}
            </select>
          </div>
        )}
      </section>

      {isHost ? (
        <button
          type="button"
          disabled={!canStart || isSubmitting}
          onClick={onStart}
          className="btn-primary w-full flex items-center justify-center gap-2 text-base"
        >
          <Play className="h-5 w-5" />
          {isSubmitting ? 'Repartiendo...' : 'Empezar partida'}
        </button>
      ) : (
        <div className="card-salon p-4 text-center text-sm text-[var(--text-muted)]">
          Esperando a que el anfitrión pulse <strong>Empezar partida</strong>...
        </div>
      )}
    </div>
  );
}
