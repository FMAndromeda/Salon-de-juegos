import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Shuffle, Users } from 'lucide-react';
import {
  TRIVIAL_BUILTIN_CATEGORIES,
  TRIVIAL_CATEGORY_LABELS,
  TRIVIAL_TEAM_IDS,
  TRIVIAL_TEAM_META,
  type ContentPackSummary,
  type TrivialBuiltinCategory,
  type TrivialConfig,
  type TrivialTeamId,
} from '@salon/shared';
import { useAuth } from '../../contexts/AuthContext';
import { apiRequest } from '../../lib/api';
import type { GameConfigFormProps } from '../types';

export function TrivialConfigForm({
  config,
  disabled,
  onChange,
  room,
  currentUserId,
  isHost,
  isSubmitting,
  onTeamChange,
}: GameConfigFormProps<TrivialConfig>) {
  const { session } = useAuth();
  const [packs, setPacks] = useState<ContentPackSummary[]>([]);
  const [loadingPacks, setLoadingPacks] = useState(false);

  useEffect(() => {
    if (!session?.canAccessSalonQueries) return;
    setLoadingPacks(true);
    apiRequest<{ packs: ContentPackSummary[] }>('/packs?gameType=trivial')
      .then((res) => setPacks(res.packs))
      .catch(() => setPacks([]))
      .finally(() => setLoadingPacks(false));
  }, [session?.canAccessSalonQueries]);

  const gameMode = config.gameMode ?? 'board';
  const teamCount = Math.max(2, Math.min(4, config.teamCount ?? 2));
  const activeTeamIds = TRIVIAL_TEAM_IDS.slice(0, teamCount);
  const players = room ? Object.values(room.players).sort((a, b) => a.order - b.order) : [];

  function membersOf(teamId: TrivialTeamId) {
    return players.filter((p) => p.teamId === teamId);
  }

  async function handleAutoBalance() {
    if (!onTeamChange || !isHost) return;
    for (let i = 0; i < players.length; i++) {
      const p = players[i]!;
      const target = activeTeamIds[i % activeTeamIds.length]!;
      if (p.teamId !== target) {
        await onTeamChange(target, p.uid);
      }
    }
  }

  return (
    <div className="space-y-4">
      {/* Selector de modo */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange({ ...config, gameMode: 'board' })}
          className={`min-h-[48px] rounded-xl border text-sm font-semibold transition ${
            gameMode === 'board'
              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
              : 'border-[var(--border)] bg-[var(--surface-muted)]/60 text-[var(--text)]'
          }`}
        >
          Tablero con quesitos
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange({ ...config, gameMode: 'quick_quiz' })}
          className={`min-h-[48px] rounded-xl border text-sm font-semibold transition ${
            gameMode === 'quick_quiz'
              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
              : 'border-[var(--border)] bg-[var(--surface-muted)]/60 text-[var(--text)]'
          }`}
        >
          Quiz rápido
        </button>
      </div>

      {/* Ajustes principales */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {gameMode === 'board' ? (
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Número de equipos
            </label>
            <select
              disabled={disabled}
              value={teamCount}
              onChange={(e) => onChange({ ...config, teamCount: Number(e.target.value) })}
              className="input-salon w-full"
            >
              <option value={2}>2 equipos (hasta 6 jug.)</option>
              <option value={3}>3 equipos (hasta 9 jug.)</option>
              <option value={4}>4 equipos (hasta 12 jug.)</option>
            </select>
          </div>
        ) : (
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Preguntas
            </label>
            <select
              disabled={disabled}
              value={config.questionCount}
              onChange={(e) => onChange({ ...config, questionCount: Number(e.target.value) })}
              className="input-salon w-full"
            >
              {[5, 8, 10, 15, 20].map((n) => (
                <option key={n} value={n}>
                  {n} preguntas
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="space-y-1.5">
          <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Tiempo por pregunta
          </label>
          <select
            disabled={disabled}
            value={config.secondsPerQuestion}
            onChange={(e) => onChange({ ...config, secondsPerQuestion: Number(e.target.value) })}
            className="input-salon w-full"
          >
            {[15, 20, 25, 30, 45].map((s) => (
              <option key={s} value={s}>
                {s} segundos
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Banco de preguntas */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Banco de preguntas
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
            <option value="builtin">Mazo clásico del salón (180 preg.)</option>
            {session?.canAccessSalonQueries && (
              <option value="custom">Banco personalizado ({packs.length})</option>
            )}
          </select>
        </div>

        {config.packSource === 'builtin' && gameMode === 'quick_quiz' ? (
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Categoría
            </label>
            <select
              disabled={disabled}
              value={config.builtinCategory}
              onChange={(e) =>
                onChange({
                  ...config,
                  builtinCategory: e.target.value as TrivialBuiltinCategory,
                })
              }
              className="input-salon w-full"
            >
              {TRIVIAL_BUILTIN_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {TRIVIAL_CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
          </div>
        ) : config.packSource === 'custom' ? (
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Elige un banco
            </label>
            {loadingPacks ? (
              <div className="input-salon flex items-center text-sm text-[var(--text-muted)]">
                Cargando bancos...
              </div>
            ) : packs.length === 0 ? (
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/60 p-3 text-xs text-[var(--text-muted)]">
                Aún no hay bancos de Trivial.{' '}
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
                    {p.title} ({p.itemCount} preg.)
                  </option>
                ))}
              </select>
            )}
          </div>
        ) : null}
      </div>

      {/* Selector de equipos interactivo (solo modo Tablero) */}
      {gameMode === 'board' && room && onTeamChange && (
        <div className="space-y-3 border-t border-[var(--border)] pt-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              <Users className="h-3.5 w-3.5" />
              Equipos (1–3 jugadores por equipo)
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

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {activeTeamIds.map((teamId) => {
              const meta = TRIVIAL_TEAM_META[teamId];
              const list = membersOf(teamId);
              const myPlayer = currentUserId ? room.players[currentUserId] : undefined;
              const isMine = myPlayer?.teamId === teamId;
              const isFull = list.length >= 3 && !isMine;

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
                      <span className="text-[11px] text-[var(--text-muted)]">
                        {list.length}/3
                      </span>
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
                    <p className="text-xs text-[var(--text-muted)]">Sin asignar (se repartirá al empezar)</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {list.map((p) => (
                        <span
                          key={p.uid}
                          className="inline-flex items-center gap-1 rounded-full bg-[var(--surface)] px-2.5 py-1 text-xs font-medium border border-[var(--border)]"
                        >
                          {p.displayName}
                          {isHost && (
                            <select
                              aria-label={`Mover a ${p.displayName}`}
                              value={teamId}
                              disabled={Boolean(isSubmitting)}
                              onChange={(e) => void onTeamChange(e.target.value || null, p.uid)}
                              className="ml-1 bg-transparent text-[10px] text-[var(--text-muted)] outline-none"
                            >
                              {activeTeamIds.map((opt) => (
                                <option key={opt} value={opt}>
                                  {TRIVIAL_TEAM_META[opt].name.replace('Equipo ', '')}
                                </option>
                              ))}
                            </select>
                          )}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">
            En cada turno controla un miembro distinto del equipo (rotando automáticamente). Los demás podéis guiarle por voz.
          </p>
        </div>
      )}
    </div>
  );
}
