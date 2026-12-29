import { Dices } from 'lucide-react';
import type { OcaMove, OcaPlayerSecret, OcaPublicState } from '@salon/shared';
import { PipDieSvg } from '../../components/ui/PipDieSvg';
import type { GameViewProps } from '../types';
import { OcaBoardSvg } from './OcaBoardSvg';

export function OcaGameView({
  room,
  publicState,
  currentUserId,
  isSubmitting,
  onMove,
}: GameViewProps<OcaPublicState, OcaPlayerSecret, OcaMove>) {
  const activeUid = publicState.playerOrder[publicState.currentTurnIndex] ?? null;
  const isMyTurn = publicState.phase === 'playing' && activeUid === currentUserId;
  const activeName = activeUid ? room.players[activeUid]?.displayName ?? 'Jugador' : '—';
  const playerNames = Object.fromEntries(
    Object.values(room.players).map((p) => [p.uid, p.displayName])
  );

  return (
    <div className="space-y-4">
      <div className="card-salon flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="space-y-0.5 min-w-0">
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            {publicState.phase === 'finished' ? 'Partida terminada' : 'Turno actual'}
          </div>
          <div className="flex items-center gap-2 font-display text-xl font-bold">
            {activeUid && (
              <span
                className="h-3.5 w-3.5 rounded-full shrink-0 border border-white/60"
                style={{ backgroundColor: publicState.colors[activeUid] }}
              />
            )}
            <span className="truncate">
              {publicState.phase === 'finished'
                ? room.players[publicState.winnerUid ?? '']?.displayName ?? 'Ganador'
                : isMyTurn
                ? '¡Tu turno!'
                : activeName}
            </span>
          </div>
          {publicState.lastRhyme && (
            <p className="text-xs text-[var(--text-muted)]">{publicState.lastRhyme}</p>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          {publicState.lastRoll !== null && (
            <PipDieSvg value={publicState.lastRoll} size={48} />
          )}
          {publicState.phase === 'playing' && (
            <button
              type="button"
              disabled={!isMyTurn || isSubmitting}
              onClick={() => void onMove({ type: 'roll_dice' })}
              className="btn-primary min-h-[48px] px-5 flex items-center gap-2"
            >
              <Dices className="h-5 w-5" />
              {isSubmitting ? 'Tirando...' : 'Tirar dado'}
            </button>
          )}
        </div>
      </div>

      <OcaBoardSvg
        positions={publicState.positions}
        colors={publicState.colors}
        activeUid={publicState.phase === 'playing' ? activeUid : null}
        playerNames={playerNames}
      />

      <p className="text-center text-[11px] leading-relaxed text-[var(--text-muted)]">
        Oca: salta y repite · Puente 6↔12 · Posada −1 turno · Dados 26↔53 · Pozo −2 · Laberinto →30 · Cárcel −3 · Calavera →1
      </p>

      {/* Leyenda de jugadores */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {publicState.playerOrder.map((uid) => {
          const name = room.players[uid]?.displayName ?? 'Jugador';
          const pos = publicState.positions[uid] ?? 1;
          const skip = publicState.skipTurns[uid] ?? 0;
          return (
            <div
              key={uid}
              className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                uid === activeUid && publicState.phase === 'playing'
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                  : 'border-[var(--border)] bg-[var(--surface-muted)]/50'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="h-3 w-3 rounded-full shrink-0"
                  style={{ backgroundColor: publicState.colors[uid] }}
                />
                <span className="truncate font-semibold">{name}</span>
              </div>
              <div className="shrink-0 font-mono text-[var(--text-muted)]">
                #{pos}
                {skip > 0 && <span className="ml-1 text-[var(--danger)]">(-{skip})</span>}
              </div>
            </div>
          );
        })}
      </div>

      {publicState.log.length > 0 && (
        <section className="card-salon p-3.5 space-y-1.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Últimas tiradas
          </div>
          <div className="space-y-1 max-h-36 overflow-y-auto text-xs">
            {[...publicState.log].reverse().slice(0, 8).map((entry) => (
              <div key={entry.id} className="flex items-start justify-between gap-2">
                <span>
                  <strong>{room.players[entry.uid]?.displayName ?? 'Jugador'}</strong>{' '}
                  <span className="font-mono text-[var(--accent)]">[{entry.roll}]</span>{' '}
                  <span className="text-[var(--text-muted)]">{entry.rhyme}</span>
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
