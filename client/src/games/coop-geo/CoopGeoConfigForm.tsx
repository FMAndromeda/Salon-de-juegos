import { COOP_GEO_REGION_LABELS, type CoopGeoConfig, type CoopGeoRegion } from '@salon/shared';
import type { GameConfigFormProps } from '../types';

export function CoopGeoConfigForm({
  config,
  disabled,
  onChange,
}: GameConfigFormProps<CoopGeoConfig>) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div className="space-y-1.5">
        <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Región
        </label>
        <select
          disabled={disabled}
          value={config.region}
          onChange={(e) => onChange({ ...config, region: e.target.value as CoopGeoRegion })}
          className="input-salon w-full"
        >
          {(Object.keys(COOP_GEO_REGION_LABELS) as CoopGeoRegion[]).map((reg) => (
            <option key={reg} value={reg}>
              {COOP_GEO_REGION_LABELS[reg]}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Modo de pregunta
        </label>
        <select
          disabled={disabled}
          value={config.mode}
          onChange={(e) =>
            onChange({ ...config, mode: e.target.value as CoopGeoConfig['mode'] })
          }
          className="input-salon w-full"
        >
          <option value="countries">Países por nombre</option>
          <option value="capitals">Capitales</option>
          <option value="flags">Banderas</option>
        </select>
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Objetivos
        </label>
        <select
          disabled={disabled}
          value={config.itemCount}
          onChange={(e) => {
            const v = Number(e.target.value);
            onChange({ ...config, itemCount: v === 18 ? 18 : v === 25 ? 25 : 12 });
          }}
          className="input-salon w-full"
        >
          <option value={12}>12 países</option>
          <option value={18}>18 países</option>
          <option value={25}>25 países (hasta el tamaño de la región)</option>
        </select>
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Reparto
        </label>
        <select
          disabled={disabled}
          value={config.distributionMode}
          onChange={(e) =>
            onChange({
              ...config,
              distributionMode: e.target.value as 'shared' | 'asymmetric_lots',
            })
          }
          className="input-salon w-full"
        >
          <option value="shared">Objetivo común</option>
          <option value="asymmetric_lots">Lotes secretos por jugador</option>
        </select>
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Vidas compartidas
        </label>
        <select
          disabled={disabled}
          value={config.lives}
          onChange={(e) => {
            const v = Number(e.target.value);
            onChange({ ...config, lives: v === 3 ? 3 : v === 7 ? 7 : 5 });
          }}
          className="input-salon w-full"
        >
          <option value={3}>3 vidas (difícil)</option>
          <option value={5}>5 vidas (equilibrado)</option>
          <option value={7}>7 vidas (relajado)</option>
        </select>
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Límite de tiempo
        </label>
        <select
          disabled={disabled}
          value={config.timeLimitSec}
          onChange={(e) => {
            const v = Number(e.target.value);
            onChange({
              ...config,
              timeLimitSec: v === 0 ? 0 : v === 300 ? 300 : v === 720 ? 720 : 480,
            });
          }}
          className="input-salon w-full"
        >
          <option value={0}>Sin reloj</option>
          <option value={300}>5 minutos</option>
          <option value={480}>8 minutos</option>
          <option value={720}>12 minutos</option>
        </select>
      </div>
    </div>
  );
}
