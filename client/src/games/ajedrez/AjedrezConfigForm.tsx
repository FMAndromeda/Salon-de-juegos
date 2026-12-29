import {
  AJEDREZ_TIME_CONTROLS,
  AJEDREZ_TIME_CONTROL_LABELS,
  type AjedrezConfig,
  type AjedrezTimeControl,
} from '@salon/shared';
import type { GameConfigFormProps } from '../types';

export function AjedrezConfigForm({
  config,
  disabled,
  onChange,
  room,
}: GameConfigFormProps<AjedrezConfig>) {
  const isAsync = room?.playMode === 'async';

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div className="space-y-1.5">
        <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Control de tiempo
        </label>
        <select
          disabled={disabled}
          value={config.timeControl}
          onChange={(e) =>
            onChange({ ...config, timeControl: e.target.value as AjedrezTimeControl })
          }
          className="input-salon w-full"
        >
          {AJEDREZ_TIME_CONTROLS.map((tc) => (
            <option key={tc} value={tc}>
              {AJEDREZ_TIME_CONTROL_LABELS[tc]}
            </option>
          ))}
        </select>
        {isAsync && (
          <p className="text-[11px] text-[var(--text-muted)]">
            En partidas asíncronas, los relojes cortos se ajustan a 24 h por jugada.
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Asignación de piezas
        </label>
        <select
          disabled={disabled}
          value={config.whiteAssignment}
          onChange={(e) =>
            onChange({
              ...config,
              whiteAssignment: e.target.value as AjedrezConfig['whiteAssignment'],
            })
          }
          className="input-salon w-full"
        >
          <option value="random">Aleatoria</option>
          <option value="host_white">Anfitrión con blancas</option>
          <option value="host_black">Anfitrión con negras</option>
        </select>
      </div>
    </div>
  );
}
