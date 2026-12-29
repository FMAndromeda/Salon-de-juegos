import { useEffect, useState } from 'react';
import { Clock, Heart, Flame } from 'lucide-react';
import type { CoopGeoMove, CoopGeoPlayerSecret, CoopGeoPublicState } from '@salon/shared';
import type { GameViewProps } from '../types';
import { WorldMapSvg } from './WorldMapSvg';
import { CountryFlag } from './CountryFlag';

function formatLeft(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export function CoopGeoGameView({
  room,
  publicState,
  secret,
  isSubmitting,
  onMove,
  onTick,
}: GameViewProps<CoopGeoPublicState, CoopGeoPlayerSecret, CoopGeoMove>) {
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

  const target =
    publicState.distributionMode === 'asymmetric_lots'
      ? secret?.currentTarget ?? null
      : publicState.currentTarget;

  const pct = Math.round((publicState.solvedCount / Math.max(1, publicState.totalCount)) * 100);
  const leftMs = publicState.deadlineAtMs ? publicState.deadlineAtMs - nowMs : null;
  const lastWrongIso2 =
    publicState.lastFeedback && !publicState.lastFeedback.correct
      ? publicState.lastFeedback.clickedIso2
      : null;

  return (
    <div className="space-y-4">
      {/* HUD cooperativo */}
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

        <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]">
          <div
            className="h-full bg-emerald-500 transition-all"
            style={{ width: `${pct}%` }}
          />
        </div>

        {publicState.phase === 'playing' && (
          <div className="rounded-xl border border-[var(--accent)]/40 bg-[var(--accent-soft)] p-3.5 text-center space-y-2">
            {target ? (
              <>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent)]">
                  {publicState.distributionMode === 'asymmetric_lots'
                    ? 'Tu objetivo privado'
                    : 'Localizad en el mapa'}{' '}
                  ({publicState.solvedCount}/{publicState.totalCount})
                </div>
                {target.flag && (
                  <div className="py-1">
                    <CountryFlag flagEmoji={target.flag} size="lg" alt="Bandera a localizar" />
                  </div>
                )}
                <div
                  className={
                    publicState.mode === 'flags'
                      ? 'font-display text-base sm:text-lg font-bold'
                      : 'font-display text-2xl font-bold'
                  }
                >
                  {target.label}
                </div>
                {target.hint && (
                  <div className="text-xs text-[var(--text-muted)]">{target.hint}</div>
                )}
              </>
            ) : (
              <p className="text-sm font-semibold">
                ¡Lote completado! Ayuda a tus compañeros por voz.
              </p>
            )}
          </div>
        )}

        {publicState.lastFeedback && (
          <div
            className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-center text-xs font-medium ${
              publicState.lastFeedback.correct
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
            }`}
          >
            <span>{room.players[publicState.lastFeedback.uid]?.displayName ?? 'Alguien'}:</span>
            <CountryFlag
              iso2={publicState.lastFeedback.clickedIso2}
              size="xs"
              alt={`Bandera de ${publicState.lastFeedback.clickedName}`}
            />
            <span>
              {publicState.lastFeedback.correct
                ? `¡Acertó ${publicState.lastFeedback.clickedName}!`
                : `Pulsó ${publicState.lastFeedback.clickedName} (−1 vida)`}
            </span>
          </div>
        )}
      </div>

      {/* Mapa interactivo */}
      <WorldMapSvg
        region={publicState.region}
        solved={publicState.solved}
        lastWrongIso2={lastWrongIso2}
        disabled={publicState.phase !== 'playing' || isSubmitting || !target}
        onSelectCountry={(iso2) => void onMove({ type: 'select_country', iso2 })}
      />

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
