import { useEffect, useState } from 'react';
import {
  Check,
  Crosshair,
  Flag,
  Flame,
  Radar,
  RotateCw,
  Shuffle,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  generateRandomFleet,
  getFleetSpec,
  MAX_ENERGY,
  MAX_REPAIRS,
  REPAIR_COST,
  SALVO_COST,
  SONAR_COST,
  validateFleetPlacement,
  type HundirFlotaMove,
  type HundirFlotaPlayerSecret,
  type HundirFlotaPublicState,
  type HundirOrientation,
  type HundirShipPlacement,
  type HundirShipType,
  type HundirSunkShip,
} from '@salon/shared';
import type { GameViewProps } from '../types';
import { FleetBoardSvg } from './FleetBoardSvg';

type ActionTool = 'fire' | 'sonar' | 'salvo' | 'repair';

export function HundirFlotaGameView({
  room,
  publicState,
  secret,
  currentUserId,
  isSubmitting,
  onMove,
}: GameViewProps<HundirFlotaPublicState, HundirFlotaPlayerSecret, HundirFlotaMove>) {
  const spec = getFleetSpec(publicState.boardSize);
  const specByType = new Map(spec.map((s) => [s.type, s]));
  const oppUid =
    publicState.playerOrder[0] === currentUserId
      ? publicState.playerOrder[1]
      : publicState.playerOrder[0];

  const [draftFleet, setDraftFleet] = useState<HundirShipPlacement[]>(() =>
    generateRandomFleet(publicState.boardSize, publicState.noAdjacentShips)
  );
  const [selectedShipType, setSelectedShipType] = useState<HundirShipType>(spec[0]!.type);
  const [orientation, setOrientation] = useState<HundirOrientation>('h');
  const [tool, setTool] = useState<ActionTool>('fire');
  const [mobileBoardTab, setMobileBoardTab] = useState<'enemy' | 'mine'>('enemy');
  const [confirmResign, setConfirmResign] = useState(false);

  useEffect(() => {
    setDraftFleet((prev) =>
      validateFleetPlacement(prev, publicState.boardSize, publicState.noAdjacentShips).ok
        ? prev
        : generateRandomFleet(publicState.boardSize, publicState.noAdjacentShips)
    );
  }, [publicState.boardSize, publicState.noAdjacentShips]);

  const myReady = Boolean(publicState.readyByPlayer[currentUserId]);
  const activeUid = publicState.playerOrder[publicState.currentTurnIndex];
  const isMyTurn = publicState.phase === 'battle' && activeUid === currentUserId;
  const myEnergy = publicState.energyByPlayer[currentUserId] ?? 0;
  const myCd = publicState.cooldownsByPlayer[currentUserId] ?? { sonar: 0, salvo: 0, repair: 0 };
  const myRepairsUsed = publicState.repairsUsedByPlayer[currentUserId] ?? 0;

  // Volver a disparo si cambia el turno o la herramienta no está disponible
  useEffect(() => {
    if (!isMyTurn && tool !== 'fire') setTool('fire');
  }, [isMyTurn, tool]);

  useEffect(() => {
    if (tool === 'repair') setMobileBoardTab('mine');
    else if (isMyTurn) setMobileBoardTab('enemy');
  }, [tool, isMyTurn]);

  const myShipsAsPublic: HundirSunkShip[] = (secret?.myShips ?? []).map((s) => ({
    type: s.type,
    row: s.row,
    col: s.col,
    orientation: s.orientation,
    length: s.length,
  }));

  const draftShipsAsPublic: HundirSunkShip[] = draftFleet.map((p) => ({
    ...p,
    length: specByType.get(p.type)?.length ?? 2,
  }));

  function tryPlaceDraft(type: HundirShipType, row: number, col: number, orient: HundirOrientation) {
    const others = draftFleet.filter((p) => p.type !== type);
    const next = [...others, { type, row, col, orientation: orient }];
    return validateFleetPlacement(next, publicState.boardSize, publicState.noAdjacentShips).ok
      ? next
      : null;
  }

  async function handleEnemyClick(row: number, col: number) {
    if (!isMyTurn || isSubmitting) return;
    if (tool === 'sonar') {
      await onMove({ type: 'use_sonar', row, col });
      setTool('fire');
      return;
    }
    if (tool === 'salvo') {
      await onMove({ type: 'use_salvo', row, col });
      setTool('fire');
      return;
    }
    await onMove({ type: 'fire', row, col });
  }

  async function handleMyBoardClick(row: number, col: number) {
    if (publicState.phase === 'deploy' && !myReady) {
      const next = tryPlaceDraft(selectedShipType, row, col, orientation);
      if (next) setDraftFleet(next);
      return;
    }
    if (publicState.phase === 'battle' && isMyTurn && tool === 'repair' && !isSubmitting) {
      await onMove({ type: 'use_repair', row, col });
      setTool('fire');
    }
  }

  if (publicState.phase === 'deploy') {
    const selectedLen = specByType.get(selectedShipType)?.length ?? 3;
    const draftValid = validateFleetPlacement(
      draftFleet,
      publicState.boardSize,
      publicState.noAdjacentShips
    ).ok;

    return (
      <div className="space-y-4">
        <div className="card-salon p-4 space-y-1.5">
          <h2 className="font-display text-xl font-bold">
            {myReady ? 'Flota desplegada' : 'Despliega tu flota en secreto'}
          </h2>
          <p className="text-sm text-[var(--text-muted)]">
            {myReady
              ? `Esperando a que ${room.players[oppUid]?.displayName ?? 'tu rival'} confirme sus barcos...`
              : 'Elige un barco, gira su orientación y pulsa una casilla para moverlo. También puedes generar una distribución aleatoria.'}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_280px]">
          <FleetBoardSvg
            boardSize={publicState.boardSize}
            ships={myReady ? myShipsAsPublic : draftShipsAsPublic}
            shots={[]}
            mode={myReady ? 'view' : 'deploy'}
            disabled={myReady}
            deployPreview={
              myReady
                ? undefined
                : {
                    length: selectedLen,
                    orientation,
                    isValid: (r, c) => tryPlaceDraft(selectedShipType, r, c, orientation) !== null,
                  }
            }
            onCellClick={handleMyBoardClick}
            title="Tu flota"
          />

          {!myReady && (
            <div className="card-salon p-4 space-y-3 h-fit">
              <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Barcos ({spec.length})
              </div>
              <div className="space-y-1.5">
                {spec.map((s) => {
                  const active = selectedShipType === s.type;
                  return (
                    <button
                      key={s.type}
                      type="button"
                      onClick={() => setSelectedShipType(s.type)}
                      className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                          : 'border-[var(--border)] bg-[var(--surface-muted)]/60'
                      }`}
                    >
                      <span>{s.name}</span>
                      <span className="flex gap-0.5">
                        {Array.from({ length: s.length }, (_, i) => (
                          <span key={i} className="h-2.5 w-2.5 rounded-[2px] bg-slate-500" />
                        ))}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setOrientation((o) => (o === 'h' ? 'v' : 'h'))}
                  className="btn-secondary min-h-[42px] px-2 text-xs flex items-center justify-center gap-1.5"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                  {orientation === 'h' ? 'Horizontal' : 'Vertical'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDraftFleet(
                      generateRandomFleet(publicState.boardSize, publicState.noAdjacentShips)
                    )
                  }
                  className="btn-secondary min-h-[42px] px-2 text-xs flex items-center justify-center gap-1.5"
                >
                  <Shuffle className="h-3.5 w-3.5" />
                  Aleatorio
                </button>
              </div>

              <button
                type="button"
                disabled={!draftValid || isSubmitting}
                onClick={() => void onMove({ type: 'place_fleet', ships: draftFleet })}
                className="btn-primary w-full flex items-center justify-center gap-2"
              >
                <Check className="h-4 w-4" />
                {isSubmitting ? 'Confirmando...' : 'Confirmar flota'}
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  const enemyRevealed =
    publicState.phase === 'finished' ? publicState.revealedFleets?.[oppUid] ?? [] : [];
  const enemySunk = publicState.sunkShipsByOwner[oppUid] ?? [];

  const canSonar =
    publicState.abilitiesEnabled && isMyTurn && myEnergy >= SONAR_COST && myCd.sonar === 0;
  const canSalvo =
    publicState.abilitiesEnabled && isMyTurn && myEnergy >= SALVO_COST && myCd.salvo === 0;
  const canRepair =
    publicState.abilitiesEnabled &&
    isMyTurn &&
    myEnergy >= REPAIR_COST &&
    myCd.repair === 0 &&
    myRepairsUsed < MAX_REPAIRS &&
    (secret?.myShips ?? []).some((s) => !s.repairedOnce && s.hits.length > 0 && s.hits.length < s.length);

  return (
    <div className="space-y-4">
      {/* Cabecera de combate */}
      <div className="card-salon p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Turno #{publicState.turnNumber} · Rival: {publicState.remainingShipsByOwner[oppUid] ?? 0} barcos · Tú: {publicState.remainingShipsByOwner[currentUserId] ?? 0}
            </div>
            <div className="font-display text-xl font-bold">
              {publicState.phase === 'finished'
                ? `Gana ${room.players[publicState.winnerUid ?? '']?.displayName ?? 'Jugador'}`
                : isMyTurn
                ? '¡Tu turno de atacar!'
                : `Turno de ${room.players[activeUid]?.displayName ?? 'Rival'}`}
            </div>
          </div>

          {publicState.abilitiesEnabled && (
            <div className="flex items-center gap-1.5 rounded-full bg-amber-500/15 px-3 py-1.5 text-xs font-extrabold text-amber-600 dark:text-amber-300 border border-amber-500/30">
              <Zap className="h-4 w-4 fill-current" />
              {myEnergy}/{MAX_ENERGY}
            </div>
          )}
        </div>

        {publicState.lastAction && (
          <p className="text-xs text-[var(--text-muted)]">{publicState.lastAction}</p>
        )}

        {/* Barra de habilidades */}
        {publicState.phase === 'battle' && publicState.abilitiesEnabled && (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <button
              type="button"
              disabled={!isMyTurn || isSubmitting}
              onClick={() => setTool('fire')}
              className={`min-h-[42px] rounded-xl border px-2.5 text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                tool === 'fire'
                  ? 'border-rose-500 bg-rose-500/15 text-rose-600 dark:text-rose-300'
                  : 'border-[var(--border)] bg-[var(--surface-muted)]/60'
              }`}
            >
              <Crosshair className="h-3.5 w-3.5" />
              Disparo
            </button>
            <button
              type="button"
              disabled={!canSonar || isSubmitting}
              onClick={() => setTool(tool === 'sonar' ? 'fire' : 'sonar')}
              className={`min-h-[42px] rounded-xl border px-2.5 text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                tool === 'sonar'
                  ? 'border-emerald-500 bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                  : 'border-[var(--border)] bg-[var(--surface-muted)]/60 disabled:opacity-45'
              }`}
            >
              <Radar className="h-3.5 w-3.5" />
              Sonar {SONAR_COST}⚡{myCd.sonar > 0 ? ` (${myCd.sonar})` : ''}
            </button>
            <button
              type="button"
              disabled={!canSalvo || isSubmitting}
              onClick={() => setTool(tool === 'salvo' ? 'fire' : 'salvo')}
              className={`min-h-[42px] rounded-xl border px-2.5 text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                tool === 'salvo'
                  ? 'border-amber-500 bg-amber-500/20 text-amber-700 dark:text-amber-300'
                  : 'border-[var(--border)] bg-[var(--surface-muted)]/60 disabled:opacity-45'
              }`}
            >
              <Flame className="h-3.5 w-3.5" />
              Salva {SALVO_COST}⚡{myCd.salvo > 0 ? ` (${myCd.salvo})` : ''}
            </button>
            <button
              type="button"
              disabled={!canRepair || isSubmitting}
              onClick={() => setTool(tool === 'repair' ? 'fire' : 'repair')}
              className={`min-h-[42px] rounded-xl border px-2.5 text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                tool === 'repair'
                  ? 'border-sky-500 bg-sky-500/20 text-sky-700 dark:text-sky-300'
                  : 'border-[var(--border)] bg-[var(--surface-muted)]/60 disabled:opacity-45'
              }`}
            >
              <Wrench className="h-3.5 w-3.5" />
              Reparar {REPAIR_COST}⚡{myCd.repair > 0 ? ` (${myCd.repair})` : ''}
            </button>
          </div>
        )}
      </div>

      {/* Selector de pestaña en móvil */}
      <div className="grid grid-cols-2 gap-2 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileBoardTab('enemy')}
          className={`min-h-[40px] rounded-xl border text-xs font-bold ${
            mobileBoardTab === 'enemy'
              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
              : 'border-[var(--border)] bg-[var(--surface-muted)]/60 text-[var(--text-muted)]'
          }`}
        >
          Radar enemigo
        </button>
        <button
          type="button"
          onClick={() => setMobileBoardTab('mine')}
          className={`min-h-[40px] rounded-xl border text-xs font-bold ${
            mobileBoardTab === 'mine'
              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
              : 'border-[var(--border)] bg-[var(--surface-muted)]/60 text-[var(--text-muted)]'
          }`}
        >
          Tu flota
        </button>
      </div>

      {/* Tableros */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className={mobileBoardTab === 'enemy' ? 'block' : 'hidden lg:block'}>
          <FleetBoardSvg
            boardSize={publicState.boardSize}
            ships={enemyRevealed}
            sunkShips={enemySunk}
            shots={publicState.shotsByAttacker[currentUserId] ?? []}
            sonarPings={secret?.sonarPings ?? []}
            mode={
              publicState.phase === 'battle' && isMyTurn && tool !== 'repair' ? tool : 'view'
            }
            disabled={isSubmitting}
            onCellClick={handleEnemyClick}
            title={`Radar de ${room.players[oppUid]?.displayName ?? 'Rival'}`}
          />
        </div>

        <div className={mobileBoardTab === 'mine' ? 'block' : 'hidden lg:block'}>
          <FleetBoardSvg
            boardSize={publicState.boardSize}
            ships={myShipsAsPublic}
            shots={publicState.shotsByAttacker[oppUid] ?? []}
            mode={publicState.phase === 'battle' && isMyTurn && tool === 'repair' ? 'repair' : 'view'}
            disabled={isSubmitting}
            onCellClick={handleMyBoardClick}
            title="Tu flota"
          />
        </div>
      </div>

      {/* Acciones y registro */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-[11px] text-[var(--text-muted)]">
          Reparaciones usadas: {myRepairsUsed}/{MAX_REPAIRS}
        </div>
        {publicState.phase === 'battle' && (
          confirmResign ? (
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => {
                  setConfirmResign(false);
                  void onMove({ type: 'resign' });
                }}
                className="min-h-[38px] rounded-xl bg-[var(--danger)] px-3 text-xs font-bold text-white"
              >
                Confirmar rendición
              </button>
              <button
                type="button"
                onClick={() => setConfirmResign(false)}
                className="btn-secondary min-h-[38px] px-2.5 text-xs"
              >
                No
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => setConfirmResign(true)}
              className="btn-secondary min-h-[38px] px-3 text-xs text-[var(--danger)] flex items-center gap-1.5"
            >
              <Flag className="h-3.5 w-3.5" />
              Rendirse
            </button>
          )
        )}
      </div>

      {publicState.log.length > 0 && (
        <section className="card-salon p-3.5 space-y-1.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Diario de batalla
          </div>
          <div className="space-y-1 max-h-36 overflow-y-auto text-xs">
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
