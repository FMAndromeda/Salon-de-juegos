import { useCallback, useEffect, useMemo, useState } from 'react';
import { Delete, Flag, CornerDownLeft, Trophy, Clock } from 'lucide-react';
import {
  normalizeWordleWord,
  validateWordleGuessLocal,
  type WordleRaceMove,
  type WordleRacePlayerSecret,
  type WordleRacePublicState,
  type WordleTileStatus,
} from '@salon/shared';
import type { GameViewProps } from '../types';

const KEYBOARD_ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'Ñ'],
  ['ENTER', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'BACK'],
];

const STATUS_PRIORITY: Record<WordleTileStatus, number> = {
  correct: 3,
  present: 2,
  absent: 1,
};

function tileClasses(status: WordleTileStatus | undefined): string {
  if (status === 'correct') {
    return 'bg-emerald-600 border-emerald-600 text-white';
  }
  if (status === 'present') {
    return 'bg-amber-500 border-amber-500 text-zinc-950';
  }
  if (status === 'absent') {
    return 'bg-zinc-600/80 border-zinc-600/80 text-white dark:bg-zinc-800 dark:border-zinc-700';
  }
  return 'bg-[var(--surface-muted)]/60 border-[var(--border)] text-[var(--text)]';
}

function keyClasses(status: WordleTileStatus | undefined): string {
  if (status === 'correct') return 'bg-emerald-600 text-white border-emerald-500';
  if (status === 'present') return 'bg-amber-500 text-zinc-950 border-amber-400';
  if (status === 'absent') return 'bg-zinc-500/40 text-[var(--text-muted)] border-transparent';
  return 'bg-[var(--surface-muted)] text-[var(--text)] border-[var(--border)]';
}

