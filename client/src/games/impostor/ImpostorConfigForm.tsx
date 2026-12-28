import {
  IMPOSTOR_CATEGORIES,
  IMPOSTOR_CATEGORY_LABELS,
  type ImpostorCategory,
  type ImpostorConfig,
} from '@salon/shared';
import type { GameConfigFormProps } from '../types';

export function ImpostorConfigForm({
  config,
  disabled,
  onChange,
}: GameConfigFormProps<ImpostorConfig>) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
