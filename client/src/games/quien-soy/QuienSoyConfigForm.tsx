import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  QUIEN_SOY_CATEGORIES,
  QUIEN_SOY_CATEGORY_LABELS,
  type ContentPackSummary,
  type QuienSoyCategory,
  type QuienSoyConfig,
} from '@salon/shared';
import { useAuth } from '../../contexts/AuthContext';
import { apiRequest } from '../../lib/api';
import type { GameConfigFormProps } from '../types';

export function QuienSoyConfigForm({
  config,
  disabled,
  onChange,
}: GameConfigFormProps<QuienSoyConfig>) {
  const { session } = useAuth();
  const [packs, setPacks] = useState<ContentPackSummary[]>([]);
  const [loadingPacks, setLoadingPacks] = useState(false);

  useEffect(() => {
    if (!session?.canAccessSalonQueries) return;
    setLoadingPacks(true);
    apiRequest<{ packs: ContentPackSummary[] }>('/packs?gameType=quien-soy')
      .then((res) => setPacks(res.packs))
      .catch(() => setPacks([]))
      .finally(() => setLoadingPacks(false));
  }, [session?.canAccessSalonQueries]);

  const isManual = config.assignmentMode === 'manual_postit';
  const packSource = config.packSource ?? 'builtin';

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Cómo asignar los papeles
          </label>
          <select
            disabled={disabled}
            value={config.assignmentMode}
            onChange={(e) => {
              const mode = e.target.value as 'deck' | 'manual_postit';
              onChange({
                ...config,
                assignmentMode: mode,
                allowTextGuess: mode === 'manual_postit' ? false : config.allowTextGuess,
              });
            }}
            className="input-salon w-full"
          >
            <option value="deck">Mazo automático por categoría</option>
            <option value="manual_postit">Post-it entre amigos (tú escribes el de otro)</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Fin de partida
          </label>
          <select
            disabled={disabled}
            value={config.finishMode}
            onChange={(e) =>
              onChange({
                ...config,
                finishMode: e.target.value as 'full_podium' | 'first_winner',
              })
            }
            className="input-salon w-full"
          >
            <option value="full_podium">Podio completo</option>
            <option value="first_winner">Gana el primero en acertar</option>
          </select>
        </div>
      </div>

      {!isManual && (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Origen de tarjetas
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
                    Aún no hay bancos de Quién soy.{' '}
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
                        {p.title} ({p.itemCount} tarj.)
                      </option>
                    ))}
                  </select>
                )}
              </div>
            ) : (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Categoría del mazo
                </label>
                <select
                  disabled={disabled}
                  value={config.category}
                  onChange={(e) =>
                    onChange({ ...config, category: e.target.value as QuienSoyCategory })
                  }
                  className="input-salon w-full"
                >
                  {QUIEN_SOY_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {QUIEN_SOY_CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <label className="flex min-h-[48px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/50 px-3.5 py-2">
            <span className="text-sm">Permitir escribir intento directo en la app</span>
            <input
              type="checkbox"
              disabled={disabled}
              checked={config.allowTextGuess}
              onChange={(e) => onChange({ ...config, allowTextGuess: e.target.checked })}
              className="h-5 w-5 accent-[var(--accent)]"
            />
          </label>
        </>
      )}
    </div>
  );
}
