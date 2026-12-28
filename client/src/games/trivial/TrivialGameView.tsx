import { useEffect, useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, Clock, Flame, XCircle } from 'lucide-react';
import type {
  TrivialMove,
  TrivialPlayerSecret,
  TrivialPublicState,
} from '@salon/shared';
import type { GameViewProps } from '../types';

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

export function TrivialGameView({
  room,
  publicState,
  secret,
  currentUserId,
  isHost,
  isSubmitting,
  onMove,
  onTick,
}: GameViewProps<TrivialPublicState, TrivialPlayerSecret, TrivialMove>) {
  const [remainingMs, setRemainingMs] = useState(0);
  const tickedKeyRef = useRef<string | null>(null);

  const deadline = publicState.deadlineAtMs;
  const totalDurationMs = Math.max(
    1000,
    deadline ? deadline - publicState.questionStartedAtMs : 20000
  );

  useEffect(() => {
    if (publicState.phase !== 'question' || !deadline) {
      setRemainingMs(0);
      return;
    }
    const qKey = `${room.roundNumber}:${publicState.currentIndex}:${deadline}`;

    const update = () => {
      const left = Math.max(0, deadline - Date.now());
      setRemainingMs(left);
      if (left <= 0 && onTick && tickedKeyRef.current !== qKey) {
        tickedKeyRef.current = qKey;
        void onTick();
      }
    };

    update();
    const id = window.setInterval(update, 150);
    return () => window.clearInterval(id);
  }, [deadline, onTick, publicState.currentIndex, publicState.phase, room.roundNumber]);

  const hasAnswered = publicState.answeredIds.includes(currentUserId);
  const myChoice =
    secret?.selectedOptionIndex ??
    publicState.reveal?.playerResults[currentUserId]?.optionIndex ??
    null;
  const playersByScore = Object.values(room.players).sort(
    (a, b) => (publicState.scores[b.uid] ?? 0) - (publicState.scores[a.uid] ?? 0)
  );
  const pct = deadline ? Math.max(0, Math.min(100, (remainingMs / totalDurationMs) * 100)) : 0;

  return (
    <div className="space-y-4">
      {/* Cabecera de ronda */}
      <div className="card-salon p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold uppercase tracking-wider text-[var(--accent)]">
            {publicState.packTitle}
          </span>
          <span className="font-semibold text-[var(--text-muted)]">
            Pregunta {Math.min(publicState.currentIndex + 1, publicState.totalQuestions)} de{' '}
            {publicState.totalQuestions}
          </span>
        </div>

        {publicState.phase === 'question' && deadline && (
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs font-medium">
              <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                <Clock className="h-3.5 w-3.5" />
                {Math.ceil(remainingMs / 1000)} s
              </span>
              <span className="text-[var(--text-muted)]">
                {publicState.answeredIds.length}/{room.memberIds.length} han respondido
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]">
              <div
                className={`h-full rounded-full transition-all duration-150 ${
                  pct < 25 ? 'bg-[var(--danger)]' : 'bg-[var(--accent)]'
                }`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Pregunta y opciones */}
      {publicState.question && (
        <div className="card-salon p-5 space-y-4">
          {publicState.question.category && (
            <span className="inline-flex rounded-full bg-[var(--surface-muted)] px-2.5 py-0.5 text-xs font-semibold text-[var(--text-muted)]">
              {publicState.question.category}
            </span>
          )}
          <h2 className="font-display text-2xl font-semibold leading-snug">
            {publicState.question.prompt}
          </h2>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {publicState.question.options.map((opt, idx) => {
              const optionIdx = idx as 0 | 1 | 2 | 3;
              const isReveal = publicState.phase === 'reveal' || publicState.phase === 'finished';
              const isCorrect = isReveal && publicState.reveal?.correctIndex === optionIdx;
              const isMine = myChoice === optionIdx;
              const isMyWrong = isReveal && isMine && !isCorrect;

              let cls =
                'border-[var(--border)] bg-[var(--surface-muted)]/70 hover:border-[var(--accent)]';
              if (isCorrect) {
                cls = 'border-emerald-500 bg-emerald-500/20 text-emerald-950 dark:text-emerald-100';
              } else if (isMyWrong) {
                cls = 'border-[var(--danger)] bg-[var(--danger)]/15 text-[var(--danger)]';
              } else if (!isReveal && isMine) {
                cls = 'border-[var(--accent)] bg-[var(--accent-soft)]';
              }

              return (
                <button
                  key={optionIdx}
                  type="button"
                  disabled={publicState.phase !== 'question' || hasAnswered || isSubmitting}
                  onClick={() => onMove({ type: 'submit_answer', optionIndex: optionIdx })}
                  className={`flex min-h-[60px] items-center gap-3 rounded-xl border-2 px-4 py-3 text-left text-sm font-semibold transition active:scale-[0.99] disabled:cursor-default ${cls}`}
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-black/10 font-mono text-xs font-bold dark:bg-white/10">
                    {OPTION_LETTERS[optionIdx]}
                  </span>
                  <span className="flex-1">{opt}</span>
                  {isCorrect && <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />}
                  {isMyWrong && <XCircle className="h-5 w-5 shrink-0 text-[var(--danger)]" />}
                </button>
              );
            })}
          </div>

          {publicState.phase === 'question' && hasAnswered && (
            <p className="text-center text-sm text-[var(--text-muted)]">
              Respuesta registrada. Esperando al resto del grupo...
            </p>
          )}

          {publicState.phase === 'reveal' && publicState.reveal && (
            <div className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/50 p-4">
              {publicState.reveal.explanation && (
                <p className="text-sm text-[var(--text)]">{publicState.reveal.explanation}</p>
              )}
              <div className="flex flex-wrap gap-2">
                {playersByScore.map((p) => {
                  const res = publicState.reveal?.playerResults[p.uid];
                  if (!res) return null;
                  return (
                    <span
                      key={p.uid}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                        res.correct
                          ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                          : 'bg-[var(--surface)] text-[var(--text-muted)] border border-[var(--border)]'
                      }`}
                    >
                      {p.displayName}: {res.correct ? `+${res.pointsEarned} pts` : '0 pts'}
                    </span>
                  );
                })}
              </div>

              {isHost ? (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => onMove({ type: 'next_question' })}
                  className="btn-primary w-full flex items-center justify-center gap-2"
                >
                  {publicState.currentIndex + 1 >= publicState.totalQuestions
                    ? 'Ver clasificación final'
                    : 'Siguiente pregunta'}
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <p className="text-center text-xs text-[var(--text-muted)]">
                  Esperando a que el anfitrión pase a la siguiente pregunta...
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Marcador */}
      <section className="card-salon p-4 space-y-2.5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Marcador en vivo
        </h3>
        <div className="space-y-1.5">
          {playersByScore.map((p, idx) => {
            const score = publicState.scores[p.uid] ?? 0;
            const streak = publicState.streaks[p.uid] ?? 0;
            const corrects = publicState.correctCounts[p.uid] ?? 0;
            return (
              <div
                key={p.uid}
                className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/40 px-3 py-2 text-sm"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-5 font-mono text-xs font-bold text-[var(--text-muted)]">
                    #{idx + 1}
                  </span>
                  <span className="truncate font-semibold">{p.displayName}</span>
                  {streak >= 2 && (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[11px] font-bold text-amber-600 dark:text-amber-300">
                      <Flame className="h-3 w-3" />
                      {streak}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-xs text-[var(--text-muted)]">{corrects} ac.</span>
                  <span className="font-mono font-bold tabular-nums">{score} pts</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
