import { useState } from 'react';
import type { DominoMove, DominoPlayerSecret, DominoPublicState, DominoTile } from '@salon/shared';
import type { GameViewProps } from '../types';
import { DominoBoard, DominoTileView } from './DominoBoard';

export function DominoGameView({
  room,
  publicState,
  secret,
  currentUserId,
  isSubmitting,
  onMove,
}: GameViewProps<DominoPublicState, DominoPlayerSecret, DominoMove>) {
  const [selectedTileId, setSelectedTileId] = useState<string | null>(null);
  const hand = secret?.hand ?? [];
  const activeUid = publicState.playerOrder[publicState.currentTurnIndex] ?? null;
  const isMyTurn = publicState.phase === 'playing' && activeUid === currentUserId;

  function fitsLeft(t: DominoTile): boolean {
    if (publicState.openLeft === null) return true;
    return t.a === publicState.openLeft || t.b === publicState.openLeft;
  }

  function fitsRight(t: DominoTile): boolean {
    if (publicState.openRight === null) return true;
    return t.a === publicState.openRight || t.b === publicState.openRight;
  }

  const anyPlayable = hand.some((t) => fitsLeft(t) || fitsRight(t));
  const selectedTile = hand.find((t) => t.id === selectedTileId) ?? null;

  async function handleTileClick(tile: DominoTile) {
    if (!isMyTurn || isSubmitting) return;
    const l = fitsLeft(tile);
    const r = fitsRight(tile);
    if (!l && !r) return;

    if (publicState.openLeft === null || (l && !r)) {
      setSelectedTileId(null);
      await onMove({ type: 'play_tile', tileId: tile.id, side: 'left' });
      return;
    }
    if (r && !l) {
      setSelectedTileId(null);
      await onMove({ type: 'play_tile', tileId: tile.id, side: 'right' });
      return;
    }
    setSelectedTileId(selectedTileId === tile.id ? null : tile.id);
  }

  return (
    <div className="space-y-4">
      {/* Turno y jugadores */}
      <div className="card-salon p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Mano #{publicState.handNumber} · Pozo: {publicState.boneyardCount}
            </div>
            <div className="font-display text-xl font-bold">
              {publicState.phase === 'finished'
                ? 'Partida finalizada'
                : isMyTurn
                ? '¡Tu turno!'
                : `Turno de ${room.players[activeUid ?? '']?.displayName ?? 'Rival'}`}
            </div>
          </div>
          {publicState.targetScore > 0 && (
            <span className="rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-bold text-[var(--accent)]">
              Meta: {publicState.targetScore} pts
            </span>
          )}
        </div>

        {publicState.lastEvent && (
          <p className="text-xs text-[var(--text-muted)]">{publicState.lastEvent}</p>
        )}

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {publicState.playerOrder.map((uid) => {
            const count = publicState.handCounts[uid] ?? 0;
            const team = publicState.teams[uid];
            const scoreKey = publicState.mode === 'pairs' && team ? team : uid;
            const score = publicState.scores[scoreKey] ?? 0;
            return (
              <div
                key={uid}
                className={`rounded-xl border px-3 py-2 text-xs ${
                  uid === activeUid && publicState.phase === 'playing'
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border)] bg-[var(--surface-muted)]/50'
                }`}
              >
                <div className="truncate font-semibold">
                  {room.players[uid]?.displayName ?? 'Jugador'}
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  {count} fic. · {score} pts
                  {team ? ` (${team === 'team_a' ? 'A' : 'B'})` : ''}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Cadena en mesa */}
      <DominoBoard
        board={publicState.board}
        openLeft={publicState.openLeft}
        openRight={publicState.openRight}
        canPlayLeft={Boolean(selectedTile && isMyTurn && fitsLeft(selectedTile))}
        canPlayRight={Boolean(selectedTile && isMyTurn && fitsRight(selectedTile))}
        onSelectEnd={(side) => {
          if (!selectedTile || isSubmitting) return;
          const id = selectedTile.id;
          setSelectedTileId(null);
          void onMove({ type: 'play_tile', tileId: id, side });
        }}
      />

      {/* Selector de lado si encaja en ambos extremos */}
      {selectedTile && isMyTurn && (
        <div className="card-salon flex flex-wrap items-center justify-between gap-2 border-[var(--accent)] bg-[var(--accent-soft)] p-3.5 text-sm">
          <span className="font-semibold">
            ¿Dónde colocas [{selectedTile.a}|{selectedTile.b}]?
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => {
                const id = selectedTile.id;
                setSelectedTileId(null);
                void onMove({ type: 'play_tile', tileId: id, side: 'left' });
              }}
              className="btn-primary min-h-[40px] px-4 text-xs"
            >
              Izquierda ({publicState.openLeft})
            </button>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => {
                const id = selectedTile.id;
                setSelectedTileId(null);
                void onMove({ type: 'play_tile', tileId: id, side: 'right' });
              }}
              className="btn-primary min-h-[40px] px-4 text-xs"
            >
              Derecha ({publicState.openRight})
            </button>
          </div>
        </div>
      )}

      {/* Mano privada */}
      <section className="card-salon p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Tu mano privada ({hand.length})
          </h3>
          {isMyTurn && !anyPlayable && (
            publicState.boneyardCount > 0 ? (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => void onMove({ type: 'draw_tile' })}
                className="btn-primary min-h-[40px] px-4 text-xs"
              >
                Robar del pozo ({publicState.boneyardCount})
              </button>
            ) : (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => void onMove({ type: 'pass_turn' })}
                className="btn-secondary min-h-[40px] px-4 text-xs"
              >
                Pasar turno
              </button>
            )
          )}
        </div>

        <div className="flex flex-wrap gap-2 justify-center sm:justify-start">
          {hand.map((tile) => {
            const playable = isMyTurn && (fitsLeft(tile) || fitsRight(tile));
            return (
              <DominoTileView
                key={tile.id}
                left={tile.a}
                right={tile.b}
                vertical
                selected={selectedTileId === tile.id}
                highlight={playable}
                disabled={isMyTurn && !playable}
                onClick={() => void handleTileClick(tile)}
              />
            );
          })}
        </div>
      </section>
    </div>
  );
}
