import type { ConquistaHexConfig } from '@salon/shared';
import type { GameConfigFormProps } from '../types';

export function ConquistaHexConfigForm({
  config,
  disabled,
  onChange,
}: GameConfigFormProps<ConquistaHexConfig>) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <div className="space-y-1.5">
        <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Tamaño del mapa
        </label>
        <select
          disabled={disabled}
          value={config.mapSize}
          onChange={(e) =>
            onChange({ ...config, mapSize: e.target.value as 'compact' | 'standard' })
          }
          className="input-salon w-full"
        >
          <option value="compact">20 hexágonos (rápida)</option>
          <option value="standard">28 hexágonos (estándar)</option>
        </select>
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Victoria
        </label>
        <select
          disabled={disabled}
          value={config.winCondition}
          onChange={(e) =>
            onChange({ ...config, winCondition: e.target.value as 'majority' | 'domination' })
          }
          className="input-salon w-full"
        >
          <option value="majority">Dominio 65 %</option>
          <option value="domination">Conquista total</option>
        </select>
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Límite de rondas
        </label>
        <select
          disabled={disabled}
          value={config.turnLimit}
          onChange={(e) =>
            onChange({ ...config, turnLimit: Number(e.target.value) as 0 | 12 | 18 })
          }
          className="input-salon w-full"
        >
          <option value={12}>12 rondas</option>
          <option value={18}>18 rondas</option>
          <option value={0}>Sin límite</option>
        </select>
      </div>
    </div>
  );
}
