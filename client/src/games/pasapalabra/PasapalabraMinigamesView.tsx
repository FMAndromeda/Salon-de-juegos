import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Clock, Eye, Play, Send, Sparkles, X } from 'lucide-react';
import {
  PASAPALABRA_MINIGAME_META,
  PASAPALABRA_TEAM_META,
  type PasapalabraMove,
  type PasapalabraPlayerSecret,
  type PasapalabraPublicState,
  type RoomPublicDoc,
} from '@salon/shared';

interface PasapalabraMinigamesViewProps {
  room: RoomPublicDoc<Record<string, unknown>, PasapalabraPublicState>;
  publicState: PasapalabraPublicState;
  secret: PasapalabraPlayerSecret | null;
  currentUserId: string;
  isHost: boolean;
  isSubmitting: boolean;
  onMove: (move: PasapalabraMove) => Promise<void>;
  onTick?: () => Promise<void>;
}

export function PasapalabraMinigamesView({
  room,
  publicState,
  secret,
  currentUserId,
  isHost,
  isSubmitting,
  onMove,
  onTick,
}: PasapalabraMinigamesViewProps) {
  const [pistaText, setPistaText] = useState('');
  const [selectedLeft, setSelectedLeft] = useState<number | null>(null);
  const [remainingMs, setRemainingMs] = useState(0);
  const tickedKeyRef = useRef<string | null>(null);

  const mg = publicState.minigame;
  const isPresenter =
    publicState.controlMode === 'presenter' && publicState.presenterUid === currentUserId;

  const deadline =
    mg && mg.kind !== 'la_pista' ? mg.deadlineAtMs : null;

  useEffect(() => {
    setSelectedLeft(null);
  }, [mg?.kind, publicState.currentMinigameIndex, mg && 'activeTeamId' in mg ? mg.activeTeamId : null]);

  useEffect(() => {
    if (!deadline) {
      setRemainingMs(0);
      return;
    }
    const key = `${room.roundNumber}:${publicState.currentMinigameIndex}:${mg?.kind}:${deadline}`;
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
  }, [deadline, mg?.kind, onTick, publicState.currentMinigameIndex, room.roundNumber]);

  const playerName = (uid: string | null) =>
    uid ? (room.players[uid]?.displayName ?? 'Jugador') : 'Jugador';

  // Introducción a la prueba
  if (publicState.phase === 'minigame_intro') {
    const kind = publicState.minigamePlan[publicState.currentMinigameIndex];
    const meta = kind ? PASAPALABRA_MINIGAME_META[kind] : null;
    return (
      <div className="card-salon p-6 text-center space-y-4">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-bold text-[var(--accent)]">
          <Sparkles className="h-3.5 w-3.5" />
          Prueba {publicState.currentMinigameIndex + 1} de {publicState.minigamePlan.length}
        </div>
        <h2 className="font-display text-3xl font-bold">{meta?.title ?? 'Prueba previa'}</h2>
        <p className="mx-auto max-w-md text-sm text-[var(--text-muted)]">{meta?.description}</p>
        <p className="text-xs font-semibold text-[var(--text-muted)]">{meta?.durationLabel}</p>
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => void onMove({ type: 'start_minigame' })}
          className="btn-primary w-full flex items-center justify-center gap-2 text-base"
        >
          <Play className="h-5 w-5" />
          Empezar {meta?.title}
        </button>
      </div>
    );
  }

  // Resumen de segundos ganados en la prueba
  if (publicState.phase === 'minigame_summary' && publicState.lastMinigameSummary) {
    const sum = publicState.lastMinigameSummary;
    const isLast = publicState.currentMinigameIndex + 1 >= publicState.minigamePlan.length;
    return (
      <div className="card-salon p-6 space-y-4 text-center">
        <span className="text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
          Resultados · {sum.title}
        </span>
        <div className="grid grid-cols-2 gap-3">
          {publicState.teamOrder.map((tid) => {
            const earned = tid === 'blue' ? sum.blueSeconds : sum.orangeSeconds;
            const total = publicState.teams[tid]?.totalStartSeconds ?? 0;
            return (
              <div
                key={tid}
                style={{ borderColor: PASAPALABRA_TEAM_META[tid].color }}
                className="rounded-2xl border-2 bg-[var(--surface-muted)]/40 p-4 space-y-1"
              >
                <p className="text-xs font-bold">{PASAPALABRA_TEAM_META[tid].name}</p>
                <p className="font-mono text-3xl font-extrabold">+{earned} s</p>
                <p className="text-[11px] text-[var(--text-muted)]">Total Rosco: {total} s</p>
              </div>
            );
          })}
        </div>
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => void onMove({ type: 'advance_stage' })}
          className="btn-primary w-full flex items-center justify-center gap-2"
        >
          {isLast ? 'Ir a El Rosco Final' : 'Siguiente prueba'}
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    );
  }

  if (!mg) return null;

  const canAct = currentUserId === mg.activeActorUid || isPresenter;
  const teamMeta = PASAPALABRA_TEAM_META[mg.activeTeamId];

  const actorBanner = (
    <div className="flex flex-wrap items-center justify-between gap-2 card-salon px-4 py-3 text-xs">
      <div className="flex items-center gap-2">
        <span className="h-3 w-3 rounded-full" style={{ backgroundColor: teamMeta.color }} />
        <span className="font-bold">{teamMeta.name}</span>
        <span className="text-[var(--text-muted)]">
          · Controla <strong>{playerName(mg.activeActorUid)}</strong>
        </span>
      </div>
      {deadline && (
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono font-bold ${
            remainingMs <= 10_000
              ? 'bg-[var(--danger)]/20 text-[var(--danger)]'
              : 'bg-[var(--surface-muted)] text-[var(--text)]'
          }`}
        >
          <Clock className="h-3.5 w-3.5" />
          {Math.ceil(remainingMs / 1000)} s
        </span>
      )}
    </div>
  );

  // Tarjeta secreta de respuesta para presentador en pruebas
  const presenterHint = isPresenter && secret?.presenterMinigameAnswer && (
    <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-center">
      <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
        {secret.presenterMinigameAnswer.label} (solo presentador)
      </p>
      <p className="text-lg font-bold">{secret.presenterMinigameAnswer.answer}</p>
    </div>
  );

  // 1. UNA DE CUATRO
  if (mg.kind === 'una_de_cuatro') {
    return (
      <div className="space-y-3">
        {actorBanner}
        <div className="card-salon p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-bold uppercase tracking-wider text-[var(--accent)]">
              Una de Cuatro · {mg.theme}
            </span>
            <span className="font-mono font-bold">+{mg.secondsEarnedThisTeam} s</span>
          </div>

          {mg.subPhase === 'ready' ? (
            <div className="py-4 text-center space-y-3">
              <p className="text-sm text-[var(--text-muted)]">
                Las 4 opciones fijas son:{' '}
                <strong>{mg.options.join(' · ')}</strong>
              </p>
              <button
                type="button"
                disabled={!canAct || isSubmitting}
                onClick={() => void onMove({ type: 'mg_start_team_turn' })}
                className="btn-primary w-full flex items-center justify-center gap-2"
              >
                <Play className="h-4 w-4" />
                {canAct ? 'Empezar minuto de equipo' : `Esperando a ${playerName(mg.activeActorUid)}...`}
              </button>
            </div>
          ) : (
            <>
              <p className="font-display text-xl font-semibold text-center leading-snug">
                {mg.currentClue}
              </p>
              {presenterHint}
              <div className="grid grid-cols-2 gap-2.5">
                {mg.options.map((opt, idx) => (
                  <button
                    key={opt}
                    type="button"
                    disabled={!canAct || isSubmitting}
                    onClick={() =>
                      void onMove({ type: 'mg_pick_option', optionIndex: idx as 0 | 1 | 2 | 3 })
                    }
                    className="btn-secondary min-h-[60px] px-3 text-sm font-bold hover:border-[var(--accent)]"
                  >
                    {opt}
                  </button>
                ))}
              </div>
              {mg.lastResult && (
                <p
                  className={`text-center text-xs font-bold ${
                    mg.lastResult.correct ? 'text-emerald-500' : 'text-[var(--danger)]'
                  }`}
                >
                  {mg.lastResult.correct
                    ? `✓ ¡Acierto! (+2 s) · ${mg.lastResult.answer}`
                    : `✕ Era: ${mg.lastResult.answer}`}
                </p>
              )}
            </>
          )}
        </div>
      </div>
    );
  }

  // 2. LA PISTA
  if (mg.kind === 'la_pista') {
    async function handleSubmitPista(e: React.FormEvent) {
      e.preventDefault();
      if (!pistaText.trim() || !canAct || isSubmitting) return;
      await onMove({ type: 'mg_submit_pista', answer: pistaText.trim() });
      setPistaText('');
    }

    return (
      <div className="space-y-3">
        {actorBanner}
        <div className="card-salon p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold uppercase tracking-wider text-[var(--accent)]">
              La Pista · Duelo {mg.duelIndex + 1}/{mg.totalDuels} · {mg.theme} ({mg.year})
            </span>
            <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 font-mono font-bold text-[var(--accent)]">
              Vale {mg.potentialSeconds} s {mg.isRebound ? '· REBOTE' : ''}
            </span>
          </div>

          <div className="space-y-2">
            {mg.revealedClues.map((clue, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/60 px-3.5 py-2.5 text-sm"
              >
                <span className="mr-2 font-mono text-xs font-bold text-[var(--accent)]">
                  Pista {idx + 1}:
                </span>
                {clue}
              </div>
            ))}
          </div>

          {presenterHint}

          {mg.subPhase === 'duel_reveal' ? (
            <div className="rounded-xl border border-[var(--accent)]/50 bg-[var(--accent-soft)] p-4 text-center space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
                {mg.winnerTeamId
                  ? `¡Punto para ${PASAPALABRA_TEAM_META[mg.winnerTeamId].name}! (+${mg.secondsAwarded} s)`
                  : 'Sin aciertos en este duelo'}
              </p>
              <p className="font-display text-2xl font-bold">{mg.revealedAnswer}</p>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => void onMove({ type: 'advance_stage' })}
                className="btn-primary w-full flex items-center justify-center gap-2"
              >
                {mg.duelIndex + 1 < mg.totalDuels ? 'Siguiente duelo' : 'Ver resumen de La Pista'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          ) : isPresenter ? (
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => void onMove({ type: 'mg_judge_pista', correct: true })}
                className="flex min-h-[52px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 text-sm font-bold text-white"
              >
                <Check className="h-5 w-5" /> Acierto (+{mg.potentialSeconds} s)
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => void onMove({ type: 'mg_judge_pista', correct: false })}
                className="flex min-h-[52px] items-center justify-center gap-1.5 rounded-xl bg-red-600 text-sm font-bold text-white"
              >
                <X className="h-5 w-5" /> Fallo / Rebote
              </button>
            </div>
          ) : canAct ? (
            <form onSubmit={handleSubmitPista} className="space-y-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={pistaText}
                  onChange={(e) => setPistaText(e.target.value)}
                  placeholder="Tu respuesta..."
                  maxLength={60}
                  className="input-salon flex-1 min-w-0"
                />
                <button
                  type="submit"
                  disabled={isSubmitting || !pistaText.trim()}
                  className="btn-primary px-4 flex items-center gap-1.5"
                >
                  <Send className="h-4 w-4" />
                  Enviar
                </button>
              </div>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => void onMove({ type: 'mg_pass_pista' })}
                className="btn-secondary w-full text-sm"
              >
                No lo sé / Pasar turno
              </button>
            </form>
          ) : (
            <p className="text-center text-sm text-[var(--text-muted)]">
              Responde <strong>{playerName(mg.activeActorUid)}</strong> ({teamMeta.name}).
            </p>
          )}
        </div>
      </div>
    );
  }

  // 3. ¿DÓNDE ESTÁN?
  if (mg.kind === 'donde_estan') {
    return (
      <div className="space-y-3">
        {actorBanner}
        <div className="card-salon p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-bold uppercase tracking-wider text-[var(--accent)]">
              ¿Dónde Están? {mg.panelTitle ? `· ${mg.panelTitle}` : ''}
            </span>
            <span className="font-mono font-bold">
              Racha: {mg.currentStreak}/9 · Mejor: {mg.bestStreak}
            </span>
          </div>

          {mg.subPhase === 'pick_panel' && mg.panelChoices ? (
            <div className="space-y-3 text-center">
              <p className="text-sm text-[var(--text-muted)]">Elige un panel temático para memorizar:</p>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {mg.panelChoices.map((choice) => (
                  <button
                    key={choice.id}
                    type="button"
                    disabled={!canAct || isSubmitting}
                    onClick={() => void onMove({ type: 'mg_pick_panel', panelId: choice.id })}
                    className="btn-secondary px-4 py-4 text-base font-bold hover:border-[var(--accent)]"
                  >
                    {choice.title}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {mg.subPhase === 'memorize' && (
                <div className="flex items-center justify-between gap-2 rounded-xl bg-[var(--accent-soft)] px-3.5 py-2.5 text-xs font-semibold text-[var(--accent)]">
                  <span className="flex items-center gap-1.5">
                    <Eye className="h-4 w-4" />
                    ¡Memoriza la posición de las 9 palabras!
                  </span>
                  {canAct && (
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => void onMove({ type: 'mg_skip_memorize' })}
                      className="rounded-lg bg-[var(--accent)] px-2.5 py-1 text-[11px] font-bold text-zinc-950"
                    >
                      ¡Listo!
                    </button>
                  )}
                </div>
              )}

              {mg.subPhase === 'solving' && mg.targetWord && (
                <div className="rounded-xl border border-[var(--accent)]/50 bg-[var(--accent-soft)] px-4 py-3 text-center">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent)]">
                    ¿Dónde está...?
                  </p>
                  <p className="font-display text-2xl font-bold">{mg.targetWord}</p>
                </div>
              )}

              <div className="grid grid-cols-3 gap-2">
                {mg.tiles.map((tile) => {
                  const isWrongFlash = mg.lastWrongTile?.index === tile.index;
                  const canTap = mg.subPhase === 'solving' && canAct && !tile.revealed && !isSubmitting;
                  return (
                    <button
                      key={tile.index}
                      type="button"
                      disabled={!canTap}
                      onClick={() => void onMove({ type: 'mg_pick_tile', tileIndex: tile.index })}
                      className={`flex min-h-[72px] flex-col items-center justify-center rounded-xl border-2 px-2 text-center text-xs sm:text-sm font-bold transition ${
                        tile.revealed
                          ? 'border-emerald-500 bg-emerald-500/20 text-emerald-700 dark:text-emerald-200'
                          : isWrongFlash
                            ? 'border-[var(--danger)] bg-[var(--danger)]/15'
                            : tile.word
                              ? 'border-[var(--accent)]/60 bg-[var(--surface-muted)]'
                              : 'border-[var(--border)] bg-[var(--surface-muted)]/70 hover:border-[var(--accent)]'
                      }`}
                    >
                      <span className="text-[10px] font-mono text-[var(--text-muted)]">
                        {tile.index + 1}
                      </span>
                      <span className="truncate max-w-full">
                        {tile.word ?? (isWrongFlash ? mg.lastWrongTile?.word : '?')}
                      </span>
                    </button>
                  );
                })}
              </div>
              {mg.lastWrongTile && mg.subPhase === 'solving' && (
                <p className="text-center text-xs font-semibold text-[var(--danger)]">
                  ¡Ahí estaba «{mg.lastWrongTile.word}»! Se vuelve a ocultar todo el panel.
                </p>
              )}
            </>
          )}
        </div>
      </div>
    );
  }

  // 4. PALABRAS CRUZADAS
  return (
    <div className="space-y-3">
      {actorBanner}
      <div className="card-salon p-5 space-y-4">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-bold uppercase tracking-wider text-[var(--accent)]">
            Palabras Cruzadas · {mg.theme}
          </span>
          <span className="font-mono font-bold">+{mg.secondsEarnedThisTeam} s</span>
        </div>

        {mg.subPhase === 'ready' ? (
          <div className="py-4 text-center space-y-3">
            <p className="text-sm text-[var(--text-muted)]">
              Empareja cada elemento de la izquierda con su pareja de la derecha (+2 s por acierto).
            </p>
            <button
              type="button"
              disabled={!canAct || isSubmitting}
              onClick={() => void onMove({ type: 'mg_start_team_turn' })}
              className="btn-primary w-full flex items-center justify-center gap-2"
            >
              <Play className="h-4 w-4" />
              {canAct ? 'Empezar Palabras Cruzadas' : `Esperando a ${playerName(mg.activeActorUid)}...`}
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                {mg.leftItems.map((item) => (
                  <button
                    key={item.index}
                    type="button"
                    disabled={!canAct || item.matched || isSubmitting}
                    onClick={() => setSelectedLeft(item.index)}
                    className={`w-full min-h-[44px] rounded-xl border px-2.5 text-left text-xs font-bold transition ${
                      item.matched
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 opacity-60'
                        : selectedLeft === item.index
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                          : 'border-[var(--border)] bg-[var(--surface-muted)]/60'
                    }`}
                  >
                    {item.text}
                  </button>
                ))}
              </div>
              <div className="space-y-1.5">
                {mg.rightItems.map((item) => (
                  <button
                    key={item.index}
                    type="button"
                    disabled={!canAct || item.matched || selectedLeft === null || isSubmitting}
                    onClick={() => {
                      if (selectedLeft === null) return;
                      void onMove({
                        type: 'mg_match_pair',
                        leftIndex: selectedLeft,
                        rightIndex: item.index,
                      });
                      setSelectedLeft(null);
                    }}
                    className={`w-full min-h-[44px] rounded-xl border px-2.5 text-left text-xs font-bold transition ${
                      item.matched
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 opacity-60'
                        : 'border-[var(--border)] bg-[var(--surface-muted)]/60 hover:border-[var(--accent)]'
                    }`}
                  >
                    {item.text}
                  </button>
                ))}
              </div>
            </div>
            {mg.lastResult && (
              <p
                className={`text-center text-xs font-bold ${
                  mg.lastResult.correct ? 'text-emerald-500' : 'text-[var(--danger)]'
                }`}
              >
                {mg.lastResult.correct
                  ? `✓ ¡Correcto! ${mg.lastResult.leftText} — ${mg.lastResult.rightText} (+2 s)`
                  : `✕ ${mg.lastResult.leftText} no va con ${mg.lastResult.rightText}`}
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
