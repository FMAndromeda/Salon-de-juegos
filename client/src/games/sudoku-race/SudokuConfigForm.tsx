import {
  SUDOKU_DIFFICULTY_LABELS,
  type SudokuDifficulty,
  type SudokuRaceConfig,
} from '@salon/shared';
import type { GameConfigFormProps } from '../types';

export function SudokuConfigForm({
  config,
  disabled,
  onChange,
}: GameConfigFormProps<SudokuRaceConfig>) {
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Dificultad
        </label>
        <select
          disabled={disabled}
          value={config.difficulty}
          onChange={(e) =>
            onChange({ ...config, difficulty: e.target.value as SudokuDifficulty })
          }
          className="input-salon w-full"
        >
          {(['easy', 'medium', 'hard'] as const).map((diff) => (
            <option key={diff} value={diff}>
              {SUDOKU_DIFFICULTY_LABELS[diff]}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-2">
        <label className="flex min-h-[48px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/50 px-3.5 py-2">
          <div>
            <p className="text-sm font-medium">Marcar conflictos en rojo</p>
            <p className="text-xs text-[var(--text-muted)]">
              Avisa cuando un número se repite en fila, columna o caja.
            </p>
          </div>
          <input
            type="checkbox"
            disabled={disabled}
            checked={config.showConflicts}
            onChange={(e) => onChange({ ...config, showConflicts: e.target.checked })}
            className="h-5 w-5 accent-[var(--accent)]"
          />
        </label>

        <label className="flex min-h-[48px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/50 px-3.5 py-2">
          <div>
            <p className="text-sm font-medium">Reto diario compartido</p>
            <p className="text-xs text-[var(--text-muted)]">
              El mismo tablero para todos los que jueguen hoy.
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
