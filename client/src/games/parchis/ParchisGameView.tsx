import { useState } from 'react';
import { Dices } from 'lucide-react';
import {
  PARCHIS_COLORS,
  PARCHIS_GOAL_STEPS,
  type ParchisMove,
  type ParchisPlayerSecret,
  type ParchisPublicState,
} from '@salon/shared';
import { PipDieSvg } from '../../components/ui/PipDieSvg';
import type { GameViewProps } from '../types';
import { ParchisBoardSvg } from './ParchisBoardSvg';

export function ParchisGameView({
  room,
  publicState,
  currentUserId,
  isSubmitting,
  onMove,
}: GameViewProps<ParchisPublicState, ParchisPlayerSecret, ParchisMove>) {
  const [highlightedToken, setHighlightedToken] = useState<number | null>(null);
  const activeUid = publicState.playerOrder[publicState.currentTurnIndex] ?? null;
  const isMyTurn = publicState.phase !== 'finished' && activeUid === currentUserId;
  const activeColor = activeUid ? publicState.colors[activeUid] : undefined;
  const activeName = activeUid ? room.players[activeUid]?.displayName ?? 'Jugador' : '—';
  const playerNames = Object.fromEntries(
    Object.values(room.players).map((p) => [p.uid, p.displayName])
  );

  const canRoll = isMyTurn && publicState.phase === 'roll';
  const canChoose = isMyTurn && publicState.phase === 'choose_move';

  return (
    <div className="space-y-4">
      <div className="card-salon flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="space-y-0.5 min-w-0">
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            {publicState.phase === 'finished' ? 'Partida terminada' : 'Turno actual'}
          </div>
          <div className="flex items-center gap-2 font-display text-xl font-bold">
            {activeColor && (
              <span
                className="h-3.5 w-3.5 rounded-full shrink-0 border border-black/30"
                style={{ backgroundColor: PARCHIS_COLORS[activeColor].hex }}
              />
            )}
            <span className="truncate">
              {publicState.phase === 'finished'
                ? room.players[publicState.winnerUid ?? '']?.displayName ?? 'Ganador'
                : isMyTurn
                ? publicState.pendingBonus
                  ? `¡Cuenta ${publicState.pendingBonus}!`
                  : publicState.phase === 'choose_move'
                  ? 'Elige ficha'
                  : '¡Tu turno!'
                : activeName}
            </span>
          </div>
          {publicState.extraTurnPending && publicState.phase !== 'finished' && (
            <p className="text-xs text-[var(--accent)] font-medium">
              Sacó 6 ({publicState.consecutiveSixes}/2): vuelve a tirar tras mover.
            </p>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          {publicState.lastRoll !== null && (
            <PipDieSvg value={publicState.lastRoll} size={48} />
          )}
          {publicState.phase === 'roll' && (
            <button
              type="button"
              disabled={!canRoll || isSubmitting}
              onClick={() => void onMove({ type: 'roll_dice' })}
              className="btn-primary min-h-[48px] px-5 flex items-center gap-2"
            >
              <Dices className="h-5 w-5" />
              {isSubmitting ? 'Tirando...' : 'Tirar dado'}
            </button>
          )}
        </div>
      </div>

      {/* Botones rápidos móviles para fichas legales */}
      {canChoose && publicState.legalMoves.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {publicState.legalMoves.map((m) => (
            <button
              key={m.tokenIndex}
              type="button"
              disabled={isSubmitting}
              onMouseEnter={() => setHighlightedToken(m.tokenIndex)}
              onMouseLeave={() => setHighlightedToken(null)}
              onFocus={() => setHighlightedToken(m.tokenIndex)}
              onBlur={() => setHighlightedToken(null)}
              onClick={() => {
                setHighlightedToken(null);
                void onMove({ type: 'move_token', tokenIndex: m.tokenIndex });
              }}
              className="btn-secondary min-h-[44px] flex-1 min-w-[120px] text-xs font-semibold"
            >
              Ficha #{m.tokenIndex + 1}{' '}
              {m.isExit
                ? '(Salir)'
                : m.willCapture
                ? '(¡Comer! +20)'
                : m.willGoal
                ? '(¡Meta! +10)'
                : `(+${m.stepsDelta})`}
            </button>
          ))}
        </div>
      )}

      <ParchisBoardSvg
        playerOrder={publicState.playerOrder}
        activeUid={activeUid}
        colors={publicState.colors}
        tokens={publicState.tokens}
        legalMoves={publicState.legalMoves}
        canAct={canChoose && !isSubmitting}
        playerNames={playerNames}
        highlightedToken={highlightedToken}
        onTokenClick={(tokenIndex) => {
          setHighlightedToken(null);
          void onMove({ type: 'move_token', tokenIndex });
        }}
      />

      <div className="grid grid-cols-2 gap-2">
        {publicState.playerOrder.map((uid) => {
          const color = publicState.colors[uid]!;
          const meta = PARCHIS_COLORS[color];
          const inGoal = publicState.tokens[uid]?.filter((t) => t === PARCHIS_GOAL_STEPS).length ?? 0;
          return (
            <div
              key={uid}
              className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                uid === activeUid && publicState.phase !== 'finished'
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                  : 'border-[var(--border)] bg-[var(--surface-muted)]/50'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="h-3 w-3 rounded-full shrink-0 border border-black/30"
                  style={{ backgroundColor: meta.hex }}
                />
                <span className="truncate font-semibold">
                  {room.players[uid]?.displayName ?? meta.name}
                </span>
              </div>
              <span className="font-mono shrink-0 text-[var(--text-muted)]">
                {inGoal}/4 meta
              </span>
            </div>
          );
        })}
      </div>

      {publicState.log.length > 0 && (
        <section className="card-salon p-3.5 space-y-1.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Últimos eventos
          </div>
          <div className="space-y-1 max-h-32 overflow-y-auto text-xs">
            {[...publicState.log].reverse().slice(0, 8).map((entry) => (
              <div key={entry.id}>
                <strong>{room.players[entry.uid]?.displayName ?? 'Jugador'}:</strong>{' '}
                <span className="text-[var(--text-muted)]">{entry.text}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
