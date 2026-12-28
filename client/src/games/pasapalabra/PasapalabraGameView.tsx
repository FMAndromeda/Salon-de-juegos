import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronUp, FastForward, Send, SkipForward, X } from 'lucide-react';
import type {
  PasapalabraMove,
  PasapalabraPlayerSecret,
  PasapalabraPublicState,
} from '@salon/shared';
import type { GameViewProps } from '../types';
import { RoscoRing } from './RoscoRing';

export function PasapalabraGameView({
  room,
  publicState,
  secret,
  currentUserId,
  isSubmitting,
  onMove,
  onTick,
}: GameViewProps<PasapalabraPublicState, PasapalabraPlayerSecret, PasapalabraMove>) {
  const [answerText, setAnswerText] = useState('');
  const [showAllAnswers, setShowAllAnswers] = useState(false);
  const [remainingMs, setRemainingMs] = useState(0);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const tickedKeyRef = useRef<string | null>(null);
  const rivalTickedRef = useRef<Set<string>>(new Set());

  const isAuto = publicState.controlMode === 'auto';
  const myContestant = publicState.contestants[currentUserId] ?? null;
  const activeUid = isAuto ? currentUserId : publicState.activeContestantUid;
  const activeContestant = isAuto
    ? myContestant
    : activeUid
      ? publicState.contestants[activeUid] ?? null
      : null;
  const isPresenter = !isAuto && publicState.presenterUid === currentUserId;
  const isMyTurn =
    publicState.phase === 'playing' &&
    (isAuto ? Boolean(myContestant && !myContestant.finished) : activeUid === currentUserId);
  const activePlayerName = activeUid ? (room.players[activeUid]?.displayName ?? 'Jugador') : '';

  useEffect(() => {
    if (publicState.phase !== 'playing') {
      setRemainingMs(0);
      return;
    }

    // Reloj principal para el rosco activo (propio en modo auto, concursante activo en presentador)
    const deadline = activeContestant?.deadlineAtMs ?? null;
    if (!deadline) {
      setRemainingMs(activeContestant?.remainingMs ?? 0);
    } else {
      const tickKey = `${room.roundNumber}:${activeUid}:${deadline}`;
      const update = () => {
        const now = Date.now();
        setNowTick(now);
        const left = Math.max(0, deadline - now);
        setRemainingMs(left);
        if (left <= 0 && onTick && tickedKeyRef.current !== tickKey) {
          tickedKeyRef.current = tickKey;
          void onTick();
        }
      };
      update();
      const id = window.setInterval(update, 150);
      return () => window.clearInterval(id);
    }
  }, [activeContestant?.deadlineAtMs, activeContestant?.remainingMs, activeUid, onTick, publicState.phase, room.roundNumber]);

  // En modo automático, si ya terminaste tu rosco, vigilar si algún rival agotó su reloj para cerrar la sala
  useEffect(() => {
    if (!isAuto || publicState.phase !== 'playing' || !myContestant?.finished) return;
    const id = window.setInterval(() => {
      const now = Date.now();
      setNowTick(now);
      if (!onTick) return;
      for (const uid of publicState.contestantIds) {
        const c = publicState.contestants[uid];
        if (!c || c.finished || c.deadlineAtMs === null) continue;
        const rKey = `${room.roundNumber}:${uid}:${c.deadlineAtMs}`;
        if (now >= c.deadlineAtMs && !rivalTickedRef.current.has(rKey)) {
          rivalTickedRef.current.add(rKey);
          void onTick();
          break;
        }
      }
    }, 500);
    return () => window.clearInterval(id);
  }, [isAuto, myContestant?.finished, onTick, publicState.contestantIds, publicState.contestants, publicState.phase, room.roundNumber]);

  const statusesForRing = isAuto
    ? (myContestant?.statuses ?? publicState.letters.map(() => 'pending'))
    : publicState.sharedStatuses.map((s) => s.status);

  const activeLetterIndex = isAuto
    ? (myContestant?.currentLetterIndex ?? 0)
    : publicState.activeLetterIndex;

  const clueToShow = isAuto
    ? secret?.currentEntry
      ? {
          letter: secret.currentEntry.letter,
          mode: secret.currentEntry.mode,
          clue: secret.currentEntry.clue,
        }
      : null
    : publicState.currentClue;

  const feedbackBadge = isAuto ? (secret?.lastFeedback ?? null) : publicState.lastAction;

  const activeLabel =
    publicState.phase === 'finished'
      ? '¡Rosco terminado!'
      : isAuto
        ? myContestant?.finished
          ? 'Tu rosco terminó'
          : 'Tu rosco'
        : activePlayerName
          ? `Turno de ${activePlayerName}`
          : '';

  async function handleAutoSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = answerText.trim();
    if (!trimmed || !isMyTurn || isSubmitting) return;
    await onMove({ type: 'submit_answer', answer: trimmed });
    setAnswerText('');
  }

  return (
    <div className="space-y-4">
      {/* Cabecera */}
      <div className="flex flex-wrap items-center justify-between gap-2 card-salon px-4 py-3 text-xs">
        <span className="font-semibold uppercase tracking-wider text-[var(--accent)]">
          {publicState.packTitle}
        </span>
        <span className="rounded-full bg-[var(--surface-muted)] px-2.5 py-0.5 font-semibold text-[var(--text-muted)]">
          {isAuto ? 'Modo automático' : 'Modo presentador'}
        </span>
      </div>

      {/* Rosco */}
      <div className="card-salon px-3 py-5">
        <RoscoRing
          letters={publicState.letters}
          statuses={statusesForRing}
          activeIndex={activeLetterIndex}
          remainingSeconds={Math.ceil(remainingMs / 1000)}
          activeLabel={activeLabel}
        />
      </div>

      {/* Aviso de espera en modo automático al terminar antes que los rivales */}
      {isAuto && myContestant?.finished && publicState.phase === 'playing' && (
        <div className="card-salon p-5 text-center space-y-1.5 border-[var(--accent)]/50">
          <p className="font-semibold text-base">¡Has completado tu rosco!</p>
          <p className="text-sm text-[var(--text-muted)]">
            Esperando al resto de concursantes...
          </p>
        </div>
      )}

      {/* Definición actual */}
      {publicState.phase === 'playing' && clueToShow && (!isAuto || !myContestant?.finished) && (
        <div className="card-salon p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-bold text-[var(--accent)]">
              {clueToShow.mode === 'starts_with' ? 'Empieza por' : 'Contiene la'}{' '}
              {clueToShow.letter}
            </span>
            {feedbackBadge && (
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  feedbackBadge.outcome === 'correct'
                    ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                    : feedbackBadge.outcome === 'wrong'
                      ? 'bg-[var(--danger)]/20 text-[var(--danger)]'
                      : 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                }`}
              >
                {feedbackBadge.letter}:{' '}
                {feedbackBadge.outcome === 'correct'
                  ? '¡Correcta!'
                  : feedbackBadge.outcome === 'wrong'
                    ? `Fallo${feedbackBadge.answerRevealed ? ` (${feedbackBadge.answerRevealed})` : ''}`
                    : feedbackBadge.outcome === 'timeout'
                      ? 'Tiempo agotado'
                      : 'Pasapalabra'}
              </span>
            )}
          </div>

          <p className="text-lg font-medium leading-snug">{clueToShow.clue}</p>

          {/* Tarjeta privada para presentador */}
          {isPresenter && secret?.currentEntry?.answer && (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                Respuesta correcta (solo tú la ves)
              </p>
              <p className="text-xl font-bold">{secret.currentEntry.answer}</p>
              {secret.currentEntry.aliases && secret.currentEntry.aliases.length > 0 && (
                <p className="text-xs text-[var(--text-muted)]">
                  También vale: {secret.currentEntry.aliases.join(', ')}
                </p>
              )}
            </div>
          )}

          {/* Controles del presentador */}
          {isPresenter && (
            <div className="grid grid-cols-3 gap-2 pt-1">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => onMove({ type: 'judge_correct' })}
                className="flex min-h-[54px] flex-col items-center justify-center rounded-xl bg-emerald-600 text-white text-sm font-bold hover:brightness-110 active:scale-95 disabled:opacity-50"
              >
                <Check className="h-5 w-5" />
                Acierto
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => onMove({ type: 'judge_wrong' })}
                className="flex min-h-[54px] flex-col items-center justify-center rounded-xl bg-red-600 text-white text-sm font-bold hover:brightness-110 active:scale-95 disabled:opacity-50"
              >
                <X className="h-5 w-5" />
                Fallo
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => onMove({ type: 'judge_pass' })}
                className="flex min-h-[54px] flex-col items-center justify-center rounded-xl bg-amber-500 text-zinc-950 text-sm font-bold hover:brightness-110 active:scale-95 disabled:opacity-50"
              >
                <SkipForward className="h-5 w-5" />
                Pasapalabra
              </button>
            </div>
          )}

          {/* Controles del jugador en modo automático */}
          {isAuto && isMyTurn && (
            <div className="space-y-2 pt-1">
              <form onSubmit={handleAutoSubmit} className="flex gap-2">
                <input
                  type="text"
                  value={answerText}
                  onChange={(e) => setAnswerText(e.target.value)}
                  placeholder="Escribe tu respuesta..."
                  maxLength={60}
                  autoComplete="off"
                  className="input-salon flex-1 min-w-0"
                />
                <button
                  type="submit"
                  disabled={isSubmitting || !answerText.trim()}
                  aria-label="Responder"
                  className="btn-primary px-4 flex items-center justify-center gap-1.5"
                >
                  <Send className="h-4 w-4" />
                  <span className="hidden sm:inline">Enviar</span>
                </button>
              </form>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => onMove({ type: 'pass_letter' })}
                  className="btn-secondary flex-1 flex items-center justify-center gap-1.5 text-sm"
                >
                  <SkipForward className="h-4 w-4" />
                  Pasapalabra
                </button>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => onMove({ type: 'finish_early' })}
                  className="btn-secondary flex-1 flex items-center justify-center gap-1.5 text-sm"
                >
                  <FastForward className="h-4 w-4" />
                  Plantarme
                </button>
              </div>
            </div>
          )}

          {/* Mensaje en espera (solo en modo presentador para concursantes que no están en turno) */}
          {!isAuto && !isPresenter && (
            <p className="text-center text-sm text-[var(--text-muted)]">
              Turno de <span className="font-semibold text-[var(--text)]">{activePlayerName}</span>. Responde por voz.
            </p>
          )}
        </div>
      )}

      {/* Feedback rápido en modo automático si acaba de terminarse o aún no llegó la siguiente pista */}
      {isAuto && !myContestant?.finished && publicState.phase === 'playing' && !clueToShow && (
        <div className="card-salon p-4 text-center text-sm text-[var(--text-muted)]">
          Cargando tu siguiente definición...
        </div>
      )}

      {/* Chuleta completa opcional solo para el presentador */}
      {isPresenter && secret?.allEntries && publicState.phase === 'playing' && (
        <div className="card-salon overflow-hidden">
          <button
            type="button"
            onClick={() => setShowAllAnswers((prev) => !prev)}
            className="flex min-h-[48px] w-full items-center justify-between px-4 text-sm font-semibold"
          >
            <span>Lista completa del rosco (solo presentador)</span>
            {showAllAnswers ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
          {showAllAnswers && (
            <div className="border-t border-[var(--border)] px-4 py-3 space-y-1.5 max-h-64 overflow-y-auto text-xs">
              {secret.allEntries.map((entry) => (
                <div key={entry.letter} className="flex items-start gap-2">
                  <span className="w-5 shrink-0 font-mono font-bold text-[var(--accent)]">
                    {entry.letter}
                  </span>
                  <span className="font-semibold shrink-0">{entry.answer}</span>
                  <span className="text-[var(--text-muted)] truncate">— {entry.clue}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Marcador de concursantes */}
      <section className="card-salon p-4 space-y-2.5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Concursantes
        </h3>
        <div className="space-y-1.5">
          {publicState.contestantIds.map((uid) => {
            const p = room.players[uid];
            const c = publicState.contestants[uid];
            if (!p || !c) return null;
            const secs =
              publicState.phase === 'playing' && !c.finished && c.deadlineAtMs !== null
                ? Math.max(0, Math.ceil((c.deadlineAtMs - nowTick) / 1000))
                : Math.ceil(c.remainingMs / 1000);
            const highlight = isAuto
              ? uid === currentUserId && publicState.phase === 'playing' && !c.finished
              : uid === activeUid && publicState.phase === 'playing';
            return (
              <div
                key={uid}
                className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-sm ${
                  highlight
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border)] bg-[var(--surface-muted)]/40'
                }`}
              >
                <span className="truncate font-semibold">
                  {p.displayName} {uid === currentUserId ? '(tú)' : ''}
                </span>
                <div className="flex items-center gap-3 shrink-0 font-mono text-xs">
                  <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                    ✓ {c.correctCount}
                  </span>
                  <span className="text-[var(--danger)] font-bold">✕ {c.wrongCount}</span>
                  <span className="text-[var(--text-muted)]">
                    {c.finished ? 'Fin' : `${secs} s`}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Tabla de respuestas al finalizar */}
      {publicState.phase === 'finished' && publicState.revealedAnswers && (
        <section className="card-salon p-4 space-y-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Soluciones del rosco
          </h3>
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 text-xs">
            {publicState.revealedAnswers.map((item) => (
              <div
                key={item.letter}
                className="flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)]/40 px-2.5 py-1.5"
              >
                <span className="w-5 font-mono font-bold text-[var(--accent)]">{item.letter}</span>
                <span className="font-semibold">{item.answer}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
