import type { ParchisConfig } from '@salon/shared';
import type { GameConfigFormProps } from '../types';

export function ParchisConfigForm({
  config,
  disabled,
  onChange,
}: GameConfigFormProps<ParchisConfig>) {
  return (
    <div className="space-y-2">
      <label className="flex min-h-[48px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/50 px-3.5 py-2">
        <span className="text-sm">Empezar con una ficha fuera en la salida</span>
        <input
          type="checkbox"
          disabled={disabled}
          checked={config.startWithOneOut}
          onChange={(e) => onChange({ ...config, startWithOneOut: e.target.checked })}
          className="h-5 w-5 accent-[var(--accent)]"
        />
      </label>
      <label className="flex min-h-[48px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/50 px-3.5 py-2">
        <span className="text-sm">El 6 cuenta 7 cuando las 4 fichas están fuera</span>
        <input
          type="checkbox"
          disabled={disabled}
          checked={config.sixCountsSevenWhenAllOut}
          onChange={(e) =>
            onChange({ ...config, sixCountsSevenWhenAllOut: e.target.checked })
          }
          className="h-5 w-5 accent-[var(--accent)]"
        />
      </label>
    </div>
  );
}
