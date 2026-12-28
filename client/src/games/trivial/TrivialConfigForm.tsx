import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  TRIVIAL_BUILTIN_CATEGORIES,
  TRIVIAL_CATEGORY_LABELS,
  type ContentPackSummary,
  type TrivialBuiltinCategory,
  type TrivialConfig,
} from '@salon/shared';
import { useAuth } from '../../contexts/AuthContext';
import { apiRequest } from '../../lib/api';
import type { GameConfigFormProps } from '../types';

export function TrivialConfigForm({
  config,
  disabled,
  onChange,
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

  return (
    <div className="space-y-4">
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
            <option value="builtin">Mazo del salón</option>
            {session?.canAccessSalonQueries && (
              <option value="custom">Banco personalizado ({packs.length})</option>
            )}
          </select>
        </div>

        {config.packSource === 'builtin' ? (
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
        ) : (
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
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
            {[10, 15, 20, 30, 45].map((s) => (
              <option key={s} value={s}>
                {s} segundos
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}
