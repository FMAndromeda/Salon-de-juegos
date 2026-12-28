import React, { useState } from 'react';
import { Headphones, Plus, Trash2, X } from 'lucide-react';
import type { DiscordTableWithStatus } from '../../hooks/useDiscordTables';
import { apiRequest } from '../../lib/api';

interface AdminTablesModalProps {
  open: boolean;
  tables: DiscordTableWithStatus[];
  onClose: () => void;
}

export function AdminTablesModal({ open, tables, onClose }: AdminTablesModalProps) {
  const [name, setName] = useState('');
  const [inviteUrl, setInviteUrl] = useState('');
  const [order, setOrder] = useState(tables.length + 1);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await apiRequest('/admin/discord/tables', {
        method: 'POST',
        body: {
          name: name.trim(),
          inviteUrl: inviteUrl.trim(),
          order: Number(order) || 0,
          active: true,
        },
      });
      setName('');
      setInviteUrl('');
      setOrder(tables.length + 2);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la mesa.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    setError(null);
    try {
      await apiRequest(`/admin/discord/tables/${encodeURIComponent(id)}`, { method: 'DELETE' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo eliminar la mesa.');
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4">
      <div className="card-salon w-full max-w-lg rounded-b-none sm:rounded-b-[1.25rem] p-5 max-h-[90dvh] overflow-y-auto space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Headphones className="h-5 w-5 text-[var(--discord)]" />
            <h2 className="font-display text-xl font-semibold">Mesas de voz (Discord)</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="flex h-10 w-10 items-center justify-center rounded-xl hover:bg-[var(--surface-muted)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="text-xs text-[var(--text-muted)]">
          Usa enlaces permanentes HTTPS (<span className="font-mono">https://discord.gg/...</span>) para que funcionen correctamente en Android, iOS y escritorio.
        </p>

        <form onSubmit={handleAdd} className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/60 p-3.5">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Mesa 1"
              className="input-salon sm:col-span-2"
              required
            />
            <input
              type="number"
              min={0}
              max={99}
              value={order}
              onChange={(e) => setOrder(Number(e.target.value))}
              placeholder="Orden"
              className="input-salon"
            />
          </div>
          <input
            type="url"
            value={inviteUrl}
            onChange={(e) => setInviteUrl(e.target.value)}
            placeholder="https://discord.gg/tu-enlace"
            className="input-salon w-full"
            required
          />
          {error && <p className="text-xs text-[var(--danger)]">{error}</p>}
          <button type="submit" disabled={saving} className="btn-primary w-full flex items-center justify-center gap-2">
            <Plus className="h-4 w-4" />
            {saving ? 'Guardando...' : 'Añadir mesa'}
          </button>
        </form>

        <div className="space-y-2">
          {tables.map((t) => (
            <div
              key={t.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] px-3.5 py-2.5"
            >
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold">{t.name}</div>
                <div className="truncate text-xs text-[var(--text-muted)]">{t.inviteUrl}</div>
              </div>
              <button
                type="button"
                onClick={() => handleDelete(t.id)}
                aria-label={`Eliminar ${t.name}`}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[var(--danger)] hover:bg-[var(--surface-muted)]"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
          {tables.length === 0 && (
            <p className="py-3 text-center text-xs text-[var(--text-muted)]">No hay mesas guardadas todavía.</p>
          )}
        </div>
      </div>
    </div>
  );
}
