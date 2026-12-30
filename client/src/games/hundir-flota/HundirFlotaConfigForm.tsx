import type { HundirFlotaConfig } from '@salon/shared';
import type { GameConfigFormProps } from '../types';

export function HundirFlotaConfigForm({
  config,
  disabled,
  onChange,
}: GameConfigFormProps<HundirFlotaConfig>) {
  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Tamaño del mar
        </label>
        <select
          disabled={disabled}
          value={config.boardSize}
          onChange={(e) =>
            onChange({ ...config, boardSize: Number(e.target.value) as 8 | 10 })
          }
          className="input-salon w-full"
        >
          <option value={10}>10×10 (5 barcos · clásico)</option>
          <option value={8}>8×8 (4 barcos · rápido)</option>
        </select>
      </div>

      <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/60 px-3.5 py-2">
        <div>
          <div className="text-sm font-semibold">Habilidades tácticas</div>
          <div className="text-[11px] text-[var(--text-muted)]">
            Activa Sonar 3×3, Salva en cruz y Reparación con energía.
          </div>
        </div>
        <input
          type="checkbox"
          disabled={disabled}
          checked={config.abilitiesEnabled}
          onChange={(e) => onChange({ ...config, abilitiesEnabled: e.target.checked })}
          className="h-5 w-5 accent-[var(--accent)]"
        />
      </label>

      <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/60 px-3.5 py-2">
        <div>
          <div className="text-sm font-semibold">Turno extra al acertar</div>
          <div className="text-[11px] text-[var(--text-muted)]">
            Si tocas o hundes un barco, vuelves a disparar.
          </div>
        </div>
        <input
          type="checkbox"
          disabled={disabled}
          checked={config.bonusTurnOnHit}
          onChange={(e) => onChange({ ...config, bonusTurnOnHit: e.target.checked })}
          className="h-5 w-5 accent-[var(--accent)]"
        />
      </label>

      <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/60 px-3.5 py-2">
        <div>
          <div className="text-sm font-semibold">Sin barcos adyacentes</div>
          <div className="text-[11px] text-[var(--text-muted)]">
            Deja al menos una casilla de agua alrededor de cada barco.
          </div>
        </div>
        <input
          type="checkbox"
          disabled={disabled}
          checked={config.noAdjacentShips}
          onChange={(e) => onChange({ ...config, noAdjacentShips: e.target.checked })}
          className="h-5 w-5 accent-[var(--accent)]"
        />
      </label>
    </div>
  );
}
