import { useEffect, useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, Clock, Dices, Flame, Sparkles, Trophy, XCircle } from 'lucide-react';
import {
  TRIVIAL_BOARD_MAP,
  TRIVIAL_CATEGORIES,
  TRIVIAL_CATEGORY_META,
  type TrivialBoardPublicState,
  type TrivialMove,
  type TrivialPlayerSecret,
  type TrivialPublicState,
  type TrivialQuickQuizPublicState,
} from '@salon/shared';
import type { GameViewProps } from '../types';
import { QuesitoPieSvg, TrivialBoardSvg } from './TrivialBoardSvg';

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

function describeSpace(spaceId: string): string {
  const space = TRIVIAL_BOARD_MAP.get(spaceId);
  if (!space) return spaceId;
  if (space.kind === 'hub') return 'Centro';
  if (space.kind === 'roll_again') return 'Vuelve a tirar';
  if (space.kind === 'wedge' && space.category) {
    return `Quesito · ${TRIVIAL_CATEGORY_META[space.category].shortLabel}`;
  }
  return space.category ? TRIVIAL_CATEGORY_META[space.category].shortLabel : spaceId;
}

function QuickQuizView({
  room,
  publicState,
  secret,
  currentUserId,
  isHost,
  isSubmitting,
  onMove,
  onTick,
}: GameViewProps<TrivialQuickQuizPublicState, TrivialPlayerSecret, TrivialMove>) {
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

function BoardView({
  room,
  publicState,
  currentUserId,
  isHost,
  isSubmitting,
  onMove,
  onTick,
}: GameViewProps<TrivialBoardPublicState, TrivialPlayerSecret, TrivialMove>) {
  const [remainingMs, setRemainingMs] = useState(0);
  const tickedKeyRef = useRef<string | null>(null);

  const deadline = publicState.deadlineAtMs;
  const totalDurationMs = Math.max(
    1000,
    publicState.phase === 'choose_category'
      ? 20_000
      : deadline
        ? Math.max(10_000, deadline - publicState.questionStartedAtMs)
        : 25_000
  );

  useEffect(() => {
    if ((publicState.phase !== 'question' && publicState.phase !== 'choose_category') || !deadline) {
      setRemainingMs(0);
      return;
    }
    const key = `${room.roundNumber}:${publicState.turnNumber}:${publicState.phase}:${deadline}`;
    const update = () => {
      const left = Math.max(0, deadline - Date.now());
      setRemainingMs(left);
      if (left <= 0 && onTick && tickedKeyRef.current !== key) {
        tickedKeyRef.current = key;
        void onTick();
      }
    };
    update();
    const id = window.setInterval(update, 150);
    return () => window.clearInterval(id);
  }, [deadline, onTick, publicState.phase, publicState.turnNumber, room.roundNumber]);

  const activeTeam = publicState.teams[publicState.activeTeamIndex] ?? publicState.teams[0]!;
  const myTeam = publicState.teams.find((t) => t.memberIds.includes(currentUserId)) ?? null;
  const activeActorName = publicState.activePlayerUid
    ? (room.players[publicState.activePlayerUid]?.displayName ?? 'Jugador')
    : 'Jugador';
  const chooserName = publicState.categoryChooserUid
    ? (room.players[publicState.categoryChooserUid]?.displayName ?? 'Jugador')
    : 'Jugador';

  const isMyBoardAction =
    publicState.phase !== 'finished' && currentUserId === publicState.activePlayerUid;
  const isMyCategoryPick =
    publicState.phase === 'choose_category' && currentUserId === publicState.categoryChooserUid;
  const pct = deadline ? Math.max(0, Math.min(100, (remainingMs / totalDurationMs) * 100)) : 0;

  return (
    <div className="space-y-4">
      {/* Marcador de equipos con mini quesitos */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {publicState.teams.map((team, idx) => {
          const isActive = idx === publicState.activeTeamIndex && publicState.phase !== 'finished';
          return (
            <div
              key={team.id}
              style={{ borderColor: isActive ? team.color : undefined }}
              className={`card-salon p-3 space-y-1.5 transition ${
                isActive ? 'ring-2 ring-offset-1 ring-offset-[var(--bg)]' : 'opacity-90'
              }`}
            >
              <div className="flex items-center gap-2">
                <QuesitoPieSvg wedges={team.wedges} rimColor={team.color} size={32} />
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold">{team.name}</p>
                  <p className="text-[11px] font-semibold text-[var(--text-muted)]">
                    {team.wedges.length}/6 quesitos
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-1">
                {team.memberIds.map((uid) => {
                  const name = room.players[uid]?.displayName ?? 'Jugador';
                  const holdsControl = isActive && uid === team.activePlayerUid;
                  return (
                    <span
                      key={uid}
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        holdsControl
                          ? 'bg-[var(--accent)] text-zinc-950'
                          : 'bg-[var(--surface-muted)] text-[var(--text-muted)]'
                      }`}
                    >
                      {name}
                    </span>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Banner de turno y aviso */}
      <div className="card-salon px-4 py-3 text-center space-y-1">
        {publicState.lastBanner && (
          <p className="text-xs font-semibold text-[var(--accent)]">{publicState.lastBanner}</p>
        )}
        <p className="text-sm font-medium">
          {publicState.phase === 'finished' ? (
            'Partida terminada.'
          ) : publicState.phase === 'choose_category' ? (
            isMyCategoryPick ? (
              <span className="font-bold">¡Te toca elegir categoría!</span>
            ) : (
              <>
                Elige categoría: <strong style={{ color: publicState.teams.find((t) => t.id === publicState.categoryChooserTeamId)?.color }}>{chooserName}</strong>
              </>
            )
          ) : isMyBoardAction ? (
            <span className="font-bold">¡Tienes el mando de {activeTeam.name}!</span>
          ) : myTeam?.id === activeTeam.id ? (
            <>
              Turno de tu equipo — controla <strong>{activeActorName}</strong> (guíale por voz).
            </>
          ) : (
            <>
              Turno de <strong style={{ color: activeTeam.color }}>{activeTeam.name}</strong> · juega{' '}
              <strong>{activeActorName}</strong>.
            </>
          )}
        </p>
      </div>

      {/* Rueda clásica interactiva */}
      <div className="card-salon p-3 sm:p-4">
        <TrivialBoardSvg
          teams={publicState.teams}
          validDestinations={publicState.validDestinations}
          canChoose={publicState.phase === 'choose_destination' && isMyBoardAction && !isSubmitting}
          onSelectSpace={(spaceId) => void onMove({ type: 'choose_destination', spaceId })}
        />
      </div>

      {/* Panel táctil de acción según fase */}
      {publicState.phase === 'roll' && (
        <div className="card-salon p-5 text-center space-y-3">
          {isMyBoardAction ? (
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => void onMove({ type: 'roll_dice' })}
              className="btn-primary w-full flex items-center justify-center gap-2 text-base"
            >
              <Dices className="h-5 w-5" />
              Tirar el dado
            </button>
          ) : (
            <p className="text-sm text-[var(--text-muted)]">
              Esperando a que <strong>{activeActorName}</strong> tire el dado...
            </p>
          )}
        </div>
      )}

      {publicState.phase === 'choose_destination' && (
        <div className="card-salon p-4 space-y-3">
          <div className="flex items-center justify-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent)] font-mono text-2xl font-extrabold text-zinc-950 shadow">
              {publicState.diceRoll}
            </span>
            <div className="text-left">
              <p className="text-sm font-bold">¡Has sacado un {publicState.diceRoll}!</p>
              <p className="text-xs text-[var(--text-muted)]">
                {isMyBoardAction
                  ? 'Toca una casilla iluminada en el tablero o elige aquí:'
                  : `${activeActorName} está eligiendo casilla...`}
              </p>
            </div>
          </div>

          {isMyBoardAction && (
            <div className="flex flex-wrap justify-center gap-2">
              {publicState.validDestinations.map((spaceId) => {
                const space = TRIVIAL_BOARD_MAP.get(spaceId);
                const bg = space?.category
                  ? TRIVIAL_CATEGORY_META[space.category].color
                  : space?.kind === 'hub'
                    ? '#f59e0b'
                    : '#334155';
                return (
                  <button
                    key={spaceId}
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => void onMove({ type: 'choose_destination', spaceId })}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 text-xs font-semibold hover:border-[var(--accent)]"
                  >
                    <span className="h-3 w-3 rounded-full" style={{ backgroundColor: bg }} />
                    {describeSpace(spaceId)}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {publicState.phase === 'choose_category' && (
        <div className="card-salon p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-bold uppercase tracking-wider text-[var(--accent)]">
              {publicState.isFinalQuestion ? '¡Pregunta final!' : 'Comodín del centro'}
            </span>
            {deadline && (
              <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                <Clock className="h-3.5 w-3.5" />
                {Math.ceil(remainingMs / 1000)} s
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {TRIVIAL_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                disabled={!isMyCategoryPick || isSubmitting}
                onClick={() => void onMove({ type: 'choose_category', category: cat })}
                style={{ borderColor: TRIVIAL_CATEGORY_META[cat].color }}
                className="flex min-h-[50px] items-center gap-2 rounded-xl border-2 bg-[var(--surface-muted)]/60 px-3 py-2 text-left text-xs font-bold transition hover:brightness-110 disabled:opacity-50"
              >
                <span
                  className="h-3.5 w-3.5 shrink-0 rounded-full"
                  style={{ backgroundColor: TRIVIAL_CATEGORY_META[cat].color }}
                />
                {TRIVIAL_CATEGORY_META[cat].label}
              </button>
            ))}
          </div>
        </div>
      )}

      {(publicState.phase === 'question' || publicState.phase === 'reveal') && publicState.question && (
        <div className="card-salon p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              style={{ backgroundColor: TRIVIAL_CATEGORY_META[publicState.question.category].color }}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold text-white"
            >
              {publicState.isFinalQuestion && <Trophy className="h-3.5 w-3.5" />}
              {publicState.isWedgeAttempt && <Sparkles className="h-3.5 w-3.5" />}
              {publicState.question.categoryLabel}
              {publicState.isFinalQuestion
                ? ' · FINAL'
                : publicState.isWedgeAttempt
                  ? ' · QUESITO'
                  : ''}
            </span>
            {publicState.phase === 'question' && deadline && (
              <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-[var(--text-muted)]">
                <Clock className="h-3.5 w-3.5" />
                {Math.ceil(remainingMs / 1000)} s
              </span>
            )}
          </div>

          {publicState.phase === 'question' && deadline && (
            <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]">
              <div
                className={`h-full rounded-full transition-all duration-150 ${
                  pct < 25 ? 'bg-[var(--danger)]' : 'bg-[var(--accent)]'
                }`}
                style={{ width: `${pct}%` }}
              />
            </div>
          )}

          <h2 className="font-display text-2xl font-semibold leading-snug">
            {publicState.question.prompt}
          </h2>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {publicState.question.options.map((opt, idx) => {
              const optionIdx = idx as 0 | 1 | 2 | 3;
              const isReveal = publicState.phase === 'reveal';
              const isCorrect = isReveal && publicState.reveal?.correctIndex === optionIdx;
              const isSelected = isReveal && publicState.reveal?.selectedOptionIndex === optionIdx;
              const isWrong = isReveal && isSelected && !isCorrect;

              let cls =
                'border-[var(--border)] bg-[var(--surface-muted)]/70 hover:border-[var(--accent)]';
              if (isCorrect) {
                cls = 'border-emerald-500 bg-emerald-500/20 text-emerald-950 dark:text-emerald-100';
              } else if (isWrong) {
                cls = 'border-[var(--danger)] bg-[var(--danger)]/15 text-[var(--danger)]';
              }

              return (
                <button
                  key={optionIdx}
                  type="button"
                  disabled={publicState.phase !== 'question' || !isMyBoardAction || isSubmitting}
                  onClick={() => void onMove({ type: 'submit_answer', optionIndex: optionIdx })}
                  className={`flex min-h-[58px] items-center gap-3 rounded-xl border-2 px-4 py-3 text-left text-sm font-semibold transition disabled:cursor-default ${cls}`}
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-black/10 font-mono text-xs font-bold dark:bg-white/10">
                    {OPTION_LETTERS[optionIdx]}
                  </span>
                  <span className="flex-1">{opt}</span>
                  {isCorrect && <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />}
                  {isWrong && <XCircle className="h-5 w-5 shrink-0 text-[var(--danger)]" />}
                </button>
              );
            })}
          </div>

          {publicState.phase === 'reveal' && publicState.reveal && (
            <div className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/50 p-4">
              {publicState.reveal.wedgeAwarded && (
                <div className="flex items-center gap-2 text-sm font-bold text-emerald-600 dark:text-emerald-400">
                  <Sparkles className="h-4 w-4" />
                  ¡Quesito ganado: {TRIVIAL_CATEGORY_META[publicState.reveal.wedgeAwarded].label}!
                </div>
              )}
              {publicState.reveal.explanation && (
                <p className="text-sm text-[var(--text)]">{publicState.reveal.explanation}</p>
              )}
              {isMyBoardAction || isHost ? (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => void onMove({ type: 'continue_turn' })}
                  className="btn-primary w-full flex items-center justify-center gap-2"
                >
                  {publicState.reveal.nextActionLabel}
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <p className="text-center text-xs text-[var(--text-muted)]">
                  Esperando para continuar...
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function TrivialGameView(
  props: GameViewProps<TrivialPublicState, TrivialPlayerSecret, TrivialMove>
) {
  if (props.publicState.gameMode === 'quick_quiz') {
    return (
      <QuickQuizView
        {...props}
        room={props.room as typeof props.room & { gameState: TrivialQuickQuizPublicState | null }}
        publicState={props.publicState}
      />
    );
  }
  return (
    <BoardView
      {...props}
      room={props.room as typeof props.room & { gameState: TrivialBoardPublicState | null }}
      publicState={props.publicState}
    />
  );
}
