import { Fragment, useEffect, useState } from 'react';
import { Clock, Flame, Heart, Plus } from 'lucide-react';
import type {
  CoopHistoryMove,
  CoopHistoryPlayerSecret,
  CoopHistoryPublicState,
} from '@salon/shared';
import type { GameViewProps } from '../types';

function formatLeft(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function CoopHistoryGameView({
  room,
  publicState,
  secret,
  isSubmitting,
  onMove,
  onTick,
}: GameViewProps<CoopHistoryPublicState, CoopHistoryPlayerSecret, CoopHistoryMove>) {
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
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

  const activeTimelineCard =
    publicState.distributionMode === 'asymmetric_lots'
      ? secret?.hand[0] ?? null
      : publicState.activeTimelineCard;

  const availableMatchCards =
    publicState.distributionMode === 'asymmetric_lots'
      ? secret?.hand ?? []
      : publicState.batchCards.filter((c) => !publicState.solvedBatchPairs[c.id]);

  const takenYears = new Set(
    Object.values(publicState.solvedBatchPairs).map((p) => p.yearLabel)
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

      {publicState.mode === 'timeline' ? (
        <div className="space-y-4">
          {publicState.phase === 'playing' && (
            <div className="card-salon border-[var(--accent)]/50 bg-[var(--accent-soft)] p-4 text-center space-y-1">
              {activeTimelineCard ? (
                <>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent)]">
                    {publicState.distributionMode === 'asymmetric_lots'
                      ? 'Tu hito privado — elige su hueco'
                      : 'Colocad este hito en la línea temporal'}
                  </div>
                  <div className="font-display text-xl font-bold">{activeTimelineCard.title}</div>
                  <div className="text-xs text-[var(--text-muted)]">{activeTimelineCard.hint}</div>
                </>
              ) : (
                <p className="text-sm font-semibold">
                  ¡Tu lote está colocado! Ayuda al resto por voz.
                </p>
              )}
            </div>
          )}

          {/* Línea temporal vertical */}
          <div className="space-y-1.5">
            {publicState.phase === 'playing' && activeTimelineCard && (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() =>
                  void onMove({
                    type: 'place_on_timeline',
                    eventId: activeTimelineCard.id,
                    insertIndex: 0,
                  })
                }
                className="flex min-h-[38px] w-full items-center justify-center gap-1 rounded-xl border border-dashed border-[var(--accent)]/60 bg-[var(--surface-muted)]/40 text-xs font-semibold text-[var(--accent)] hover:bg-[var(--accent-soft)]"
              >
                <Plus className="h-3.5 w-3.5" />
                Colocar aquí (antes de {publicState.timeline[0]?.yearLabel})
              </button>
            )}

            {publicState.timeline.map((item, idx) => (
              <Fragment key={item.id}>
                <div
                  className="card-salon flex items-center justify-between gap-3 px-4 py-3 border-l-4"
                  style={{ borderLeftColor: item.color ?? 'var(--accent)' }}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold">{item.title}</div>
                    {item.placedBy && (
                      <div className="text-[11px] text-[var(--text-muted)]">
                        Colocado por {room.players[item.placedBy]?.displayName ?? 'Jugador'}
                      </div>
                    )}
                  </div>
                  <span className="shrink-0 rounded-lg bg-[var(--surface-muted)] px-2.5 py-1 font-mono text-xs font-extrabold">
                    {item.yearLabel}
                  </span>
                </div>

                {publicState.phase === 'playing' && activeTimelineCard && (
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() =>
                      void onMove({
                        type: 'place_on_timeline',
                        eventId: activeTimelineCard.id,
                        insertIndex: idx + 1,
                      })
                    }
                    className="flex min-h-[38px] w-full items-center justify-center gap-1 rounded-xl border border-dashed border-[var(--accent)]/60 bg-[var(--surface-muted)]/40 text-xs font-semibold text-[var(--accent)] hover:bg-[var(--accent-soft)]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Colocar aquí
                  </button>
                )}
              </Fragment>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Lote {publicState.batchNumber}/{publicState.totalBatches} — Toca un hito y luego su año
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {/* Columna hitos */}
            <div className="space-y-2">
              {availableMatchCards.map((card) => {
                const selected = selectedEventId === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    disabled={publicState.phase !== 'playing' || isSubmitting}
                    onClick={() => setSelectedEventId(selected ? null : card.id)}
                    className={`w-full rounded-xl border p-3 text-left transition ${
                      selected
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border)] bg-[var(--surface)]'
                    }`}
                  >
                    <div className="text-sm font-semibold">{card.title}</div>
                    <div className="text-[11px] text-[var(--text-muted)]">{card.hint}</div>
                  </button>
                );
              })}
              {publicState.batchCards
                .filter((c) => publicState.solvedBatchPairs[c.id])
                .map((c) => {
                  const pair = publicState.solvedBatchPairs[c.id]!;
                  return (
                    <div
                      key={c.id}
                      className="rounded-xl border border-l-4 border-[var(--border)] bg-[var(--surface-muted)]/50 p-3 text-xs flex items-center justify-between gap-2"
                      style={{ borderLeftColor: pair.color }}
                    >
                      <span className="font-medium">{c.title}</span>
                      <span className="font-mono font-bold shrink-0">{pair.yearLabel}</span>
                    </div>
                  );
                })}
            </div>

            {/* Columna años */}
            <div className="space-y-2">
              {publicState.batchYearLabels.map((yearLabel) => {
                const used = takenYears.has(yearLabel);
                return (
                  <button
                    key={yearLabel}
                    type="button"
                    disabled={
                      used ||
                      !selectedEventId ||
                      publicState.phase !== 'playing' ||
                      isSubmitting
                    }
                    onClick={() => {
                      if (!selectedEventId) return;
                      const id = selectedEventId;
                      setSelectedEventId(null);
                      void onMove({ type: 'match_date', eventId: id, yearLabel });
                    }}
                    className={`flex min-h-[52px] w-full items-center justify-center rounded-xl border font-mono text-base font-extrabold transition ${
                      used
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 opacity-60'
                        : selectedEventId
                        ? 'border-[var(--accent)] bg-[var(--surface)] hover:bg-[var(--accent-soft)] cursor-pointer'
                        : 'border-[var(--border)] bg-[var(--surface-muted)]/50 opacity-70'
                    }`}
                  >
                    {yearLabel}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Leyenda jugadores */}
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
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
