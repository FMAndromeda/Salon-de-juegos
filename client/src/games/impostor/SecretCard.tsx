import { useState } from 'react';
import { Eye, EyeOff, ShieldAlert, Sparkles } from 'lucide-react';
import type { ImpostorPlayerSecret } from '@salon/shared';

interface SecretCardProps {
  secret: ImpostorPlayerSecret | null;
}

/** Tarjeta secreta con gesto "Mantén pulsado para ver" (anti-miradas indiscretas) */
export function SecretCard({ secret }: SecretCardProps) {
  const [revealed, setRevealed] = useState(false);

  if (!secret) {
    return (
      <div className="card-salon p-5 text-center text-sm text-[var(--text-muted)]">
        Preparando tu tarjeta secreta...
      </div>
    );
  }

  const isImpostor = secret.role === 'impostor';

  return (
    <button
      type="button"
      onPointerDown={() => setRevealed(true)}
      onPointerUp={() => setRevealed(false)}
      onPointerLeave={() => setRevealed(false)}
      onPointerCancel={() => setRevealed(false)}
      onClick={() => setRevealed((prev) => !prev)}
      className={`w-full select-none rounded-2xl border p-6 text-center transition ${
        revealed
          ? isImpostor
            ? 'border-red-500/60 bg-red-500/12'
            : 'border-[var(--accent)] bg-[var(--accent-soft)]'
          : 'border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)]/60'
      }`}
      aria-label="Mantén pulsado o toca para revelar tu tarjeta secreta"
    >
      {!revealed ? (
        <div className="space-y-2 py-2">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--surface-muted)]">
            <EyeOff className="h-6 w-6 text-[var(--text-muted)]" />
          </div>
          <div className="font-display text-lg font-semibold">Tu tarjeta secreta</div>
          <p className="text-xs text-[var(--text-muted)]">
            Mantén pulsado o toca para ver (asegúrate de que nadie mira tu pantalla)
          </p>
        </div>
      ) : isImpostor ? (
        <div className="space-y-2 py-1">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-500/20 text-red-400">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <div className="font-display text-2xl font-bold text-red-400">
            ¡Eres el Impostor!
          </div>
          <p className="text-sm text-[var(--text-muted)]">
            No conoces la palabra. Escucha las pistas, disimula y trata de adivinarla.
          </p>
          {secret.categoryLabel && (
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface)] px-3 py-1 text-xs font-semibold">
              Categoría: <span className="text-[var(--accent)]">{secret.categoryLabel}</span>
            </div>
          )}
          <div className="flex items-center justify-center gap-1 pt-1 text-[11px] text-[var(--text-muted)]">
            <Eye className="h-3.5 w-3.5" /> Suelta o toca para ocultar
          </div>
        </div>
      ) : (
        <div className="space-y-2 py-1">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent)]/20 text-[var(--accent)]">
            <Sparkles className="h-6 w-6" />
          </div>
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            {secret.categoryLabel ?? 'Palabra secreta'}
          </div>
          <div className="font-display text-3xl font-bold tracking-tight">
            {secret.word}
          </div>
          <p className="text-xs text-[var(--text-muted)]">
            Da una pista sutil sin regalarla al impostor.
          </p>
        </div>
      )}
    </button>
  );
}
