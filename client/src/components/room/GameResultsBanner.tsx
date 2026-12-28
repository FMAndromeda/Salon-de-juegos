import { RotateCcw, Trophy } from 'lucide-react';
import type { RoomPublicDoc } from '@salon/shared';

interface GameResultsBannerProps {
  room: RoomPublicDoc;
  isHost: boolean;
  isSubmitting: boolean;
  onRematch: () => Promise<void>;
}

export function GameResultsBanner({
  room,
  isHost,
  isSubmitting,
  onRematch,
}: GameResultsBannerProps) {
  const result = room.winnerSummary;
  if (!result || !result.finished) return null;

  const getName = (uid: string) => room.players[uid]?.displayName ?? 'Jugador';

  return (
    <section className="card-salon border-[var(--accent)]/60 bg-[var(--accent-soft)] p-5 space-y-4">
      <div className="flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent)] text-[#14120c]">
          <Trophy className="h-6 w-6" />
        </div>
        <div className="space-y-1">
          <div className="text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
            Resultado final
          </div>
          <h2 className="font-display text-2xl font-bold leading-snug">{result.summary}</h2>
        </div>
      </div>

      {result.placements && result.placements.length > 0 && (
        <div className="space-y-1.5">
          {result.placements.map((p) => (
            <div
              key={p.uid}
              className="flex items-center justify-between gap-2 rounded-xl bg-[var(--surface)]/80 px-3.5 py-2 text-sm"
            >
              <span className="font-semibold">
                {p.rank}.º · {getName(p.uid)}
              </span>
              {p.label && (
                <span className="text-xs text-[var(--text-muted)] text-right">{p.label}</span>
              )}
            </div>
          ))}
        </div>
      )}

      {isHost ? (
        <button
          type="button"
          disabled={isSubmitting}
          onClick={onRematch}
          className="btn-primary w-full flex items-center justify-center gap-2"
        >
          <RotateCcw className="h-4 w-4" />
          {isSubmitting ? 'Preparando...' : 'Revancha en esta sala'}
        </button>
      ) : (
        <p className="text-center text-xs text-[var(--text-muted)]">
          El anfitrión puede lanzar una revancha en esta misma sala.
        </p>
      )}
    </section>
  );
}
