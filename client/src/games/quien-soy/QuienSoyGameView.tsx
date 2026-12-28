import React, { useState } from 'react';
import { Check, HelpCircle, Mic, Send, SkipForward, Trophy, X } from 'lucide-react';
import type {
  QuienSoyMove,
  QuienSoyPlayerSecret,
  QuienSoyPublicState,
} from '@salon/shared';
import type { GameViewProps } from '../types';
import { PersonalNotepad } from './PersonalNotepad';

export function QuienSoyGameView({
  room,
  publicState,
  secret,
  currentUserId,
  isHost,
  isSubmitting,
  onMove,
}: GameViewProps<QuienSoyPublicState, QuienSoyPlayerSecret, QuienSoyMove>) {
  const [postitLabel, setPostitLabel] = useState('');
  const [postitHint, setPostitHint] = useState('');
  const [spokenGuess, setSpokenGuess] = useState('');
  const [textGuess, setTextGuess] = useState('');

  const getName = (uid: string) => room.players[uid]?.displayName ?? 'Jugador';
  const solvedMap = new Map(publicState.solvedOrder.map((e) => [e.uid, e]));
  const amSolved = solvedMap.has(currentUserId);
  const activeSpeaker = publicState.turnOrder[publicState.currentTurnIndex] ?? null;
  const isMyTurn = activeSpeaker === currentUserId;
  const orderedUids = publicState.turnOrder.length > 0 ? publicState.turnOrder : room.memberIds;

  async function handleAssign(e: React.FormEvent) {
    e.preventDefault();
    if (!postitLabel.trim() || isSubmitting) return;
    await onMove({
      type: 'assign_identity',
      label: postitLabel.trim(),
      categoryHint: postitHint.trim() || undefined,
    });
    setPostitLabel('');
    setPostitHint('');
  }

  async function handleTextGuess(e: React.FormEvent) {
    e.preventDefault();
    if (!textGuess.trim() || isSubmitting) return;
    await onMove({ type: 'submit_text_guess', guess: textGuess.trim() });
    setTextGuess('');
  }

  if (publicState.phase === 'assigning') {
    const targetUid = secret?.assignTargetUid ?? null;
    const submitted = Boolean(secret?.hasSubmittedAssignment);

    return (
      <div className="space-y-4">
        <div className="card-salon p-5 space-y-4 text-center">
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
            Modo Post-it · {publicState.submittedAssignerIds.length}/{publicState.totalPlayers} listos
          </div>
          {submitted ? (
            <div className="space-y-2 py-4">
              <Check className="mx-auto h-10 w-10 text-[var(--success)]" />
              <h3 className="font-display text-2xl font-semibold">¡Tarjeta pegada!</h3>
              <p className="text-sm text-[var(--text-muted)]">
                Esperando a que el resto del grupo termine de escribir su papel secreto.
              </p>
            </div>
          ) : (
            <form onSubmit={handleAssign} className="space-y-3 max-w-sm mx-auto text-left">
              <div className="text-center space-y-1">
                <h3 className="font-display text-2xl font-semibold">
                  Escribe el papel de {targetUid ? getName(targetUid) : '...'}
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Lo verán todos los demás jugadores menos {targetUid ? getName(targetUid) : 'esa persona'}.
                </p>
              </div>
              <input
                type="text"
                value={postitLabel}
                onChange={(e) => setPostitLabel(e.target.value)}
                placeholder="Ej. Darth Vader, Paella, 1992..."
                maxLength={60}
                className="input-salon w-full"
                required
              />
              <input
                type="text"
                value={postitHint}
                onChange={(e) => setPostitHint(e.target.value)}
                placeholder="Pista de categoría opcional (ej. Personaje)"
                maxLength={32}
                className="input-salon w-full"
              />
              <button type="submit" disabled={isSubmitting || !postitLabel.trim()} className="btn-primary w-full">
                {isSubmitting ? 'Guardando...' : 'Pegar tarjeta en secreto'}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {publicState.lastFeedback && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-sm font-medium ${
            publicState.lastFeedback.correct
              ? 'border-[var(--success)]/40 bg-[var(--success)]/10 text-[var(--success)]'
              : 'border-[var(--danger)]/40 bg-[var(--danger)]/10 text-[var(--danger)]'
          }`}
        >
          {publicState.lastFeedback.correct
            ? `¡${getName(publicState.lastFeedback.uid)} ha acertado su tarjeta!`
            : `${getName(publicState.lastFeedback.uid)} probó${
                publicState.lastFeedback.guess ? ` "${publicState.lastFeedback.guess}"` : ''
              } y no era correcto.`}
        </div>
      )}

      {publicState.pendingGuess && publicState.phase === 'playing' && (
        <section className="card-salon border-[var(--accent)]/60 bg-[var(--accent-soft)] p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
                Intento por voz
              </div>
              <p className="text-sm font-semibold">
                {getName(publicState.pendingGuess.targetUid)} cree saber quién es
                {publicState.pendingGuess.spokenGuess ? `: “${publicState.pendingGuess.spokenGuess}”` : '.'}
              </p>
            </div>
            {(publicState.pendingGuess.targetUid === currentUserId || isHost) && (
              <button
                type="button"
                onClick={() => onMove({ type: 'cancel_guess_check' })}
                className="text-xs font-semibold text-[var(--text-muted)] hover:underline"
              >
                Cancelar
              </button>
            )}
          </div>

          {publicState.pendingGuess.targetUid === currentUserId ? (
            <p className="text-xs text-[var(--text-muted)]">
              Esperando confirmación del anfitrión o de tus amigos...
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => onMove({ type: 'confirm_guess', correct: true })}
                className="btn-primary flex items-center justify-center gap-1.5"
              >
                <Check className="h-4 w-4" />
                ¡Acertó!
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => onMove({ type: 'confirm_guess', correct: false })}
                className="btn-secondary flex items-center justify-center gap-1.5"
              >
                <X className="h-4 w-4" />
                Falló
              </button>
            </div>
          )}
        </section>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {orderedUids.map((uid) => {
          const isMe = uid === currentUserId;
          const solved = solvedMap.get(uid);
          const isTurn = publicState.phase === 'playing' && uid === activeSpeaker;
          const visibleCard = isMe
            ? publicState.revealedIdentities[uid] ?? null
            : publicState.revealedIdentities[uid] ?? secret?.othersIdentities[uid] ?? null;

          return (
            <div
              key={uid}
              className={`card-salon p-4 space-y-2 transition ${
                isTurn ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]/40' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="truncate font-semibold">
                    {getName(uid)}
                    {isMe ? ' (tú)' : ''}
                  </span>
                  {isTurn && (
                    <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-bold text-[var(--accent)]">
                      <Mic className="h-3 w-3" /> Pregunta
                    </span>
                  )}
                </div>
                {solved && (
                  <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-[var(--success)]/15 px-2 py-0.5 text-[11px] font-bold text-[var(--success)]">
                    <Trophy className="h-3 w-3" /> {solved.rank}.º
                  </span>
                )}
              </div>

              {visibleCard ? (
                <div className="rounded-xl bg-[var(--surface-muted)] px-3.5 py-3 text-center">
                  {visibleCard.categoryLabel && (
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      {visibleCard.categoryLabel}
                    </div>
                  )}
                  <div className="font-display text-2xl font-bold tracking-tight">
                    {visibleCard.label}
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--accent)]/45 bg-[var(--accent-soft)]/50 px-3.5 py-4 text-center">
                  <HelpCircle className="h-6 w-6 text-[var(--accent)] mb-1" />
                  <span className="font-display text-lg font-semibold">¡Tu papel es secreto!</span>
                  <span className="text-xs text-[var(--text-muted)]">
                    Pregunta al grupo por voz para averiguarlo
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {publicState.phase === 'playing' && (
        <section className="card-salon p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs uppercase tracking-wider text-[var(--text-muted)]">Turno de</div>
              <div className="font-semibold">
                {activeSpeaker ? getName(activeSpeaker) : '—'}
                {isMyTurn ? ' (tú)' : ''}
              </div>
            </div>
            {(isMyTurn || isHost) && !publicState.pendingGuess && (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => onMove({ type: 'pass_turn' })}
                className="btn-secondary px-4 text-sm flex items-center gap-1.5"
              >
                <SkipForward className="h-4 w-4" />
                Pasar turno
              </button>
            )}
          </div>

          {!amSolved && !publicState.pendingGuess && (
            <div className="space-y-3 pt-1">
              {publicState.allowTextGuess && publicState.assignmentMode === 'deck' && (
                <form onSubmit={handleTextGuess} className="flex gap-2">
                  <input
                    type="text"
                    value={textGuess}
                    onChange={(e) => setTextGuess(e.target.value)}
                    placeholder="Escribe tu respuesta si lo sabes..."
                    className="input-salon flex-1 min-w-0"
                  />
                  <button
                    type="submit"
                    disabled={isSubmitting || !textGuess.trim()}
                    className="btn-primary px-4 flex items-center gap-1.5"
                  >
                    <Send className="h-4 w-4" />
                    Probar
                  </button>
                </form>
              )}

              <div className="flex gap-2">
                <input
                  type="text"
                  value={spokenGuess}
                  onChange={(e) => setSpokenGuess(e.target.value)}
                  placeholder="Opcional: anota lo que dices en voz"
                  className="input-salon flex-1 min-w-0 text-sm"
                />
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => {
                    onMove({
                      type: 'request_guess_check',
                      spokenGuess: spokenGuess.trim() || undefined,
                    });
                    setSpokenGuess('');
                  }}
                  className="btn-secondary px-4 text-sm whitespace-nowrap"
                >
                  ¡Creo que lo sé!
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {publicState.phase !== 'finished' && (
        <PersonalNotepad storageKey={`salon_notes_${room.code}_r${room.roundNumber}`} />
      )}
    </div>
  );
}
