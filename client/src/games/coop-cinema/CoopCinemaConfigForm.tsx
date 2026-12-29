import { COOP_CINEMA_PACKS, COOP_CINEMA_PACK_LABELS, type CoopCinemaConfig, type CoopCinemaPack } from '@salon/shared';
import type { GameConfigFormProps } from '../types';

export function CoopCinemaConfigForm({
  config,
  disabled,
  onChange,
}: GameConfigFormProps<CoopCinemaConfig>) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div className="space-y-1.5">
        <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Colección
        </label>
        <select
          disabled={disabled}
          value={config.pack}
          onChange={(e) => onChange({ ...config, pack: e.target.value as CoopCinemaPack })}
          className="input-salon w-full"
        >
          {COOP_CINEMA_PACKS.map((p) => (
            <option key={p} value={p}>
              {COOP_CINEMA_PACK_LABELS[p]}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Tipo de reto
        </label>
        <select
          disabled={disabled}
          value={config.challengeType}
          onChange={(e) =>
            onChange({
              ...config,
              challengeType: e.target.value as CoopCinemaConfig['challengeType'],
            })
          }
          className="input-salon w-full"
        >
          <option value="mixed">Mixto (dirección + banda sonora)</option>
          <option value="director">Solo dirección</option>
          <option value="soundtrack">Solo bandas sonoras</option>
        </select>
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Películas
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
          <option value={10}>10 películas (2 lotes)</option>
          <option value={15}>15 películas (3 lotes)</option>
          <option value={20}>20 películas (4 lotes)</option>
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
          <option value="shared">Cartelera común</option>
          <option value="asymmetric_lots">Carteleras secretas por jugador</option>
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
