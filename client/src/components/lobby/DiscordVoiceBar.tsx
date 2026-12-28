import { ExternalLink, Headphones } from 'lucide-react';
import { getGameManifest, type GameType } from '@salon/shared';
import type { DiscordTableWithStatus } from '../../hooks/useDiscordTables';

interface DiscordVoiceBarProps {
  tables: DiscordTableWithStatus[];
  canManage?: boolean;
  onManage?: () => void;
}

export function DiscordVoiceBar({ tables, canManage, onManage }: DiscordVoiceBarProps) {
  const activeTables = tables.filter((t) => t.active);

  if (activeTables.length === 0 && !canManage) {
    return null;
  }

  return (
    <section className="card-salon p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Headphones className="h-4 w-4 text-[var(--discord)]" />
          <h2 className="text-sm font-semibold">Mesas de voz (Discord)</h2>
        </div>
        {canManage && onManage && (
          <button
            type="button"
            onClick={onManage}
            className="text-xs font-semibold text-[var(--accent)] hover:underline"
          >
            Configurar
          </button>
        )}
      </div>

      {activeTables.length === 0 ? (
        <p className="text-xs text-[var(--text-muted)]">
          Aún no hay canales configurados. Añade enlaces permanentes (https://discord.gg/...) para abrir la llamada desde cada sala.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {activeTables.map((table) => {
            const gameName = table.occupiedByGame
              ? getGameManifest(table.occupiedByGame as GameType)?.name ?? table.occupiedByGame
              : null;
            return (
              <a
                key={table.id}
                href={table.inviteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[48px] items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 py-2.5 transition hover:border-[var(--discord)]"
              >
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold">{table.name}</div>
                  <div className="truncate text-xs text-[var(--text-muted)]">
                    {table.occupiedByCode
                      ? `En uso · ${gameName} (${table.occupiedByCode})`
                      : 'Libre'}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <span
                    className={`h-2.5 w-2.5 rounded-full ${
                      table.occupiedByCode ? 'bg-[var(--accent)]' : 'bg-[var(--success)]'
                    }`}
                  />
                  <ExternalLink className="h-4 w-4 text-[var(--text-muted)]" />
                </div>
              </a>
            );
          })}
        </div>
      )}
    </section>
  );
}
