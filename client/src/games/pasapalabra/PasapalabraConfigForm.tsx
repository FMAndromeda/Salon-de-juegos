import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Crown, Mic, Shuffle, Users } from 'lucide-react';
import {
  PASAPALABRA_BUILTIN_ROSCOS,
  PASAPALABRA_MINIGAME_IDS,
  PASAPALABRA_MINIGAME_META,
  PASAPALABRA_ROSCO_LABELS,
  PASAPALABRA_TEAM_IDS,
  PASAPALABRA_TEAM_META,
  type ContentPackSummary,
  type PasapalabraBuiltinRosco,
  type PasapalabraConfig,
  type PasapalabraMinigameId,
  type PasapalabraTeamId,
} from '@salon/shared';
import { useAuth } from '../../contexts/AuthContext';
import { apiRequest } from '../../lib/api';
import type { GameConfigFormProps } from '../types';

export function PasapalabraConfigForm({
  config,
  disabled,
  onChange,
  room,
  currentUserId,
  isHost,
  isSubmitting,
  onTeamChange,
}: GameConfigFormProps<PasapalabraConfig>) {
  const { session } = useAuth();
  const [packs, setPacks] = useState<ContentPackSummary[]>([]);
  const [loadingPacks, setLoadingPacks] = useState(false);

  useEffect(() => {
    if (!session?.canAccessSalonQueries) return;
    setLoadingPacks(true);
    apiRequest<{ packs: ContentPackSummary[] }>('/packs?gameType=pasapalabra')
      .then((res) => setPacks(res.packs))
      .catch(() => setPacks([]))
      .finally(() => setLoadingPacks(false));
  }, [session?.canAccessSalonQueries]);

  const selectedMinigames = config.selectedMinigames ?? [...PASAPALABRA_MINIGAME_IDS];
  const minigameCount = config.minigameCount ?? 4;
  const players = room ? Object.values(room.players).sort((a, b) => a.order - b.order) : [];
  const captains = config.captains ?? { blue: null, orange: null };

  function toggleMinigame(id: PasapalabraMinigameId) {
    if (disabled) return;
    const exists = selectedMinigames.includes(id);
    if (exists) {
      if (selectedMinigames.length <= Math.max(1, minigameCount)) {
        // Reemplazar manteniendo mínimo necesario si quita una activa
        return;
      }
      onChange({ ...config, selectedMinigames: selectedMinigames.filter((m) => m !== id) });
    } else {
      onChange({ ...config, selectedMinigames: [...selectedMinigames, id] });
    }
  }

  function handleCountChange(nextCount: number) {
    let nextSelected = [...selectedMinigames];
    if (nextSelected.length < nextCount) {
      for (const id of PASAPALABRA_MINIGAME_IDS) {
        if (!nextSelected.includes(id)) nextSelected.push(id);
        if (nextSelected.length >= nextCount) break;
      }
    }
    onChange({
      ...config,
      minigameCount: nextCount,
      selectedMinigames: nextSelected,
    });
  }

  async function handleAutoBalance() {
    if (!onTeamChange || !isHost) return;
    let idx = 0;
    for (const p of players) {
      if (config.controlMode === 'presenter' && p.uid === room?.hostId) {
        if (p.teamId !== 'presenter') await onTeamChange('presenter', p.uid);
        continue;
      }
      const target: PasapalabraTeamId = idx % 2 === 0 ? 'blue' : 'orange';
      idx += 1;
      if (p.teamId !== target) await onTeamChange(target, p.uid);
    }
  }

  function setCaptain(teamId: PasapalabraTeamId, uid: string) {
    if (!isHost || disabled) return;
    onChange({
      ...config,
      captains: {
        ...captains,
        [teamId]: uid,
      },
    });
  }

  const presenterMembers = players.filter((p) => p.teamId === 'presenter');

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Modo de juego
          </label>
          <select
            disabled={disabled}
            value={config.controlMode}
            onChange={(e) =>
              onChange({ ...config, controlMode: e.target.value as 'auto' | 'presenter' })
            }
            className="input-salon w-full"
          >
            <option value="auto">Automático (con validación de texto)</option>
            <option value="presenter">Con presentador (voz en Discord)</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Pruebas previas antes del Rosco
          </label>
          <select
            disabled={disabled}
            value={minigameCount}
            onChange={(e) => handleCountChange(Number(e.target.value))}
            className="input-salon w-full"
          >
            <option value={0}>0 pruebas (Solo El Rosco)</option>
            <option value={1}>1 prueba + Rosco</option>
            <option value={2}>2 pruebas + Rosco</option>
            <option value={3}>3 pruebas + Rosco</option>
            <option value={4}>4 pruebas completas + Rosco</option>
          </select>
        </div>
      </div>

      {minigameCount > 0 && (
        <div className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/40 p-3">
          <p className="text-xs font-semibold text-[var(--text-muted)]">
            Pruebas seleccionadas (se juegan las primeras {minigameCount}):
          </p>
          <div className="grid grid-cols-2 gap-2">
            {PASAPALABRA_MINIGAME_IDS.map((id) => {
              const active = selectedMinigames.slice(0, minigameCount).includes(id);
              const meta = PASAPALABRA_MINIGAME_META[id];
              return (
                <button
                  key={id}
                  type="button"
                  disabled={disabled}
                  onClick={() => toggleMinigame(id)}
                  className={`flex min-h-[44px] flex-col items-start rounded-xl border px-3 py-2 text-left transition ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border)] bg-[var(--surface)]/60 opacity-70'
                  }`}
                >
                  <span className="text-xs font-bold">{meta.title}</span>
                  <span className="text-[10px] text-[var(--text-muted)]">{meta.durationLabel}</span>
                </button>
              );
            })}
          </div>
          {minigameCount < 4 && (
            <p className="text-[11px] text-[var(--text-muted)]">
              Pulsa una prueba para activarla o quitarla (el servidor completará hasta {minigameCount} si hace falta).
            </p>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Segundos base del Rosco
          </label>
          <select
            disabled={disabled}
            value={config.baseSeconds ?? 85}
            onChange={(e) => onChange({ ...config, baseSeconds: Number(e.target.value) })}
            className="input-salon w-full"
          >
            {[60, 85, 100, 120, 150].map((s) => (
              <option key={s} value={s}>
                {s} segundos (+ extras de pruebas)
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Pausa entre turnos del Rosco
          </label>
          <select
            disabled={disabled}
            value={config.turnTransitionSeconds ?? 5}
            onChange={(e) =>
              onChange({ ...config, turnTransitionSeconds: Number(e.target.value) })
            }
            className="input-salon w-full"
          >
            {[3, 5, 8, 10].map((s) => (
              <option key={s} value={s}>
                {s} segundos (pausable)
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Origen de los roscos
          </label>
          <select
            disabled={disabled}
            value={config.packSource}
            onChange={(e) => {
              const source = e.target.value as 'builtin' | 'custom';
              onChange({
                ...config,
                packSource: source,
                customPackId: source === 'custom' ? (config.customPackId ?? packs[0]?.id ?? null) : null,
              });
            }}
            className="input-salon w-full"
          >
            <option value="builtin">Roscos del salón (6 distintos)</option>
            {session?.canAccessSalonQueries && (
              <option value="custom">Banco personalizado ({packs.length})</option>
            )}
          </select>
        </div>

        {config.packSource === 'builtin' ? (
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Rosco inicial
            </label>
            <select
              disabled={disabled}
              value={config.builtinRoscoId}
              onChange={(e) =>
                onChange({
                  ...config,
                  builtinRoscoId: e.target.value as PasapalabraBuiltinRosco,
                })
              }
              className="input-salon w-full"
            >
              {PASAPALABRA_BUILTIN_ROSCOS.map((id) => (
                <option key={id} value={id}>
                  {PASAPALABRA_ROSCO_LABELS[id]}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Elige un rosco (Equipo Azul)
            </label>
            {loadingPacks ? (
              <div className="input-salon flex items-center text-sm text-[var(--text-muted)]">
                Cargando bancos...
              </div>
            ) : packs.length === 0 ? (
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/60 p-3 text-xs text-[var(--text-muted)]">
                Aún no hay roscos propios.{' '}
                <Link to="/packs" className="font-semibold text-[var(--accent)] underline">
                  Crea o importa uno aquí
                </Link>
                .
              </div>
            ) : (
              <select
                disabled={disabled}
                value={config.customPackId ?? ''}
                onChange={(e) => onChange({ ...config, customPackId: e.target.value || null })}
                className="input-salon w-full"
              >
                {packs.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title} ({p.itemCount} letras)
                  </option>
                ))}
              </select>
            )}
          </div>
        )}
      </div>

      {/* Selector de equipos Azul / Naranja y Capitanes */}
      {room && onTeamChange && (
        <div className="space-y-3 border-t border-[var(--border)] pt-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              <Users className="h-3.5 w-3.5" />
              Equipos y Capitanes (1–3 por equipo)
            </div>
            {isHost && (
              <button
                type="button"
                disabled={Boolean(isSubmitting)}
                onClick={handleAutoBalance}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 text-xs font-semibold hover:brightness-110"
              >
                <Shuffle className="h-3.5 w-3.5" />
                Repartir
              </button>
            )}
          </div>

          {config.controlMode === 'presenter' && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/40 px-3 py-2.5 text-xs">
              <span className="flex items-center gap-1.5 font-semibold">
                <Mic className="h-3.5 w-3.5 text-[var(--accent)]" />
                Presentador:{' '}
                <span className="text-[var(--text-muted)] font-normal">
                  {presenterMembers[0]?.displayName ?? 'Anfitrión (por defecto)'}
                </span>
              </span>
              <button
                type="button"
                disabled={Boolean(isSubmitting) || room.players[currentUserId ?? '']?.teamId === 'presenter'}
                onClick={() => onTeamChange('presenter')}
                className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-semibold disabled:opacity-45"
              >
                Ser presentador
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {PASAPALABRA_TEAM_IDS.map((teamId) => {
              const meta = PASAPALABRA_TEAM_META[teamId];
              const list = players.filter((p) => p.teamId === teamId);
              const myTeamId = currentUserId ? room.players[currentUserId]?.teamId : null;
              const isMine = myTeamId === teamId;
              const isFull = list.length >= 3 && !isMine;
              const effectiveCaptain =
                captains[teamId] && list.some((p) => p.uid === captains[teamId])
                  ? captains[teamId]
                  : list[0]?.uid ?? null;

              return (
                <div
                  key={teamId}
                  style={{ borderColor: isMine ? meta.color : undefined }}
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/40 p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-3 w-3 rounded-full shrink-0"
                        style={{ backgroundColor: meta.color }}
                      />
                      <span className="text-sm font-bold">{meta.name}</span>
                      <span className="text-[11px] text-[var(--text-muted)]">{list.length}/3</span>
                    </div>
                    <button
                      type="button"
                      disabled={Boolean(isSubmitting) || isMine || isFull}
                      onClick={() => onTeamChange(teamId)}
                      className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-semibold disabled:opacity-45"
                    >
                      {isMine ? 'Tu equipo' : isFull ? 'Lleno' : 'Unirme'}
                    </button>
                  </div>

                  {list.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)]">Se asignará al empezar</p>
                  ) : (
                    <div className="space-y-1.5">
                      {list.map((p) => {
                        const isCap = p.uid === effectiveCaptain;
                        return (
                          <div
                            key={p.uid}
                            className="flex items-center justify-between gap-2 rounded-lg bg-[var(--surface)] px-2.5 py-1.5 text-xs border border-[var(--border)]"
                          >
                            <span className="truncate font-semibold flex items-center gap-1">
                              {isCap && <Crown className="h-3.5 w-3.5 text-amber-500 shrink-0" />}
                              {p.displayName}
                            </span>
                            {isHost && (
                              <button
                                type="button"
                                disabled={disabled || isCap}
                                onClick={() => setCaptain(teamId, p.uid)}
                                className="text-[10px] font-semibold text-[var(--accent)] hover:underline disabled:text-[var(--text-muted)] disabled:no-underline"
                              >
                                {isCap ? 'Capitán' : 'Hacer capitán'}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">
            El capitán jugará El Rosco Final con los segundos base más todos los segundos extra que consiga su equipo en las pruebas.
          </p>
        </div>
      )}
    </div>
  );
}
