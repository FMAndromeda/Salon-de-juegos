import type { OcaConfig } from '@salon/shared';
import type { GameConfigFormProps } from '../types';

export function OcaConfigForm({
  config,
  disabled,
  onChange,
}: GameConfigFormProps<OcaConfig>) {
  return (
    <div className="space-y-1.5">
      <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
        Turnos máximos en el Pozo (casilla 31)
      </label>
      <select
        disabled={disabled}
        value={config.wellMaxTurns}
        onChange={(e) =>
          onChange({ ...config, wellMaxTurns: Number(e.target.value) === 3 ? 3 : 2 })
        }
        className="input-salon w-full"
      >
        <option value={2}>2 turnos (si nadie cae antes)</option>
        <option value={3}>3 turnos (si nadie cae antes)</option>
      </select>
    </div>
  );
}
