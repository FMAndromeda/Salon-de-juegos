import { useState } from 'react';
import { ArrowLeft, Check, Copy, ExternalLink, Headphones } from 'lucide-react';
import { getGameManifest, type RoomPublicDoc } from '@salon/shared';

interface RoomHeaderProps {
  room: RoomPublicDoc;
  onLeave: () => void;
}

export function RoomHeader({ room, onLeave }: RoomHeaderProps) {
  const [copied, setCopied] = useState(false);
  const manifest = getGameManifest(room.gameType);

  async function handleCopy() {
    const shareUrl = `${window.location.origin}/room/${room.code}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback silently
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onLeave}
          aria-label="Salir al lobby"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)]"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div className="min-w-0">
          <h1 className="font-display truncate text-xl font-bold leading-tight">
            {manifest?.name ?? room.gameType}
          </h1>
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-muted)]">
            <span className="font-mono font-bold tracking-wider text-[var(--text)]">
              {room.code}
            </span>
            <span>·</span>
            <span>Ronda {room.roundNumber}</span>
            {room.playMode === 'async' && (
              <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--accent)]">
                Asíncrono
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {room.discordTableSnapshot && (
          <a
            href={room.discordTableSnapshot.inviteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--discord)]/15 border border-[var(--discord)]/40 px-3 text-xs font-semibold text-[var(--text)] hover:bg-[var(--discord)]/25"
          >
            <Headphones className="h-3.5 w-3.5 text-[var(--discord)]" />
            <span>{room.discordTableSnapshot.name}</span>
            <ExternalLink className="h-3 w-3 opacity-70" />
          </a>
        )}

        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-[var(--success)]" />
              Copiado
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              Invitar
            </>
          )}
        </button>
      </div>
    </div>
  );
}
