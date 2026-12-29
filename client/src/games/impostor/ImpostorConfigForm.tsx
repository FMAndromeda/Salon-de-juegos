import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  IMPOSTOR_CATEGORIES,
  IMPOSTOR_CATEGORY_LABELS,
  type ContentPackSummary,
  type ImpostorCategory,
  type ImpostorConfig,
} from '@salon/shared';
import { useAuth } from '../../contexts/AuthContext';
import { apiRequest } from '../../lib/api';
import type { GameConfigFormProps } from '../types';

export function ImpostorConfigForm({
  config,
  disabled,
  onChange,
}: GameConfigFormProps<ImpostorConfig>) {
  const { session } = useAuth();
  const [packs, setPacks] = useState<ContentPackSummary[]>([]);
  const [loadingPacks, setLoadingPacks] = useState(false);

  useEffect(() => {
    if (!session?.canAccessSalonQueries) return;
    setLoadingPacks(true);
    apiRequest<{ packs: ContentPackSummary[] }>('/packs?gameType=impostor')
      .then((res) => setPacks(res.packs))
      .catch(() => setPacks([]))
      .finally(() => setLoadingPacks(false));
  }, [session?.canAccessSalonQueries]);

  const packSource = config.packSource ?? 'builtin';

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Origen de palabras
          </label>
          <select
            disabled={disabled}
            value={packSource}
            onChange={(e) => {
              const source = e.target.value as 'builtin' | 'custom';
              onChange({
                ...config,
                packSource: source,
                customPackId:
                  source === 'custom' ? (config.customPackId ?? packs[0]?.id ?? null) : null,
              });
            }}
            className="input-salon w-full"
          >
            <option value="builtin">Mazo del salón</option>
            {session?.canAccessSalonQueries && (
              <option value="custom">Banco personalizado ({packs.length})</option>
            )}
          </select>
        </div>

        {packSource === 'custom' ? (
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
                Aún no hay bancos de El Impostor.{' '}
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
                    {p.title} ({p.itemCount} pal.)
                  </option>
                ))}
              </select>
            )}
          </div>
        ) : (
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Categoría
            </label>
            <select
              disabled={disabled}
              value={config.category}
              onChange={(e) =>
                onChange({ ...config, category: e.target.value as ImpostorCategory })
              }
              className="input-salon w-full"
            >
              {IMPOSTOR_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {IMPOSTOR_CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Modo de pistas
        </label>
        <select
          disabled={disabled}
          value={config.clueMode}
          onChange={(e) =>
            onChange({ ...config, clueMode: e.target.value as 'voice' | 'text' })
          }
          className="input-salon w-full"
        >
          <option value="voice">Voz en Discord (ágil)</option>
          <option value="text">Pistas escritas por turno</option>
        </select>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Impostores
          </label>
          <select
            disabled={disabled}
            value={config.impostorCount}
            onChange={(e) =>
              onChange({ ...config, impostorCount: Number(e.target.value) === 2 ? 2 : 1 })
            }
            className="input-salon w-full"
          >
            <option value={1}>1 impostor</option>
            <option value={2}>2 impostores (6+ jugadores)</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Votación
          </label>
          <select
            disabled={disabled}
            value={config.eliminationMode}
            onChange={(e) =>
              onChange({
                ...config,
                eliminationMode: e.target.value as 'multi_round' | 'single_vote',
              })
            }
            className="input-salon w-full"
          >
            <option value="multi_round">Rondas eliminatorias</option>
            <option value="single_vote">Votación única rápida</option>
          </select>
        </div>
      </div>

      <div className="space-y-2">
        <label className="flex min-h-[48px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/50 px-3.5 py-2">
          <span className="text-sm">Mostrar categoría al impostor</span>
          <input
            type="checkbox"
            disabled={disabled}
            checked={config.showCategoryToImpostor}
            onChange={(e) =>
              onChange({ ...config, showCategoryToImpostor: e.target.checked })
            }
            className="h-5 w-5 accent-[var(--accent)]"
          />
        </label>

        <label className="flex min-h-[48px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/50 px-3.5 py-2">
          <span className="text-sm">Última oportunidad del impostor para adivinar</span>
          <input
            type="checkbox"
            disabled={disabled}
            checked={config.allowLastChanceGuess}
            onChange={(e) =>
              onChange({ ...config, allowLastChanceGuess: e.target.checked })
            }
            className="h-5 w-5 accent-[var(--accent)]"
          />
        </label>
      </div>
    </div>
  );
}
