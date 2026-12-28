import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Clock, Eraser, Flag, Pencil } from 'lucide-react';
import {
  findSudokuConflicts,
  SUDOKU_DIFFICULTY_LABELS,
  type SudokuRaceMove,
  type SudokuRacePlayerSecret,
  type SudokuRacePublicState,
} from '@salon/shared';
import type { GameViewProps } from '../types';

function formatMs(ms: number | null | undefined): string {
  if (!ms || ms <= 0) return '0:00';
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function SudokuGameView({
  room,
  publicState,
  secret,
  currentUserId,
  isSubmitting,
  onMove,
}: GameViewProps<SudokuRacePublicState, SudokuRacePlayerSecret, SudokuRaceMove>) {
  const initialBoard = secret?.savedBoard && secret.savedBoard.length === 81
    ? secret.savedBoard
    : publicState.puzzle;

  const [board, setBoard] = useState(initialBoard);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [pencilMode, setPencilMode] = useState(false);
  const [notes, setNotes] = useState<Record<number, Set<number>>>({});
  const [elapsedNow, setElapsedNow] = useState(() => Math.max(0, Date.now() - publicState.startedAtMs));
  const lastReportedFilledRef = useRef<number>(-1);
  const hydratedSeedRef = useRef<number>(publicState.seed);
  const hasLocalEditRef = useRef<boolean>(false);

  const myProgress = publicState.progress[currentUserId];
  const iAmDone = Boolean(myProgress?.solved || myProgress?.gaveUp || publicState.phase === 'finished');

  // Resincronizar solo si cambia el tablero de la sala (revancha)
  useEffect(() => {
    if (hydratedSeedRef.current !== publicState.seed) {
      hydratedSeedRef.current = publicState.seed;
      hasLocalEditRef.current = false;
      setBoard(secret?.savedBoard && secret.savedBoard.length === 81 ? secret.savedBoard : publicState.puzzle);
      setNotes({});
      setSelectedIdx(null);
      lastReportedFilledRef.current = -1;
    }
  }, [publicState.seed, publicState.puzzle, secret?.savedBoard]);

  // Si el secreto llega después del estado público al recargar la página, hidratar una sola vez
  useEffect(() => {
    if (
      !hasLocalEditRef.current &&
      secret?.savedBoard &&
      secret.savedBoard.length === 81 &&
      secret.savedBoard !== board
    ) {
      setBoard(secret.savedBoard);
    }
  }, [board, secret?.savedBoard]);

  useEffect(() => {
    if (iAmDone) return;
    const id = window.setInterval(() => {
      setElapsedNow(Math.max(0, Date.now() - publicState.startedAtMs));
    }, 1000);
    return () => window.clearInterval(id);
  }, [iAmDone, publicState.startedAtMs]);

  const conflicts = useMemo(() => {
    if (!publicState.showConflicts) return new Set<number>();
    return new Set(findSudokuConflicts(board));
  }, [board, publicState.showConflicts]);

  const filledBlanksCount = useMemo(() => {
    let count = 0;
    for (let i = 0; i < 81; i++) {
      if (publicState.puzzle[i] === '0' && board[i] !== '0') count++;
    }
    return count;
  }, [board, publicState.puzzle]);

  const isBoardComplete = filledBlanksCount >= publicState.totalBlanks;

  // Reportar checkpoint cada 5 celdas rellenadas para actualizar las barras rivales
  useEffect(() => {
    if (iAmDone || isSubmitting) return;
    if (filledBlanksCount === 0) return;
    if (
      filledBlanksCount !== lastReportedFilledRef.current &&
      filledBlanksCount % 5 === 0
    ) {
      lastReportedFilledRef.current = filledBlanksCount;
      void onMove({ type: 'report_progress', board });
    }
  }, [board, filledBlanksCount, iAmDone, isSubmitting, onMove]);

  const applyDigit = useCallback(
    (digit: number) => {
      if (iAmDone || selectedIdx === null) return;
      if (publicState.puzzle[selectedIdx] !== '0') return;
      hasLocalEditRef.current = true;

      if (digit === 0) {
        setBoard((prev) => prev.slice(0, selectedIdx) + '0' + prev.slice(selectedIdx + 1));
        setNotes((prev) => {
          const next = { ...prev };
          delete next[selectedIdx];
          return next;
        });
        return;
      }

      if (pencilMode) {
        setNotes((prev) => {
          const current = new Set(prev[selectedIdx] ?? []);
          if (current.has(digit)) current.delete(digit);
          else current.add(digit);
          return { ...prev, [selectedIdx]: current };
        });
        return;
      }

      setBoard((prev) => prev.slice(0, selectedIdx) + String(digit) + prev.slice(selectedIdx + 1));
      setNotes((prev) => {
        if (!prev[selectedIdx]) return prev;
        const next = { ...prev };
        delete next[selectedIdx];
        return next;
      });
    },
    [iAmDone, pencilMode, publicState.puzzle, selectedIdx]
  );

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey || iAmDone) return;
      if (e.key >= '1' && e.key <= '9') {
        applyDigit(Number(e.key));
      } else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
        applyDigit(0);
      } else if (selectedIdx !== null) {
        if (e.key === 'ArrowUp' && selectedIdx >= 9) setSelectedIdx(selectedIdx - 9);
        if (e.key === 'ArrowDown' && selectedIdx < 72) setSelectedIdx(selectedIdx + 9);
        if (e.key === 'ArrowLeft' && selectedIdx % 9 > 0) setSelectedIdx(selectedIdx - 1);
        if (e.key === 'ArrowRight' && selectedIdx % 9 < 8) setSelectedIdx(selectedIdx + 1);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [applyDigit, iAmDone, selectedIdx]);

  const selectedValue = selectedIdx !== null ? board[selectedIdx] : '0';
  const selRow = selectedIdx !== null ? Math.floor(selectedIdx / 9) : -1;
  const selCol = selectedIdx !== null ? selectedIdx % 9 : -1;
  const selBox = selectedIdx !== null ? Math.floor(selRow / 3) * 3 + Math.floor(selCol / 3) : -1;

  const playersOrdered = Object.values(room.players).sort((a, b) => a.order - b.order);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 card-salon px-4 py-3">
        <div className="flex items-center gap-2 text-sm font-medium">
          <Clock className="h-4 w-4 text-[var(--accent)]" />
          <span className="font-mono tabular-nums">
            {myProgress?.elapsedMs ? formatMs(myProgress.elapsedMs) : formatMs(elapsedNow)}
          </span>
          <span className="rounded-full bg-[var(--surface-muted)] px-2 py-0.5 text-xs font-semibold text-[var(--text-muted)]">
            {SUDOKU_DIFFICULTY_LABELS[publicState.difficulty]}
          </span>
          {publicState.dailyLabel && (
            <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--accent)]">
              Diario
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
          <span>
            {filledBlanksCount}/{publicState.totalBlanks} casillas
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

      {/* Tablero 9x9 */}
      <div className="mx-auto w-full max-w-[396px] overflow-hidden rounded-xl border-2 border-[var(--text)]/60 bg-[var(--surface)] shadow-sm">
        <div className="grid grid-cols-9">
          {Array.from({ length: 81 }).map((_, idx) => {
            const r = Math.floor(idx / 9);
            const c = idx % 9;
            const b = Math.floor(r / 3) * 3 + Math.floor(c / 3);
            const isGiven = publicState.puzzle[idx] !== '0';
            const val = board[idx] ?? '0';
            const isSelected = idx === selectedIdx;
            const isPeer = selectedIdx !== null && !isSelected && (r === selRow || c === selCol || b === selBox);
            const isSameDigit = val !== '0' && selectedValue !== '0' && val === selectedValue && !isSelected;
            const hasConflict = conflicts.has(idx);
            const cellNotes = notes[idx];

            const borderR = c === 2 || c === 5 ? 'border-r-2 border-r-[var(--text)]/50' : c < 8 ? 'border-r border-r-[var(--border)]' : '';
            const borderB = r === 2 || r === 5 ? 'border-b-2 border-b-[var(--text)]/50' : r < 8 ? 'border-b border-b-[var(--border)]' : '';

            return (
              <button
                key={idx}
                type="button"
                onClick={() => setSelectedIdx(idx)}
                className={`relative flex aspect-square items-center justify-center text-lg sm:text-xl select-none transition-colors ${borderR} ${borderB} ${
                  isSelected
                    ? 'bg-[var(--accent)]/35'
                    : hasConflict
                      ? 'bg-[var(--danger)]/20'
                      : isSameDigit
                        ? 'bg-[var(--accent)]/15'
                        : isPeer
                          ? 'bg-[var(--surface-muted)]/90'
                          : 'bg-transparent'
                } ${
                  hasConflict
                    ? 'text-[var(--danger)] font-bold'
                    : isGiven
                      ? 'text-[var(--text)] font-bold'
                      : 'text-[var(--accent-strong)] font-semibold'
                }`}
              >
                {val !== '0' ? (
                  val
                ) : cellNotes && cellNotes.size > 0 ? (
                  <div className="grid grid-cols-3 grid-rows-3 w-full h-full p-0.5 text-[9px] leading-none text-[var(--text-muted)]">
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                      <span key={n} className="flex items-center justify-center">
                        {cellNotes.has(n) ? n : ''}
                      </span>
                    ))}
                  </div>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      {myProgress && myProgress.mistakes > 0 && !myProgress.solved && !myProgress.gaveUp && (
        <div className="rounded-xl border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-4 py-2.5 text-center text-xs font-medium text-[var(--danger)]">
          Hay errores en el tablero enviado. Revisa las filas, columnas y cajas (fallos:{' '}
          {myProgress.mistakes}).
        </div>
      )}

      {iAmDone && publicState.phase === 'playing' && (
        <div className="card-salon p-4 text-center text-sm font-medium border-[var(--accent)]/50">
          {myProgress?.solved
            ? '¡Sudoku completado! Esperando al resto...'
            : 'Te has rendido. Esperando al resto...'}
        </div>
      )}

      {/* Teclado táctil */}
      {!iAmDone && (
        <div className="mx-auto max-w-[396px] space-y-2">
          <div className="grid grid-cols-5 gap-1.5">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
              <button
                key={n}
                type="button"
                disabled={isSubmitting || selectedIdx === null}
                onClick={() => applyDigit(n)}
                className="btn-secondary text-lg font-bold active:scale-95"
              >
                {n}
              </button>
            ))}
            <button
              type="button"
              disabled={isSubmitting || selectedIdx === null}
              onClick={() => applyDigit(0)}
              aria-label="Borrar casilla"
              className="btn-secondary flex items-center justify-center"
            >
              <Eraser className="h-5 w-5" />
            </button>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPencilMode((p) => !p)}
              className={`flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition ${
                pencilMode
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border)] bg-[var(--surface-muted)] text-[var(--text)]'
              }`}
            >
              <Pencil className="h-4 w-4" />
              Notas: {pencilMode ? 'Sí' : 'No'}
            </button>

            <button
              type="button"
              disabled={!isBoardComplete || isSubmitting}
              onClick={() => onMove({ type: 'submit_solution', board })}
              className="btn-primary flex-1 flex items-center justify-center gap-1.5 px-3 text-sm"
            >
              <CheckCircle2 className="h-4 w-4" />
              Comprobar y terminar
            </button>
          </div>
        </div>
      )}

      {/* Barras de progreso del grupo */}
      <section className="card-salon p-4 space-y-2.5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Carrera en vivo
        </h3>
        <div className="space-y-2">
          {playersOrdered.map((p) => {
            const prog = publicState.progress[p.uid];
            const pct = p.uid === currentUserId
              ? Math.round((filledBlanksCount / Math.max(1, publicState.totalBlanks)) * 100)
              : prog?.progressPct ?? 0;
            return (
              <div key={p.uid} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold">
                    {p.displayName} {p.uid === currentUserId ? '(tú)' : ''}
                  </span>
                  <span className="text-[var(--text-muted)]">
                    {prog?.solved
                      ? `¡Completado! (${formatMs(prog.elapsedMs)})`
                      : prog?.gaveUp
                        ? 'Se rindió'
                        : `${pct}%${prog && prog.mistakes > 0 ? ` · ${prog.mistakes} fallo(s)` : ''}`}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      prog?.solved ? 'bg-emerald-500' : prog?.gaveUp ? 'bg-zinc-500' : 'bg-[var(--accent)]'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
