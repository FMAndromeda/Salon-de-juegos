import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Shield, Swords } from 'lucide-react';
import {
  areFriendlyHexesConnected,
  type ConquistaHexMove,
  type ConquistaHexPlayerSecret,
  type ConquistaHexPublicState,
} from '@salon/shared';
import type { GameViewProps } from '../types';
import { HexMapSvg } from './HexMapSvg';

export function ConquistaHexGameView({
  room,
  publicState,
  currentUserId,
  isSubmitting,
  onMove,
}: GameViewProps<ConquistaHexPublicState, ConquistaHexPlayerSecret, ConquistaHexMove>) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [deployBatch, setDeployBatch] = useState<1 | 3 | 'all'>(1);
  const [diceCount, setDiceCount] = useState<1 | 2 | 3>(3);
  const [fortifyTargetId, setFortifyTargetId] = useState<string | null>(null);

  const activeUid = publicState.playerOrder[publicState.currentTurnIndex] ?? null;
  const isMyTurn = publicState.phase !== 'finished' && activeUid === currentUserId;
  const totalHexes = Object.keys(publicState.territories).length;

  useEffect(() => {
    setSelectedId(null);
    setFortifyTargetId(null);
  }, [publicState.phase, publicState.currentTurnIndex]);

  const { targetIds, targetTone } = useMemo(() => {
    const ids = new Set<string>();
    if (!isMyTurn) return { targetIds: ids, targetTone: 'none' as const };

    if (publicState.phase === 'reinforce') {
      for (const t of Object.values(publicState.territories)) {
        if (t.ownerId === currentUserId) ids.add(t.id);
      }
      return { targetIds: ids, targetTone: 'reinforce' as const };
    }

    if (publicState.phase === 'attack' && selectedId) {
      const from = publicState.territories[selectedId];
      if (from && from.ownerId === currentUserId && from.troops >= 2) {
        for (const nb of from.neighbors) {
          if (publicState.territories[nb]?.ownerId !== currentUserId) ids.add(nb);
        }
      }
      return { targetIds: ids, targetTone: 'attack' as const };
    }

    if (publicState.phase === 'fortify' && selectedId) {
      const from = publicState.territories[selectedId];
      if (from && from.ownerId === currentUserId && from.troops >= 2) {
        for (const t of Object.values(publicState.territories)) {
          if (
            t.ownerId === currentUserId &&
            areFriendlyHexesConnected(publicState.territories, currentUserId, from.id, t.id)
          ) {
            ids.add(t.id);
          }
        }
      }
      return { targetIds: ids, targetTone: 'fortify' as const };
    }

    return { targetIds: ids, targetTone: 'none' as const };
  }, [isMyTurn, publicState.phase, publicState.territories, currentUserId, selectedId]);

  async function handleHexClick(hexId: string) {
    if (!isMyTurn || isSubmitting) return;
    const hex = publicState.territories[hexId];
    if (!hex) return;

    if (publicState.phase === 'reinforce') {
      if (hex.ownerId !== currentUserId) return;
      const amount =
        deployBatch === 'all'
          ? publicState.reinforcementsLeft
          : Math.min(deployBatch, publicState.reinforcementsLeft);
      await onMove({ type: 'deploy', hexId, amount });
      return;
    }

    if (publicState.phase === 'attack') {
      if (selectedId && targetIds.has(hexId)) {
        const from = publicState.territories[selectedId]!;
        const capped = Math.min(diceCount, 3, from.troops - 1) as 1 | 2 | 3;
        await onMove({ type: 'attack', fromId: selectedId, toId: hexId, diceCount: capped });
        if (publicState.territories[selectedId] && publicState.territories[selectedId]!.troops < 2) {
          setSelectedId(null);
        }
        return;
      }
      if (hex.ownerId === currentUserId && hex.troops >= 2) {
        setSelectedId(selectedId === hexId ? null : hexId);
      } else {
        setSelectedId(null);
      }
      return;
    }

    if (publicState.phase === 'fortify') {
      if (selectedId && targetIds.has(hexId)) {
        setFortifyTargetId(hexId);
        return;
      }
      if (hex.ownerId === currentUserId && hex.troops >= 2) {
        setSelectedId(selectedId === hexId ? null : hexId);
        setFortifyTargetId(null);
      } else {
        setSelectedId(null);
        setFortifyTargetId(null);
      }
    }
  }

  const fortifyFrom = selectedId ? publicState.territories[selectedId] : null;
  const maxFortify = fortifyFrom ? Math.max(0, fortifyFrom.troops - 1) : 0;

  return (
    <div className="space-y-4">
      {/* Cabecera de turno y stepper de fase */}
      <div className="card-salon p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Ronda {publicState.roundNumber}
              {publicState.turnLimit > 0 ? `/${publicState.turnLimit}` : ''} · Meta:{' '}
              {publicState.winCondition === 'majority'
                ? `${publicState.majorityTarget}/${totalHexes} hex.`
                : 'Conquista total'}
            </div>
            <div className="flex items-center gap-2 font-display text-xl font-bold">
              {activeUid && (
                <span
                  className="h-3.5 w-3.5 rounded-full shrink-0 border border-white/60"
                  style={{ backgroundColor: publicState.colors[activeUid] }}
                />
              )}
              <span>
                {publicState.phase === 'finished'
                  ? `Gana ${room.players[publicState.winnerUid ?? '']?.displayName ?? 'Jugador'}`
                  : isMyTurn
                  ? '¡Tu turno!'
                  : `Turno de ${room.players[activeUid ?? '']?.displayName ?? 'Rival'}`}
              </span>
            </div>
          </div>

          {publicState.phase !== 'finished' && (
            <div className="flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/60 p-1 text-[11px] font-bold">
              {(['reinforce', 'attack', 'fortify'] as const).map((ph, idx) => (
                <span
                  key={ph}
                  className={`rounded-lg px-2 py-1 ${
                    publicState.phase === ph
                      ? 'bg-[var(--accent)] text-[#14120c]'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  {idx + 1}. {ph === 'reinforce' ? 'Reforzar' : ph === 'attack' ? 'Atacar' : 'Reagrupar'}
                </span>
              ))}
            </div>
          )}
        </div>

        {publicState.lastEvent && (
          <p className="text-xs text-[var(--text-muted)]">{publicState.lastEvent}</p>
        )}

        {/* Controles contextuales de fase */}
        {isMyTurn && publicState.phase === 'reinforce' && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-3 py-2 text-xs">
            <span className="font-bold">
              Refuerzos disponibles: <span className="font-mono text-sm">{publicState.reinforcementsLeft}</span>
            </span>
            <div className="flex items-center gap-1.5">
              {([1, 3, 'all'] as const).map((b) => (
                <button
                  key={String(b)}
                  type="button"
                  onClick={() => setDeployBatch(b)}
                  className={`rounded-lg border px-2.5 py-1 font-bold ${
                    deployBatch === b
                      ? 'border-[var(--accent)] bg-[var(--surface)] text-[var(--text)]'
                      : 'border-transparent bg-black/10 text-[var(--text-muted)]'
                  }`}
                >
                  {b === 'all' ? 'Todo' : `+${b}`}
                </button>
              ))}
            </div>
          </div>
        )}

        {isMyTurn && publicState.phase === 'attack' && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs">
            <div className="flex items-center gap-1.5">
              <Swords className="h-4 w-4 text-rose-500 shrink-0" />
              <span className="font-semibold">
                {selectedId ? 'Pulsa un hexágono rojo vecino para atacar.' : 'Elige un hexágono propio con ≥2 tropas.'}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[var(--text-muted)]">Dados:</span>
              {([1, 2, 3] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDiceCount(d)}
                  className={`h-7 w-7 rounded-lg font-mono font-bold border ${
                    diceCount === d
                      ? 'border-rose-500 bg-[var(--surface)]'
                      : 'border-transparent bg-black/10 text-[var(--text-muted)]'
                  }`}
                >
                  {d}
                </button>
              ))}
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => void onMove({ type: 'end_attacks' })}
                className="btn-secondary min-h-[34px] px-2.5 text-[11px] flex items-center gap-1"
              >
                <Shield className="h-3 w-3" />
                Reagrupar
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => void onMove({ type: 'end_turn' })}
                className="btn-primary min-h-[34px] px-2.5 text-[11px]"
              >
                Fin turno
              </button>
            </div>
          </div>
        )}

        {isMyTurn && publicState.phase === 'fortify' && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs">
            <span className="font-semibold">
              {fortifyTargetId && fortifyFrom
                ? `¿Cuántas tropas mueves (máx. ${maxFortify})?`
                : selectedId
                ? 'Pulsa un territorio propio conectado (verde).'
                : 'Elige un territorio propio con ≥2 tropas o termina el turno.'}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {fortifyTargetId && selectedId && maxFortify > 0 && (
                <>
                  {[1, Math.ceil(maxFortify / 2), maxFortify]
                    .filter((v, i, arr) => v >= 1 && v <= maxFortify && arr.indexOf(v) === i)
                    .map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        disabled={isSubmitting}
                        onClick={() =>
                          void onMove({
                            type: 'fortify',
                            fromId: selectedId,
                            toId: fortifyTargetId,
                            amount: amt,
                          })
                        }
                        className="btn-primary min-h-[34px] px-2.5 text-[11px] flex items-center gap-1"
                      >
                        <ArrowRight className="h-3 w-3" />
                        {amt}
                      </button>
                    ))}
                </>
              )}
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => void onMove({ type: 'end_turn' })}
                className="btn-secondary min-h-[34px] px-3 text-[11px]"
              >
                Saltar y fin turno
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Último combate */}
      {publicState.lastBattle && (
        <div className="card-salon flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-bold text-rose-500">
              Atac.: [{publicState.lastBattle.attackerDice.join(' · ')}]
            </span>
            <span className="text-[var(--text-muted)]">vs</span>
            <span className="font-bold text-sky-500">
              Def.: [{publicState.lastBattle.defenderDice.join(' · ')}]
            </span>
          </div>
          <span className="font-semibold">
            {publicState.lastBattle.conquered
              ? '¡Territorio conquistado!'
              : `−${publicState.lastBattle.attackerLosses} atac. / −${publicState.lastBattle.defenderLosses} def.`}
          </span>
        </div>
      )}

      {/* Mapa hexagonal interactivo */}
      <HexMapSvg
        viewBox={publicState.viewBox}
        regions={publicState.regions}
        territories={publicState.territories}
        colors={publicState.colors}
        selectedId={selectedId}
        targetIds={targetIds}
        targetTone={targetTone}
        lastBattle={publicState.lastBattle}
        disabled={!isMyTurn || isSubmitting}
        onHexClick={(id) => void handleHexClick(id)}
      />

      {/* Marcador de jugadores */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {publicState.playerOrder.map((uid) => {
          const hexes = Object.values(publicState.territories).filter((t) => t.ownerId === uid);
          const troops = hexes.reduce((s, t) => s + t.troops, 0);
          const eliminated = publicState.eliminatedIds.includes(uid);
          return (
            <div
              key={uid}
              className={`rounded-xl border px-3 py-2 text-xs ${
                uid === activeUid && publicState.phase !== 'finished'
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                  : 'border-[var(--border)] bg-[var(--surface-muted)]/50'
              } ${eliminated ? 'opacity-50 line-through' : ''}`}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className="h-3 w-3 rounded-full shrink-0 border border-white/60"
                  style={{ backgroundColor: publicState.colors[uid] }}
                />
                <span className="truncate font-semibold">
                  {room.players[uid]?.displayName ?? 'Jugador'}
                </span>
              </div>
              <div className="mt-0.5 font-mono text-[11px] text-[var(--text-muted)]">
                {hexes.length} hex. · {troops} tr.
              </div>
            </div>
          );
        })}
      </div>

      {/* Leyenda de regiones */}
      <div className="flex flex-wrap gap-2">
        {publicState.regions.map((r) => (
          <span
            key={r.id}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-muted)]/50 px-2.5 py-1 text-[11px] font-medium"
          >
            <span className="h-2.5 w-2.5 rounded-sm shrink-0" style={{ backgroundColor: r.color }} />
            {r.name} <strong className="font-mono text-[var(--accent)]">+{r.bonus}</strong>
          </span>
        ))}
      </div>
    </div>
  );
}
