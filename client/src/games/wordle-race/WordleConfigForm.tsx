import type { WordleRaceConfig } from '@salon/shared';
import type { GameConfigFormProps } from '../types';

export function WordleConfigForm({
  config,
  disabled,
  onChange,
}: GameConfigFormProps<WordleRaceConfig>) {
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Intentos por jugador
        </label>
        <select
          disabled={disabled}
          value={config.maxAttempts}
          onChange={(e) => onChange({ ...config, maxAttempts: Number(e.target.value) })}
          className="input-salon w-full"
        >
          {[4, 5, 6, 7, 8].map((n) => (
            <option key={n} value={n}>
              {n} intentos
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-2">
        <label className="flex min-h-[48px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/50 px-3.5 py-2">
          <div>
            <p className="text-sm font-medium">Diccionario estricto</p>
            <p className="text-xs text-[var(--text-muted)]">
              Solo acepta palabras reales de 5 letras.
            </p>
          </div>
          <input
            type="checkbox"
            disabled={disabled}
            checked={config.strictDictionary}
            onChange={(e) => onChange({ ...config, strictDictionary: e.target.checked })}
            className="h-5 w-5 accent-[var(--accent)]"
          />
        </label>

        <label className="flex min-h-[48px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/50 px-3.5 py-2">
          <div>
            <p className="text-sm font-medium">Reto diario compartido</p>
            <p className="text-xs text-[var(--text-muted)]">
              Usa la misma palabra de hoy para todo el grupo.
            </p>
          </div>
          <input
            type="checkbox"
            disabled={disabled}
            checked={config.dailySeedMode}
            onChange={(e) => onChange({ ...config, dailySeedMode: e.target.checked })}
            className="h-5 w-5 accent-[var(--accent)]"
          />
        </label>
      </div>
    </div>
  );
}
