import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  PASAPALABRA_BUILTIN_ROSCOS,
  PASAPALABRA_ROSCO_LABELS,
  type ContentPackSummary,
  type PasapalabraBuiltinRosco,
  type PasapalabraConfig,
} from '@salon/shared';
import { useAuth } from '../../contexts/AuthContext';
import { apiRequest } from '../../lib/api';
import type { GameConfigFormProps } from '../types';

export function PasapalabraConfigForm({
  config,
  disabled,
  onChange,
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
            <option value="auto">Automático (escribir respuesta)</option>
            <option value="presenter">Con presentador (voz en Discord)</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Tiempo por concursante
          </label>
          <select
            disabled={disabled}
            value={config.secondsPerPlayer}
            onChange={(e) => onChange({ ...config, secondsPerPlayer: Number(e.target.value) })}
            className="input-salon w-full"
          >
            {[90, 120, 150, 180, 240].map((s) => (
              <option key={s} value={s}>
                {s} segundos
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Origen del rosco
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
            <option value="builtin">Roscos del salón</option>
            {session?.canAccessSalonQueries && (
              <option value="custom">Banco personalizado ({packs.length})</option>
            )}
          </select>
        </div>

        {config.packSource === 'builtin' ? (
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Rosco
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
              Elige un rosco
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

      {config.controlMode === 'presenter' && (
        <p className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/50 px-3.5 py-2.5 text-xs text-[var(--text-muted)]">
          En modo presentador, el anfitrión lee las definiciones en voz alta, ve las respuestas y marca Acierto, Fallo o Pasapalabra. Necesitáis al menos 2 jugadores (1 presentador + 1 concursante).
        </p>
      )}
    </div>
  );
}
