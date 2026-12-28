import type { PasapalabraLetterMeta, RoscoLetterStatus } from '@salon/shared';

interface RoscoRingProps {
  letters: PasapalabraLetterMeta[];
  statuses: RoscoLetterStatus[];
  activeIndex: number;
  remainingSeconds: number;
  activeLabel: string;
}

function statusClasses(status: RoscoLetterStatus, isActive: boolean): string {
  const ring = isActive ? 'ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-[var(--bg)] scale-115 z-10' : '';
  if (status === 'correct') return `bg-emerald-600 border-emerald-500 text-white ${ring}`;
  if (status === 'wrong') return `bg-red-600 border-red-500 text-white ${ring}`;
  if (status === 'passed') return `bg-amber-500 border-amber-400 text-zinc-950 ${ring}`;
  if (isActive) return `bg-[var(--accent)] border-[var(--accent-strong)] text-zinc-950 ${ring}`;
  return `bg-sky-600/85 border-sky-400/50 text-white dark:bg-sky-700/85 ${ring}`;
}

export function RoscoRing({
  letters,
  statuses,
  activeIndex,
  remainingSeconds,
  activeLabel,
}: RoscoRingProps) {
  const count = Math.max(1, letters.length);
  const currentMeta = letters[activeIndex];

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[320px] sm:max-w-[350px] select-none">
      {letters.map((meta, idx) => {
        const angle = (idx / count) * 2 * Math.PI - Math.PI / 2;
        const radiusPct = 43.5;
        const left = 50 + radiusPct * Math.cos(angle);
        const top = 50 + radiusPct * Math.sin(angle);
        const st = statuses[idx] ?? 'pending';
        const isActive = idx === activeIndex;

        return (
          <div
            key={`${meta.letter}-${idx}`}
            style={{ left: `${left}%`, top: `${top}%` }}
            className={`absolute flex h-7 w-7 sm:h-8 sm:w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border text-xs sm:text-sm font-extrabold transition-all duration-200 ${statusClasses(
              st,
              isActive
            )}`}
            title={`${meta.letter} (${meta.mode === 'starts_with' ? 'Empieza por' : 'Contiene'})`}
          >
            {meta.letter}
          </div>
        );
      })}

      {/* Centro del rosco */}
      <div className="absolute inset-0 flex flex-col items-center justify-center px-12 text-center pointer-events-none">
        {currentMeta && (
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            {currentMeta.mode === 'starts_with' ? 'Empieza por' : 'Contiene la'}
          </span>
        )}
        <span className="font-display text-5xl font-bold leading-none text-[var(--text)]">
          {currentMeta?.letter ?? '—'}
        </span>
        <div
          className={`mt-2 rounded-full px-3 py-0.5 font-mono text-sm font-bold tabular-nums ${
            remainingSeconds <= 15
              ? 'bg-[var(--danger)]/20 text-[var(--danger)]'
              : 'bg-[var(--surface-muted)] text-[var(--text)]'
          }`}
        >
          {remainingSeconds} s
        </div>
        <span className="mt-1 max-w-full truncate text-xs text-[var(--text-muted)]">
          {activeLabel}
        </span>
      </div>
    </div>
  );
}
