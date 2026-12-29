import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Crown,
  FastForward,
  Pause,
  Play,
  Send,
  SkipForward,
  X,
} from 'lucide-react';
import {
  PASAPALABRA_MINIGAME_META,
  type PasapalabraMove,
  type PasapalabraPlayerSecret,
  type PasapalabraPublicState,
  type PasapalabraTeamId,
} from '@salon/shared';
import type { GameViewProps } from '../types';
import { PasapalabraMinigamesView } from './PasapalabraMinigamesView';
import { RoscoRing } from './RoscoRing';

export function PasapalabraGameView({
  room,
  publicState,
  secret,
  currentUserId,
  isHost,
  isSubmitting,
  onMove,
  onTick,
}: GameViewProps<PasapalabraPublicState, PasapalabraPlayerSecret, PasapalabraMove>) {
  const [answerText, setAnswerText] = useState('');
  const [showAllAnswers, setShowAllAnswers] = useState(false);
  const [remainingMs, setRemainingMs] = useState(0);
  const [transitionMs, setTransitionMs] = useState(0);
  const tickedKeyRef = useRef<string | null>(null);

  const isPresenter =
    publicState.controlMode === 'presenter' && publicState.presenterUid === currentUserId;
  const activeTeamId = publicState.activeTeamId;
  const activeTeam = activeTeamId ? publicState.teams[activeTeamId] ?? null : null;
  const isMyCaptainTurn =
    publicState.phase === 'rosco_playing' &&
    publicState.controlMode === 'auto' &&
    activeTeam !== null &&
    activeTeam.captainUid === currentUserId;

  const nameOf = (uid: string | null | undefined) =>
    uid ? (room.players[uid]?.displayName ?? 'Jugador') : 'Jugador';

  // Reloj del Rosco activo
  useEffect(() => {
    if (publicState.phase !== 'rosco_playing' || !activeTeam) {
      setRemainingMs(0);
      return;
    }
    const deadline = activeTeam.rosco.deadlineAtMs;
    if (!deadline) {
      setRemainingMs(activeTeam.rosco.remainingMs);
      return;
    }
    const key = `rosco:${room.roundNumber}:${activeTeam.id}:${deadline}`;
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
  }, [activeTeam, onTick, publicState.phase, room.roundNumber]);

  // Cuenta atrás pausable entre turnos del Rosco
  useEffect(() => {
    if (publicState.phase !== 'rosco_transition') {
      setTransitionMs(0);
      return;
    }
    if (publicState.transitionPaused || !publicState.transitionDeadlineAtMs) {
      setTransitionMs(publicState.transitionRemainingMs);
      return;
    }
    const deadline = publicState.transitionDeadlineAtMs;
    const key = `trans:${room.roundNumber}:${publicState.activeTeamId}:${deadline}`;
    const update = () => {
      const left = Math.max(0, deadline - Date.now());
      setTransitionMs(left);
      if (left <= 0 && onTick && tickedKeyRef.current !== key) {
        tickedKeyRef.current = key;
        void onTick();
      }
    };
    update();
    const id = window.setInterval(update, 150);
    return () => window.clearInterval(id);
  }, [
    onTick,
    publicState.activeTeamId,
    publicState.phase,
    publicState.transitionDeadlineAtMs,
    publicState.transitionPaused,
    publicState.transitionRemainingMs,
    room.roundNumber,
  ]);

  async function handleAutoSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = answerText.trim();
    if (!trimmed || !isMyCaptainTurn || isSubmitting) return;
    await onMove({ type: 'submit_answer', answer: trimmed });
    setAnswerText('');
  }

  const stageBadge =
    publicState.phase === 'minigame_intro' ||
    publicState.phase === 'minigame_playing' ||
    publicState.phase === 'minigame_summary'
      ? `Prueba ${publicState.currentMinigameIndex + 1}/${publicState.minigamePlan.length} · ${
          PASAPALABRA_MINIGAME_META[publicState.minigamePlan[publicState.currentMinigameIndex]!]
            ?.shortLabel ?? ''
        }`
      : publicState.phase === 'finished'
        ? 'Final del programa'
        : 'El Rosco Final';

  return (
    <div className="space-y-4">
      {/* Marcador permanente Azul vs Naranja */}
      <div className="grid grid-cols-2 gap-2.5">
        {publicState.teamOrder.map((tid) => {
          const team = publicState.teams[tid];
          if (!team) return null;
          const isTurn =
            (publicState.phase === 'rosco_playing' || publicState.phase === 'rosco_transition') &&
            publicState.activeTeamId === tid;
          const displaySeconds =
            publicState.phase === 'rosco_playing' && isTurn
              ? Math.ceil(remainingMs / 1000)
              : publicState.phase === 'rosco_intro' ||
                  publicState.phase.startsWith('minigame_')
                ? team.totalStartSeconds
                : Math.ceil(team.rosco.remainingMs / 1000);

          return (
            <div
              key={tid}
              style={{ borderColor: isTurn ? team.color : undefined }}
              className={`card-salon p-3 space-y-1 transition ${
                isTurn ? 'ring-2 ring-offset-1 ring-offset-[var(--bg)]' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="flex items-center gap-1.5 text-xs font-bold truncate">
                  <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: team.color }} />
                  {team.name}
                </span>
                <span className="font-mono text-sm font-extrabold tabular-nums">
                  {displaySeconds} s
                </span>
              </div>
              <div className="flex items-center justify-between gap-1 text-[11px] text-[var(--text-muted)]">
                <span className="inline-flex items-center gap-1 truncate">
                  <Crown className="h-3 w-3 text-amber-500 shrink-0" />
                  {nameOf(team.captainUid)}
                </span>
                {publicState.phase.startsWith('minigame_') ? (
                  <span className="font-mono text-[var(--accent)] font-bold">
                    +{team.bonusSeconds} s
                  </span>
                ) : (
                  <span className="font-mono">
                    <span className="text-emerald-500 font-bold">✓{team.rosco.correctCount}</span>{' '}
                    <span className="text-[var(--danger)] font-bold">✕{team.rosco.wrongCount}</span>
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Etiqueta de fase */}
      <div className="flex items-center justify-between card-salon px-4 py-2 text-xs">
        <span className="font-bold uppercase tracking-wider text-[var(--accent)]">{stageBadge}</span>
        <span className="text-[var(--text-muted)]">
          {publicState.controlMode === 'presenter' ? 'Modo presentador' : 'Modo automático'}
        </span>
      </div>

      {/* Fases de pruebas previas */}
      {(publicState.phase === 'minigame_intro' ||
        publicState.phase === 'minigame_playing' ||
        publicState.phase === 'minigame_summary') && (
        <PasapalabraMinigamesView
          room={room}
          publicState={publicState}
          secret={secret}
          currentUserId={currentUserId}
          isHost={isHost}
          isSubmitting={isSubmitting}
          onMove={onMove}
          onTick={onTick}
        />
      )}

      {/* Presentación de El Rosco Final */}
      {publicState.phase === 'rosco_intro' && (
        <div className="card-salon p-6 text-center space-y-4">
          <h2 className="font-display text-3xl font-bold">¡Llega El Rosco Final!</h2>
          <p className="text-sm text-[var(--text-muted)]">
            Los capitanes jugarán con dos roscos independientes usando el tiempo base más los segundos conseguidos por su equipo.
          </p>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {publicState.teamOrder.map((tid) => {
              const team = publicState.teams[tid];
              if (!team) return null;
              return (
                <div
                  key={tid}
                  style={{ borderColor: team.color }}
                  className="rounded-xl border-2 bg-[var(--surface-muted)]/40 p-4 space-y-1"
                >
                  <p className="text-xs font-bold uppercase tracking-wider" style={{ color: team.color }}>
                    {team.name}
                  </p>
                  <p className="text-lg font-bold inline-flex items-center gap-1.5">
                    <Crown className="h-4 w-4 text-amber-500" />
                    {nameOf(team.captainUid)}
                  </p>
                  <p className="font-mono text-2xl font-extrabold">{team.totalStartSeconds} s</p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {team.baseSeconds} s base + {team.bonusSeconds} s extra · {team.rosco.label}
                  </p>
                </div>
              );
            })}
          </div>
          {isHost || isPresenter || currentUserId === publicState.teams.blue?.captainUid ? (
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => void onMove({ type: 'start_rosco' })}
              className="btn-primary w-full flex items-center justify-center gap-2 text-base"
            >
              <Play className="h-5 w-5" />
              ¡Empezar El Rosco Final!
            </button>
          ) : (
            <p className="text-xs text-[var(--text-muted)]">
              Esperando a que el anfitrión o el capitán azul inicien El Rosco...
            </p>
          )}
        </div>
      )}

      {/* Pausa / cuenta atrás entre turnos de Rosco */}
      {publicState.phase === 'rosco_transition' && activeTeam && (
        <div
          style={{ borderColor: activeTeam.color }}
          className="card-salon border-2 p-6 text-center space-y-4"
        >
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold text-white"
            style={{ backgroundColor: activeTeam.color }}
          >
            Cambio de turno · {activeTeam.name}
          </span>
          <h2 className="font-display text-2xl font-bold">
            Siguiente: {nameOf(activeTeam.captainUid)}
          </h2>
          <p className="font-mono text-5xl font-extrabold tabular-nums">
            {publicState.transitionPaused ? 'PAUSA' : `${Math.ceil(transitionMs / 1000)} s`}
          </p>
          {publicState.lastAction && (
            <p className="text-xs text-[var(--text-muted)]">
              Última jugada: {publicState.lastAction.letter} (
              {publicState.lastAction.outcome === 'wrong'
                ? `Fallo${publicState.lastAction.answerRevealed ? ` — era ${publicState.lastAction.answerRevealed}` : ''}`
                : publicState.lastAction.outcome === 'timeout'
                  ? 'Tiempo agotado'
                  : 'Pasapalabra'}
              )
            </p>
          )}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => void onMove({ type: 'toggle_pause_transition' })}
              className="btn-secondary flex items-center justify-center gap-2 text-sm"
            >
              {publicState.transitionPaused ? (
                <>
                  <Play className="h-4 w-4" />
                  Reanudar
                </>
              ) : (
                <>
                  <Pause className="h-4 w-4" />
                  Pausar
                </>
              )}
            </button>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => void onMove({ type: 'start_next_turn_now' })}
              className="btn-primary flex items-center justify-center gap-2 text-sm"
            >
              <FastForward className="h-4 w-4" />
              Empezar ya
            </button>
          </div>
        </div>
      )}

      {/* Rosco en juego */}
      {publicState.phase === 'rosco_playing' && activeTeam && (
        <>
          <div className="card-salon px-3 py-5 space-y-2">
            <p className="text-center text-xs font-bold uppercase tracking-wider" style={{ color: activeTeam.color }}>
              {activeTeam.name} · {activeTeam.rosco.label}
            </p>
            <RoscoRing
              letters={activeTeam.rosco.letters}
              statuses={activeTeam.rosco.statuses}
              activeIndex={activeTeam.rosco.currentLetterIndex}
              remainingSeconds={Math.ceil(remainingMs / 1000)}
              activeLabel={nameOf(activeTeam.captainUid)}
            />
          </div>

          {publicState.currentClue && (
            <div className="card-salon p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-bold text-[var(--accent)]">
                  {publicState.currentClue.mode === 'starts_with' ? 'Empieza por' : 'Contiene la'}{' '}
                  {publicState.currentClue.letter}
                </span>
                {publicState.lastAction && (
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      publicState.lastAction.outcome === 'correct'
                        ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                        : publicState.lastAction.outcome === 'wrong'
                          ? 'bg-[var(--danger)]/20 text-[var(--danger)]'
                          : 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    {publicState.lastAction.letter}:{' '}
                    {publicState.lastAction.outcome === 'correct'
                      ? '¡Correcta!'
                      : publicState.lastAction.outcome === 'wrong'
                        ? `Fallo${publicState.lastAction.answerRevealed ? ` (${publicState.lastAction.answerRevealed})` : ''}`
                        : publicState.lastAction.outcome === 'timeout'
                          ? 'Tiempo agotado'
                          : 'Pasapalabra'}
                  </span>
                )}
              </div>

              <p className="text-lg font-medium leading-snug">{publicState.currentClue.clue}</p>

              {/* Respuesta privada del presentador */}
              {isPresenter && secret?.presenterRoscoEntry?.answer && (
                <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 space-y-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                    Respuesta correcta (solo presentador)
                  </p>
                  <p className="text-xl font-bold">{secret.presenterRoscoEntry.answer}</p>
                  {secret.presenterRoscoEntry.aliases && secret.presenterRoscoEntry.aliases.length > 0 && (
                    <p className="text-xs text-[var(--text-muted)]">
                      También vale: {secret.presenterRoscoEntry.aliases.join(', ')}
                    </p>
                  )}
                </div>
              )}

              {isPresenter && (
                <div className="grid grid-cols-3 gap-2 pt-1">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => void onMove({ type: 'judge_correct' })}
                    className="flex min-h-[54px] flex-col items-center justify-center rounded-xl bg-emerald-600 text-white text-sm font-bold"
                  >
                    <Check className="h-5 w-5" />
                    Acierto
                  </button>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => void onMove({ type: 'judge_wrong' })}
                    className="flex min-h-[54px] flex-col items-center justify-center rounded-xl bg-red-600 text-white text-sm font-bold"
                  >
                    <X className="h-5 w-5" />
                    Fallo
                  </button>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => void onMove({ type: 'judge_pass' })}
                    className="flex min-h-[54px] flex-col items-center justify-center rounded-xl bg-amber-500 text-zinc-950 text-sm font-bold"
                  >
                    <SkipForward className="h-5 w-5" />
                    Pasapalabra
                  </button>
                </div>
              )}

              {isMyCaptainTurn && (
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
                      onClick={() => void onMove({ type: 'pass_letter' })}
                      className="btn-secondary flex-1 flex items-center justify-center gap-1.5 text-sm"
                    >
                      <SkipForward className="h-4 w-4" />
                      Pasapalabra
                    </button>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => void onMove({ type: 'finish_early' })}
                      className="btn-secondary flex-1 flex items-center justify-center gap-1.5 text-sm"
                    >
                      <FastForward className="h-4 w-4" />
                      Plantarme
                    </button>
                  </div>
                </div>
              )}

              {!isPresenter && !isMyCaptainTurn && (
                <p className="text-center text-sm text-[var(--text-muted)]">
                  Turno del capitán <strong>{nameOf(activeTeam.captainUid)}</strong> ({activeTeam.name}).
                </p>
              )}
            </div>
          )}

          {/* Chuleta del presentador */}
          {isPresenter && secret?.presenterRoscoAllEntries?.[activeTeam.id] && (
            <div className="card-salon overflow-hidden">
              <button
                type="button"
                onClick={() => setShowAllAnswers((prev) => !prev)}
                className="flex min-h-[48px] w-full items-center justify-between px-4 text-sm font-semibold"
              >
                <span>Lista del {activeTeam.rosco.label} (solo presentador)</span>
                {showAllAnswers ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>
              {showAllAnswers && (
                <div className="border-t border-[var(--border)] px-4 py-3 space-y-1.5 max-h-64 overflow-y-auto text-xs">
                  {secret.presenterRoscoAllEntries[activeTeam.id]!.map((entry) => (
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
        </>
      )}

      {/* Soluciones finales de ambos roscos */}
      {publicState.phase === 'finished' && publicState.revealedRoscos && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {publicState.teamOrder.map((tid: PasapalabraTeamId) => {
            const team = publicState.teams[tid];
            const answers = publicState.revealedRoscos?.[tid];
            if (!team || !answers) return null;
            return (
              <section key={tid} className="card-salon p-4 space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: team.color }}>
                  {team.name} · {team.rosco.label}
                </h3>
                <div className="grid grid-cols-1 gap-1 text-xs">
                  {answers.map((item, idx) => {
                    const st = team.rosco.statuses[idx];
                    return (
                      <div
                        key={item.letter}
                        className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)]/40 px-2.5 py-1.5"
                      >
                        <div className="flex items-center gap-2">
                          <span className="w-5 font-mono font-bold text-[var(--accent)]">
                            {item.letter}
                          </span>
                          <span className="font-semibold">{item.answer}</span>
                        </div>
                        <span
                          className={`font-bold ${
                            st === 'correct'
                              ? 'text-emerald-500'
                              : st === 'wrong'
                                ? 'text-[var(--danger)]'
                                : 'text-[var(--text-muted)]'
                          }`}
                        >
                          {st === 'correct' ? '✓' : st === 'wrong' ? '✕' : '—'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
