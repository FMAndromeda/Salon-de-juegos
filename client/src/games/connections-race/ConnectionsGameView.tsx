import { useEffect, useMemo, useState } from 'react';
import { Clock, Flag, RotateCcw, Send, Shuffle } from 'lucide-react';
import {
  CONNECTIONS_DIFFICULTY_META,
  normalizeSpanish,
  type ConnectionsDifficulty,
  type ConnectionsRaceMove,
  type ConnectionsRacePlayerSecret,
  type ConnectionsRacePublicState,
} from '@salon/shared';
import type { GameViewProps } from '../types';

function formatClock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function ConnectionsGameView({
  room,
  publicState,
  secret,
  currentUserId,
  isSubmitting,
  onMove,
  onTick,
}: GameViewProps<ConnectionsRacePublicState, ConnectionsRacePlayerSecret, ConnectionsRaceMove>) {
  const [selected, setSelected] = useState<string[]>([]);
  const [tileOrder, setTileOrder] = useState<string[]>(publicState.tiles);
  const [confirmGiveUp, setConfirmGiveUp] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    setTileOrder((prev) => {
      if (prev.length === publicState.tiles.length && prev.every((w) => publicState.tiles.includes(w))) {
        return prev;
      }
      return publicState.tiles;
    });
  }, [publicState.tiles]);

  useEffect(() => {
    if (publicState.phase !== 'playing' || publicState.deadlineAtMs === null) return;
    const id = window.setInterval(() => {
      const t = Date.now();
      setNowMs(t);
      if (t >= publicState.deadlineAtMs! && onTick) void onTick();
    }, 500);
    return () => window.clearInterval(id);
  }, [publicState.phase, publicState.deadlineAtMs, onTick]);

  const solvedGroups = secret?.solvedGroups ?? [];
  const solvedWordSet = useMemo(() => {
    const s = new Set<string>();
    for (const g of solvedGroups) {
      for (const w of g.items) s.add(normalizeSpanish(w));
    }
    return s;
  }, [solvedGroups]);

  const remainingTiles = useMemo(
    () => tileOrder.filter((w) => !solvedWordSet.has(normalizeSpanish(w))),
    [tileOrder, solvedWordSet]
  );

  // Limpiar palabras ya resueltas de la selección
  useEffect(() => {
    setSelected((prev) => prev.filter((w) => !solvedWordSet.has(normalizeSpanish(w))));
  }, [solvedWordSet]);

  const myProgress = publicState.progress[currentUserId];
  const isFinished = publicState.phase === 'finished' || Boolean(secret?.finished);
  const mistakes = secret?.mistakes ?? 0;
  const mistakesLeft = Math.max(0, publicState.maxMistakes - mistakes);
  const leftMs = publicState.deadlineAtMs ? publicState.deadlineAtMs - nowMs : null;

  const displayedGroups =
    publicState.phase === 'finished' && publicState.revealedGroups
      ? [...publicState.revealedGroups].sort((a, b) => a.difficulty - b.difficulty)
      : solvedGroups;

  function toggleTile(word: string) {
    if (isFinished || isSubmitting) return;
    setSelected((prev) => {
      if (prev.includes(word)) return prev.filter((w) => w !== word);
      if (prev.length >= 4) return prev;
      return [...prev, word];
    });
  }

  function shuffleLocal() {
    setTileOrder((prev) => {
      const out = [...prev];
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = out[i]!;
        out[i] = out[j]!;
        out[j] = tmp;
      }
      return out;
    });
  }

  async function handleSubmit() {
    if (selected.length !== 4 || isFinished || isSubmitting) return;
    const words = [...selected] as [string, string, string, string];
    await onMove({ type: 'submit_group', words });
    setSelected([]);
  }

  const hintText = (() => {
    switch (secret?.lastHint) {
      case 'solved':
        return { text: '¡Categoría encontrada!', tone: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' };
      case 'one_away':
        return { text: '¡A solo una palabra de acertar!', tone: 'bg-amber-500/20 text-amber-800 dark:text-amber-200' };
      case 'duplicate':
        return { text: 'Ya probaste esa combinación (sin penalización).', tone: 'bg-sky-500/15 text-sky-700 dark:text-sky-300' };
      case 'wrong':
        return { text: 'No forman una categoría. Sigue probando.', tone: 'bg-rose-500/15 text-rose-700 dark:text-rose-300' };
      default:
        return null;
    }
  })();

  return (
    <div className="space-y-4">
      {/* Cabecera */}
      <div className="card-salon p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            {publicState.dailyLabel ? `Reto diario · ${publicState.dailyLabel}` : 'Agrupa 4 palabras relacionadas'}
          </div>
          <div className="flex items-center gap-2 text-sm font-semibold">
            <span>Errores restantes:</span>
            <div className="flex items-center gap-1.5">
              {Array.from({ length: publicState.maxMistakes }, (_, i) => (
                <span
                  key={i}
                  className={`h-3 w-3 rounded-full transition ${
                    i < mistakesLeft
                      ? 'bg-[var(--accent)] shadow-sm'
                      : 'bg-[var(--surface-muted)] ring-1 ring-[var(--border)]'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {myProgress && myProgress.finished && (
            <span className="rounded-full bg-[var(--accent-soft)] px-3 py-1 font-mono text-xs font-bold text-[var(--accent)]">
              {myProgress.score} pts
            </span>
          )}
          {leftMs !== null && publicState.phase === 'playing' && (
            <span
              className={`inline-flex items-center gap-1 font-mono text-sm font-extrabold tabular-nums ${
                leftMs <= 30_000 ? 'text-[var(--danger)]' : 'text-[var(--text-muted)]'
              }`}
            >
              <Clock className="h-4 w-4" />
              {formatClock(leftMs)}
            </span>
          )}
        </div>
      </div>

      {/* Toast de pista */}
      {hintText && publicState.phase === 'playing' && (
        <div className={`rounded-xl px-4 py-2 text-center text-sm font-semibold ${hintText.tone}`}>
          {hintText.text}
        </div>
      )}

      {/* Categorías resueltas / reveladas */}
      {displayedGroups.length > 0 && (
        <div className="space-y-2">
          {displayedGroups.map((g) => {
            const meta = CONNECTIONS_DIFFICULTY_META[g.difficulty as ConnectionsDifficulty];
            return (
              <div
                key={g.id}
                className="rounded-xl px-4 py-3 text-center shadow-sm"
                style={{ backgroundColor: meta.bg, color: meta.text }}
              >
                <div className="text-xs font-extrabold uppercase tracking-wider">
                  {g.title}
                </div>
                <div className="mt-0.5 text-sm font-semibold">
                  {g.items.join(' · ')}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Cuadrícula 4x4 de palabras pendientes */}
      {publicState.phase === 'playing' && !isFinished && remainingTiles.length > 0 && (
        <div className="space-y-3">
          <div className="grid grid-cols-4 gap-2">
            {remainingTiles.map((word) => {
              const isSelected = selected.includes(word);
              return (
                <button
                  key={word}
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => toggleTile(word)}
                  className={`flex min-h-[60px] sm:min-h-[68px] items-center justify-center rounded-xl border px-1.5 py-2 text-center text-[11px] sm:text-xs font-extrabold uppercase tracking-tight leading-tight transition select-none break-words ${
                    isSelected
                      ? 'border-[var(--accent)] bg-zinc-800 text-amber-50 dark:bg-amber-400 dark:text-zinc-950 scale-[0.97] shadow-inner'
                      : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--accent)]/60 hover:bg-[var(--surface-muted)] shadow-sm'
                  }`}
                >
                  {word}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={shuffleLocal}
              className="btn-secondary min-h-[44px] px-3.5 text-xs flex items-center gap-1.5"
            >
              <Shuffle className="h-3.5 w-3.5" />
              Barajar
            </button>
            <button
              type="button"
              disabled={isSubmitting || selected.length === 0}
              onClick={() => setSelected([])}
              className="btn-secondary min-h-[44px] px-3.5 text-xs flex items-center gap-1.5"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Deseleccionar
            </button>
            <button
              type="button"
              disabled={isSubmitting || selected.length !== 4}
              onClick={() => void handleSubmit()}
              className="btn-primary min-h-[44px] px-5 text-xs flex items-center gap-1.5"
            >
              <Send className="h-3.5 w-3.5" />
              {isSubmitting ? 'Comprobando...' : `Enviar (${selected.length}/4)`}
            </button>

            {confirmGiveUp ? (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => {
                    setConfirmGiveUp(false);
                    void onMove({ type: 'give_up' });
                  }}
                  className="min-h-[44px] rounded-xl bg-[var(--danger)] px-3 text-xs font-bold text-white"
                >
                  Confirmar
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmGiveUp(false)}
                  className="btn-secondary min-h-[44px] px-2.5 text-xs"
                >
                  No
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setConfirmGiveUp(true)}
                className="btn-secondary min-h-[44px] px-3 text-xs text-[var(--danger)] flex items-center gap-1.5"
              >
                <Flag className="h-3.5 w-3.5" />
                Rendirse
              </button>
            )}
          </div>
        </div>
      )}

      {publicState.phase === 'playing' && isFinished && (
        <div className="card-salon p-4 text-center text-sm text-[var(--text-muted)]">
          {myProgress?.won
            ? '¡Has completado las 4 categorías! Esperando a que terminen los demás...'
            : 'Has terminado tu intento. Esperando al resto de la sala para revelar la solución...'}
        </div>
      )}

      {/* Progreso en directo de rivales */}
      <section className="card-salon p-4 space-y-2.5">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Progreso de la sala
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {publicState.playerOrder.map((uid) => {
            const p = publicState.progress[uid];
            const name = room.players[uid]?.displayName ?? 'Jugador';
            if (!p) return null;
            return (
              <div
                key={uid}
                className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/50 px-3 py-2"
              >
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold">
                    {name}
                    {uid === currentUserId ? ' (tú)' : ''}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    {p.solvedCount}/4 · {p.mistakes} fallos
                    {p.elapsedMs !== null ? ` · ${formatClock(p.elapsedMs)}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {[0, 1, 2, 3].map((slot) => {
                    const diff = p.solvedDifficulties[slot];
                    return (
                      <span
                        key={slot}
                        className="h-5 w-5 rounded-md border border-black/15"
                        style={{
                          backgroundColor:
                            diff !== undefined
                              ? CONNECTIONS_DIFFICULTY_META[diff].bg
                              : 'var(--surface)',
                        }}
                      />
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
