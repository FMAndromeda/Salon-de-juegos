import React, { useState } from 'react';
import { Check, MessageSquare, Mic, Send, ShieldAlert, SkipForward, Vote } from 'lucide-react';
import type {
  ImpostorMove,
  ImpostorPlayerSecret,
  ImpostorPublicState,
} from '@salon/shared';
import type { GameViewProps } from '../types';
import { SecretCard } from './SecretCard';

export function ImpostorGameView({
  room,
  publicState,
  secret,
  currentUserId,
  isHost,
  isSubmitting,
  onMove,
}: GameViewProps<ImpostorPublicState, ImpostorPlayerSecret, ImpostorMove>) {
  const [clueText, setClueText] = useState('');
  const [guessText, setGuessText] = useState('');
  const [selectedVote, setSelectedVote] = useState<string | null>(null);

  const getName = (uid: string) => room.players[uid]?.displayName ?? 'Jugador';
  const isAlive = publicState.aliveIds.includes(currentUserId);
  const activeSpeaker = publicState.turnOrder[publicState.currentTurnIndex] ?? null;
  const isMyTurn = activeSpeaker === currentUserId;
  const hasVoted = publicState.votedIds.includes(currentUserId);
  const currentRoundClues = publicState.clues.filter((c) => c.round === publicState.round);

  async function handleSendClue(e: React.FormEvent) {
    e.preventDefault();
    if (!clueText.trim() || isSubmitting) return;
    await onMove({ type: 'submit_clue', text: clueText.trim() });
    setClueText('');
  }

  async function handleVote() {
    if (!selectedVote || isSubmitting) return;
    await onMove({ type: 'cast_vote', targetUid: selectedVote });
    setSelectedVote(null);
  }

  async function handleLastChance(e: React.FormEvent) {
    e.preventDefault();
    if (!guessText.trim() || isSubmitting) return;
    await onMove({ type: 'impostor_guess', guess: guessText.trim() });
    setGuessText('');
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface-muted)] px-3 py-1 text-xs font-semibold">
          Ronda {publicState.round}
          {publicState.categoryLabel ? ` · ${publicState.categoryLabel}` : ''}
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface-muted)] px-3 py-1 text-xs font-semibold text-[var(--text-muted)]">
          {publicState.clueMode === 'voice' ? <Mic className="h-3.5 w-3.5" /> : <MessageSquare className="h-3.5 w-3.5" />}
          {publicState.phase === 'clues' && 'Turno de pistas'}
          {publicState.phase === 'voting' && `Votación (${publicState.votedIds.length}/${publicState.aliveIds.length})`}
          {publicState.phase === 'last_chance' && 'Última oportunidad'}
          {publicState.phase === 'finished' && 'Partida cerrada'}
        </span>
      </div>

      {publicState.phase !== 'finished' && <SecretCard secret={secret} />}

      {!isAlive && publicState.phase !== 'finished' && publicState.phase !== 'last_chance' && (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/60 p-3 text-center text-sm text-[var(--text-muted)]">
          Has quedado eliminado de la ronda. Puedes seguir observando y comentando.
        </div>
      )}

      {publicState.lastVoteResult && publicState.phase !== 'finished' && (
        <div className="card-salon p-4 space-y-2 border-[var(--accent)]/40">
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
            Resultado de la votación · Ronda {publicState.lastVoteResult.round}
          </div>
          {publicState.lastVoteResult.isTie ? (
            <p className="text-sm">Empate en los votos. Nadie sale expulsado; empieza otra ronda.</p>
          ) : publicState.lastVoteResult.skipped ? (
            <p className="text-sm">Decidisteis pasar turno. Nadie sale expulsado.</p>
          ) : (
            <p className="text-sm">
              <strong>{getName(publicState.lastVoteResult.eliminatedUid ?? '')}</strong> fue expulsado:{' '}
              {publicState.lastVoteResult.wasImpostor ? (
                <span className="font-semibold text-[var(--success)]">¡era Impostor!</span>
              ) : (
                <span className="font-semibold text-[var(--danger)]">era inocente.</span>
              )}
            </p>
          )}
        </div>
      )}

      {publicState.phase === 'clues' && (
        <section className="card-salon p-4 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs uppercase tracking-wider text-[var(--text-muted)]">
                Habla ahora
              </div>
              <div className="font-display text-xl font-semibold">
                {activeSpeaker ? getName(activeSpeaker) : '—'}
                {isMyTurn ? ' (tú)' : ''}
              </div>
            </div>
            {isAlive && (
              <button
                type="button"
                disabled={isSubmitting || (publicState.clueMode === 'text' && currentRoundClues.length === 0)}
                onClick={() => onMove({ type: 'start_voting' })}
                className="btn-secondary px-4 text-sm flex items-center gap-1.5"
              >
                <Vote className="h-4 w-4" />
                Ir a votar
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {publicState.turnOrder.map((uid, idx) => {
              const current = idx === publicState.currentTurnIndex;
              const done = idx < publicState.currentTurnIndex;
              return (
                <span
                  key={uid}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${
                    current
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : done
                        ? 'border-[var(--border)] bg-[var(--surface-muted)] text-[var(--text-muted)] line-through'
                        : 'border-[var(--border)] bg-[var(--surface)]'
                  }`}
                >
                  {idx + 1}. {getName(uid)}
                </span>
              );
            })}
          </div>

          {publicState.clueMode === 'voice' && isAlive && (isMyTurn || isHost) && (
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => onMove({ type: 'advance_turn' })}
              className="btn-primary w-full flex items-center justify-center gap-2"
            >
              <SkipForward className="h-4 w-4" />
              {publicState.currentTurnIndex + 1 >= publicState.turnOrder.length
                ? 'Terminar ronda y votar'
                : 'Ya he dado mi pista · Siguiente'}
            </button>
          )}

          {publicState.clueMode === 'text' && (
            <div className="space-y-3">
              {currentRoundClues.length > 0 && (
                <div className="space-y-1.5">
                  {currentRoundClues.map((clue, idx) => (
                    <div
                      key={`${clue.uid}-${idx}`}
                      className="flex items-center justify-between rounded-xl bg-[var(--surface-muted)] px-3.5 py-2 text-sm"
                    >
                      <span className="font-semibold">{getName(clue.uid)}</span>
                      <span className="text-[var(--text)]">“{clue.text}”</span>
                    </div>
                  ))}
                </div>
              )}

              {isMyTurn && isAlive && (
                <form onSubmit={handleSendClue} className="flex gap-2">
                  <input
                    type="text"
                    value={clueText}
                    onChange={(e) => setClueText(e.target.value)}
                    placeholder="Tu pista (1 palabra o frase corta)"
                    maxLength={60}
                    className="input-salon flex-1 min-w-0"
                  />
                  <button
                    type="submit"
                    disabled={isSubmitting || !clueText.trim()}
                    className="btn-primary px-4 flex items-center gap-1.5"
                  >
                    <Send className="h-4 w-4" />
                    Enviar
                  </button>
                </form>
              )}
            </div>
          )}
        </section>
      )}

      {publicState.phase === 'voting' && (
        <section className="card-salon p-4 space-y-4">
          <div className="space-y-1">
            <h3 className="font-display text-xl font-semibold">Votación secreta</h3>
            <p className="text-xs text-[var(--text-muted)]">
              Nadie verá los votos hasta que hayan votado todos los jugadores activos ({publicState.votedIds.length}/{publicState.aliveIds.length}).
            </p>
          </div>

          {!isAlive ? (
            <p className="text-sm text-[var(--text-muted)]">Esperando a que voten los demás...</p>
          ) : hasVoted ? (
            <div className="rounded-xl border border-[var(--success)]/40 bg-[var(--success)]/10 p-4 text-center text-sm font-medium text-[var(--success)]">
              <Check className="mx-auto mb-1 h-5 w-5" />
              Voto registrado. Esperando al resto del grupo...
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {publicState.aliveIds
                  .filter((uid) => uid !== currentUserId)
                  .map((uid) => (
                    <button
                      key={uid}
                      type="button"
                      onClick={() => setSelectedVote(uid)}
                      className={`flex min-h-[52px] items-center justify-between rounded-xl border px-4 py-2 font-semibold transition ${
                        selectedVote === uid
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                          : 'border-[var(--border)] bg-[var(--surface-muted)]/60'
                      }`}
                    >
                      <span>{getName(uid)}</span>
                      {selectedVote === uid && <Check className="h-4 w-4 text-[var(--accent)]" />}
                    </button>
                  ))}

                <button
                  type="button"
                  onClick={() => setSelectedVote('skip')}
                  className={`flex min-h-[52px] items-center justify-between rounded-xl border px-4 py-2 font-semibold transition ${
                    selectedVote === 'skip'
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border)] bg-[var(--surface-muted)]/60 text-[var(--text-muted)]'
                  }`}
                >
                  <span>Pasar voto (nadie sale)</span>
                  {selectedVote === 'skip' && <Check className="h-4 w-4 text-[var(--accent)]" />}
                </button>
              </div>

              <button
                type="button"
                disabled={!selectedVote || isSubmitting}
                onClick={handleVote}
                className="btn-primary w-full"
              >
                {isSubmitting ? 'Enviando voto...' : 'Confirmar voto secreto'}
              </button>
            </div>
          )}
        </section>
      )}

      {publicState.phase === 'last_chance' && (
        <section className="card-salon border-red-500/50 bg-red-500/10 p-5 space-y-4 text-center">
          <ShieldAlert className="mx-auto h-10 w-10 text-red-400" />
          <div className="space-y-1">
            <h3 className="font-display text-2xl font-bold">¡Última oportunidad!</h3>
            <p className="text-sm text-[var(--text-muted)]">
              {publicState.lastChanceImpostorUid === currentUserId
                ? 'Te han descubierto, pero si aciertas la palabra secreta robas la victoria.'
                : `Habéis descubierto a ${getName(publicState.lastChanceImpostorUid ?? '')}. Tiene un intento para adivinar la palabra.`}
            </p>
          </div>

          {publicState.lastChanceImpostorUid === currentUserId && (
            <form onSubmit={handleLastChance} className="space-y-2.5 max-w-sm mx-auto">
              <input
                type="text"
                value={guessText}
                onChange={(e) => setGuessText(e.target.value)}
                placeholder="Escribe la palabra secreta..."
                className="input-salon w-full text-center"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => onMove({ type: 'skip_last_chance' })}
                  className="btn-secondary flex-1"
                >
                  Rendirme
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !guessText.trim()}
                  className="btn-primary flex-1"
                >
                  Arriesgarme
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {publicState.phase === 'finished' && (
        <section className="card-salon p-5 space-y-3 text-center">
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Palabra secreta · {publicState.categoryLabel}
          </div>
          <div className="font-display text-3xl font-bold text-[var(--accent)]">
            {publicState.revealedWord}
          </div>
          <p className="text-sm text-[var(--text-muted)]">
            Impostor(es):{' '}
            <strong className="text-[var(--text)]">
              {publicState.revealedImpostorIds.map(getName).join(', ')}
            </strong>
          </p>
        </section>
      )}
    </div>
  );
}
