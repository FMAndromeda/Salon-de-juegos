import React, { useState } from 'react';
import { Lock } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

export function AccessCodeGate() {
  const { unlockSalon } = useAuth();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      await unlockSalon(code.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Clave incorrecta.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-sm py-10">
      <div className="card-salon p-6 text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
          <Lock className="h-6 w-6" />
        </div>
        <h1 className="font-display text-2xl font-semibold">Salón privado</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Introduce la clave del grupo una sola vez para desbloquear el salón.
        </p>
        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="password"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Clave del grupo"
            className="input-salon w-full text-center"
            autoComplete="off"
          />
          {error && <p className="text-sm text-[var(--danger)]">{error}</p>}
          <button type="submit" disabled={submitting || !code.trim()} className="btn-primary w-full">
            {submitting ? 'Comprobando...' : 'Entrar al salón'}
          </button>
        </form>
      </div>
    </div>
  );
}
