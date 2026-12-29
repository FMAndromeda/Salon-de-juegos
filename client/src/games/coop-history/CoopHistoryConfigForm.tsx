import { COOP_HISTORY_PACKS, COOP_HISTORY_PACK_LABELS, type CoopHistoryConfig, type CoopHistoryPack } from '@salon/shared';
import type { GameConfigFormProps } from '../types';

export function CoopHistoryConfigForm({
  config,
  disabled,
  onChange,
}: GameConfigFormProps<CoopHistoryConfig>) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div className="space-y-1.5">
        <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Modo de juego
        </label>
        <select
          disabled={disabled}
          value={config.mode}
          onChange={(e) =>
            onChange({ ...config, mode: e.target.value as 'timeline' | 'match_dates' })
          }
          className="input-salon w-full"
        >
          <option value="timeline">Línea temporal (ordenar)</option>
          <option value="match_dates">Emparejar hitos y fechas</option>
        </select>
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Temática
        </label>
        <select
          disabled={disabled}
          value={config.pack}
          onChange={(e) => onChange({ ...config, pack: e.target.value as CoopHistoryPack })}
          className="input-salon w-full"
        >
          {COOP_HISTORY_PACKS.map((p) => (
            <option key={p} value={p}>
              {COOP_HISTORY_PACK_LABELS[p]}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Número de hitos
        </label>
        <select
          disabled={disabled}
          value={config.itemCount}
          onChange={(e) => {
            const v = Number(e.target.value);
            onChange({ ...config, itemCount: v === 15 ? 15 : v === 20 ? 20 : 10 });
          }}
          className="input-salon w-full"
        >
          <option value={10}>10 hitos</option>
          <option value={15}>15 hitos</option>
          <option value={20}>20 hitos</option>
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
          <option value={3}>3 vidas</option>
          <option value={5}>5 vidas</option>
          <option value={7}>7 vidas</option>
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