function formatMs(ms: number | null | undefined): string {
  if (!ms || ms <= 0) return '0:00';
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function WordleGameView({
  room,
  publicState,
  secret,
  currentUserId,
  isSubmitting,
  onMove,
}: GameViewProps<WordleRacePublicState, WordleRacePlayerSecret, WordleRaceMove>) {
  const [draft, setDraft] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [elapsedNow, setElapsedNow] = useState(() => Math.max(0, Date.now() - publicState.startedAtMs));

  const myProgress = publicState.progress[currentUserId];
  const guesses = secret?.guesses ?? [];
  const iAmDone = Boolean(myProgress?.solved || myProgress?.failed || publicState.phase === 'finished');

  useEffect(() => {
    if (iAmDone) return;
    const id = window.setInterval(() => {
      setElapsedNow(Math.max(0, Date.now() - publicState.startedAtMs));
    }, 1000);
    return () => window.clearInterval(id);
  }, [iAmDone, publicState.startedAtMs]);

  const keyStatuses = useMemo(() => {
    const map = new Map<string, WordleTileStatus>();
    for (const g of guesses) {
      g.word.split('').forEach((ch, idx) => {
        const st = g.statuses[idx];
        if (!st) return;
        const prev = map.get(ch);
        if (!prev || STATUS_PRIORITY[st] > STATUS_PRIORITY[prev]) {
          map.set(ch, st);
        }
      });
    }
    return map;
  }, [guesses]);

  const handleSubmit = useCallback(async () => {
    if (iAmDone || isSubmitting) return;
    const cleaned = normalizeWordleWord(draft);
    const check = validateWordleGuessLocal(cleaned, publicState.strictDictionary);
    if (!check.ok) {
      setLocalError(check.message);
      return;
    }
    setLocalError(null);
    await onMove({ type: 'submit_guess', word: cleaned });
    setDraft('');
  }, [draft, iAmDone, isSubmitting, onMove, publicState.strictDictionary]);

  const pressKey = useCallback(
    (key: string) => {
      if (iAmDone || isSubmitting) return;
      setLocalError(null);
      if (key === 'ENTER') {
        void handleSubmit();
      } else if (key === 'BACK') {
        setDraft((prev) => prev.slice(0, -1));
      } else if (/^[A-ZÑ]$/.test(key) && draft.length < 5) {
        setDraft((prev) => prev + key);
      }
    },
    [draft.length, handleSubmit, iAmDone, isSubmitting]
  );

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        pressKey('ENTER');
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        pressKey('BACK');
      } else if (/^[a-zA-ZñÑ]$/.test(e.key)) {
        pressKey(e.key.toUpperCase());
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pressKey]);

  const rivals = Object.values(room.players)
    .filter((p) => p.uid !== currentUserId)
    .sort((a, b) => a.order - b.order);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 card-salon px-4 py-3">
        <div className="flex items-center gap-2 text-sm font-medium">
          <Clock className="h-4 w-4 text-[var(--accent)]" />
          <span className="font-mono tabular-nums">
            {myProgress?.elapsedMs ? formatMs(myProgress.elapsedMs) : formatMs(elapsedNow)}
          </span>
          {publicState.dailyLabel && (
            <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--accent)]">
              Diario {publicState.dailyLabel}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
          <span>
            {guesses.length}/{publicState.maxAttempts} intentos
          </span>
          {!iAmDone && (
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => onMove({ type: 'give_up' })}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 text-xs font-semibold hover:brightness-110"
            >
              <Flag className="h-3.5 w-3.5" />
              Rendirme
            </button>
          )}
        </div>
      </div>

      {publicState.revealedWord && (
        <div className="card-salon p-4 text-center space-y-1 border-[var(--accent)]/60">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
            <Trophy className="h-4 w-4" />
            Palabra secreta
          </div>
          <p className="font-mono text-3xl font-bold tracking-[0.25em]">{publicState.revealedWord}</p>
        </div>
      )}

      {iAmDone && publicState.phase === 'playing' && (
        <div className="card-salon p-4 text-center text-sm font-medium border-[var(--accent)]/50">
          {myProgress?.solved
            ? '¡Palabra resuelta! Esperando al resto del grupo...'
            : 'Sin más intentos. Esperando al resto del grupo...'}
        </div>
      )}

      {/* Tablero principal */}
      <div className="mx-auto flex w-full max-w-[330px] flex-col gap-1.5">
        {Array.from({ length: publicState.maxAttempts }).map((_, rowIdx) => {
          const submitted = guesses[rowIdx];
          const isCurrent = !iAmDone && rowIdx === guesses.length;
          return (
            <div key={rowIdx} className="grid grid-cols-5 gap-1.5">
              {Array.from({ length: 5 }).map((__, colIdx) => {
                const char = submitted ? submitted.word[colIdx] : isCurrent ? draft[colIdx] : '';
                const status = submitted?.statuses[colIdx];
                return (
                  <div
                    key={colIdx}
                    className={`flex aspect-square items-center justify-center rounded-xl border-2 text-2xl font-extrabold uppercase select-none transition-colors ${tileClasses(
                      status
                    )} ${isCurrent && char ? 'border-[var(--accent)]' : ''}`}
                  >
                    {char ?? ''}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>

      {localError && (
        <p className="text-center text-sm font-medium text-[var(--danger)]">{localError}</p>
      )}

      {!iAmDone && (
        <div className="mx-auto max-w-md space-y-1.5 pt-1">
          {KEYBOARD_ROWS.map((row, rowIdx) => (
            <div key={rowIdx} className="flex justify-center gap-1">
              {row.map((key) => {
                const isWide = key === 'ENTER' || key === 'BACK';
                const status = !isWide ? keyStatuses.get(key) : undefined;
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => pressKey(key)}
                    aria-label={key === 'BACK' ? 'Borrar letra' : key === 'ENTER' ? 'Enviar palabra' : key}
                    className={`flex min-h-[48px] items-center justify-center rounded-lg border text-sm font-bold transition active:scale-95 ${
                      isWide ? 'flex-[1.55] px-2 text-xs' : 'flex-1'
                    } ${keyClasses(status)}`}
                  >
                    {key === 'BACK' ? (
                      <Delete className="h-4 w-4" />
                    ) : key === 'ENTER' ? (
                      <CornerDownLeft className="h-4 w-4" />
                    ) : (
                      key
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}

      {/* Progreso de rivales (solo colores, sin letras) */}
      {rivals.length > 0 && (
        <section className="card-salon p-4 space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Progreso del grupo
          </h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {rivals.map((rival) => {
              const p = publicState.progress[rival.uid];
              return (
                <div
                  key={rival.uid}
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/40 p-2.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-1 text-xs">
                    <span className="truncate font-semibold">{rival.displayName}</span>
                    <span className="shrink-0 text-[var(--text-muted)]">
                      {p?.solved
                        ? `✓ ${p.attemptsUsed}/${publicState.maxAttempts}`
                        : p?.failed
                          ? '✕'
                          : `${p?.attemptsUsed ?? 0}/${publicState.maxAttempts}`}
                    </span>
                  </div>
                  <div className="flex flex-col gap-1">
                    {Array.from({ length: publicState.maxAttempts }).map((_, rIdx) => {
                      const row = p?.rows[rIdx];
                      return (
                        <div key={rIdx} className="grid grid-cols-5 gap-1">
                          {Array.from({ length: 5 }).map((__, cIdx) => {
                            const st = row?.[cIdx];
                            return (
                              <span
                                key={cIdx}
                                className={`h-2.5 rounded-sm ${
                                  st === 'correct'
                                    ? 'bg-emerald-500'
                                    : st === 'present'
                                      ? 'bg-amber-400'
                                      : st === 'absent'
                                        ? 'bg-zinc-500/70'
                                        : 'bg-[var(--border)]'
                                }`}
                              />
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
