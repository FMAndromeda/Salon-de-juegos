import {
  QUIEN_SOY_CATEGORIES,
  QUIEN_SOY_CATEGORY_LABELS,
  type QuienSoyCategory,
  type QuienSoyConfig,
} from '@salon/shared';
import type { GameConfigFormProps } from '../types';

export function QuienSoyConfigForm({
  config,
  disabled,
  onChange,
}: GameConfigFormProps<QuienSoyConfig>) {
  const isManual = config.assignmentMode === 'manual_postit';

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
