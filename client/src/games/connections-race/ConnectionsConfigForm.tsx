import type { ConnectionsRaceConfig } from '@salon/shared';
import type { GameConfigFormProps } from '../types';

export function ConnectionsConfigForm({
  config,
  disabled,
  onChange,
}: GameConfigFormProps<ConnectionsRaceConfig>) {
  return (
    <div className="space-y-3">
      <label className="flex min-h-[46px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/60 px-3.5 py-2">
        <div>
          <div className="text-sm font-semibold">Reto del día</div>
          <div className="text-[11px] text-[var(--text-muted)]">
            Mismo tablero para todos los grupos hoy (hora de Madrid).
          </div>
        </div>
        <input
          type="checkbox"
          disabled={disabled}
          checked={config.dailySeedMode}
          onChange={(e) => onChange({ ...config, dailySeedMode: e.target.checked })}
          className="h-5 w-5 accent-[var(--accent)]"
        />
      </label>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Máximo de errores
          </label>
          <select
            disabled={disabled}
            value={config.maxMistakes}
            onChange={(e) =>
              onChange({ ...config, maxMistakes: Number(e.target.value) as 4 | 6 })
            }
            className="input-salon w-full"
          >
            <option value={4}>4 errores (clásico)</option>
            <option value={6}>6 errores (relajado)</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Tiempo límite
          </label>
          <select
            disabled={disabled}
            value={config.timeLimitSec}
            onChange={(e) =>
              onChange({
                ...config,
                timeLimitSec: Number(e.target.value) as 0 | 180 | 300 | 480,
              })
            }
            className="input-salon w-full"
          >
            <option value={180}>3 minutos</option>
            <option value={300}>5 minutos</option>
            <option value={480}>8 minutos</option>
            <option value={0}>Sin límite</option>
          </select>
        </div>
      </div>
    </div>
  );
}
