import { useEffect, useState } from 'react';
import { Clock, Film, Flame, Heart, Music } from 'lucide-react';
import type {
  CoopCinemaMove,
  CoopCinemaPlayerSecret,
  CoopCinemaPublicState,
} from '@salon/shared';
import type { GameViewProps } from '../types';

function formatLeft(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function CoopCinemaGameView({
  room,
  publicState,
  secret,
  isSubmitting,
  onMove,
  onTick,
}: GameViewProps<CoopCinemaPublicState, CoopCinemaPlayerSecret, CoopCinemaMove>) {
  const [selectedMovieId, setSelectedMovieId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (publicState.phase !== 'playing' || publicState.deadlineAtMs === null) return;
    const id = window.setInterval(() => {
      const t = Date.now();
      setNowMs(t);
      if (t >= publicState.deadlineAtMs! && onTick) void onTick();
    }, 500);
    return () => window.clearInterval(id);
  }, [publicState.phase, publicState.deadlineAtMs, onTick]);

  const pct = Math.round((publicState.solvedCount / Math.max(1, publicState.totalCount)) * 100);
  const leftMs = publicState.deadlineAtMs ? publicState.deadlineAtMs - nowMs : null;

  const availableMovies =
    publicState.distributionMode === 'asymmetric_lots'
      ? secret?.hand ?? []
      : publicState.batchMovies.filter((m) => !publicState.solvedPairs[m.id]);

  const takenAnswers = new Set(
    Object.values(publicState.solvedPairs).map((p) => p.answerId)
  );

  return (
    <div className="space-y-4">
      <div className="card-salon p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1 font-bold text-rose-500">
              <Heart className="h-4 w-4 fill-current" />
              {publicState.lives}/{publicState.maxLives}
            </span>
            <span className="inline-flex items-center gap-1 font-semibold text-amber-500">
              <Flame className="h-4 w-4" />
              x{publicState.streak}
            </span>
            <span className="font-mono font-bold text-[var(--accent)]">
              {publicState.score} pts
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-[var(--text-muted)]">
              {publicState.solvedCount}/{publicState.totalCount}
            </span>
            {leftMs !== null && (
              <span
                className={`inline-flex items-center gap-1 font-mono font-bold ${
                  leftMs < 30_000 ? 'text-[var(--danger)]' : 'text-[var(--text-muted)]'
                }`}
              >
                <Clock className="h-4 w-4" />
                {formatLeft(leftMs)}
              </span>
            )}
          </div>
        </div>

        <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]">
          <div className="h-full bg-emerald-500 transition-all" style={{ width: `${pct}%` }} />
        </div>

        {publicState.lastFeedback && (
          <div
            className={`rounded-lg px-3 py-1.5 text-center text-xs font-medium ${
              publicState.lastFeedback.correct
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
            }`}
          >
            {room.players[publicState.lastFeedback.uid]?.displayName ?? 'Equipo'}:{' '}
            {publicState.lastFeedback.message}
          </div>
        )}
      </div>

      <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
        Lote {publicState.batchNumber}/{publicState.totalBatches} — Toca una película y luego su pareja
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {/* Películas */}
        <div className="space-y-2">
          {availableMovies.map((m) => {
            const selected = selectedMovieId === m.id;
            return (
              <button
                key={m.id}
                type="button"
                disabled={publicState.phase !== 'playing' || isSubmitting}
                onClick={() => setSelectedMovieId(selected ? null : m.id)}
                className={`w-full rounded-xl border p-3 text-left transition space-y-1 ${
                  selected
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border)] bg-[var(--surface)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm">{m.title}</span>
                  <span className="text-[11px] font-mono text-[var(--text-muted)] shrink-0">
                    {m.year}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[11px]">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-muted)] px-2 py-0.5 font-semibold text-[var(--accent)]">
                    {m.kindLabel === 'Dirección' ? (
                      <Film className="h-3 w-3" />
                    ) : (
                      <Music className="h-3 w-3" />
                    )}
                    {m.kindLabel}
                  </span>
                  <span className="text-[var(--text-muted)] truncate">{m.hint}</span>
                </div>
              </button>
            );
          })}

          {publicState.batchMovies
            .filter((m) => publicState.solvedPairs[m.id])
            .map((m) => {
              const pair = publicState.solvedPairs[m.id]!;
              return (
                <div
                  key={m.id}
                  className="rounded-xl border border-l-4 border-[var(--border)] bg-[var(--surface-muted)]/50 p-3 text-xs flex items-center justify-between gap-2"
                  style={{ borderLeftColor: pair.color }}
                >
                  <span className="font-medium truncate">{m.title}</span>
                  <span className="font-semibold shrink-0">{pair.answerLabel}</span>
                </div>
              );
            })}
        </div>

        {/* Directores / compositores */}
        <div className="space-y-2">
          {publicState.batchAnswers.map((ans) => {
            const used = takenAnswers.has(ans.id);
            return (
              <button
                key={ans.id}
                type="button"
                disabled={
                  used ||
                  !selectedMovieId ||
                  publicState.phase !== 'playing' ||
                  isSubmitting
                }
                onClick={() => {
                  if (!selectedMovieId) return;
                  const id = selectedMovieId;
                  setSelectedMovieId(null);
                  void onMove({ type: 'pair_items', movieId: id, answerId: ans.id });
                }}
                className={`flex min-h-[54px] w-full items-center justify-center rounded-xl border px-3 text-center text-sm font-semibold transition ${
                  used
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 opacity-60'
                    : selectedMovieId
                    ? 'border-[var(--accent)] bg-[var(--surface)] hover:bg-[var(--accent-soft)] cursor-pointer'
                    : 'border-[var(--border)] bg-[var(--surface-muted)]/50 opacity-75'
                }`}
              >
                {ans.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Leyenda del equipo */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {publicState.playerOrder.map((uid) => (
          <div
            key={uid}
            className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/50 px-3 py-2 text-xs"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="h-3 w-3 rounded-full shrink-0"
                style={{ backgroundColor: publicState.colors[uid] }}
              />
              <span className="truncate font-semibold">
                {room.players[uid]?.displayName ?? 'Jugador'}
              </span>
            </div>
            <span className="font-mono text-[var(--text-muted)] shrink-0">
              {publicState.countsByPlayer[uid] ?? 0}
              {publicState.distributionMode === 'asymmetric_lots'
                ? ` (+${publicState.pendingByPlayer[uid] ?? 0})`
                : ''}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
