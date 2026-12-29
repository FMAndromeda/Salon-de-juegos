import { Shuffle, Users } from 'lucide-react';
import type { DominoConfig } from '@salon/shared';
import type { GameConfigFormProps } from '../types';

export function DominoConfigForm({
  config,
  disabled,
  onChange,
  room,
  currentUserId,
  isHost,
  isSubmitting,
  onTeamChange,
}: GameConfigFormProps<DominoConfig>) {
  const players = room ? Object.values(room.players).sort((a, b) => a.order - b.order) : [];
  const teamA = players.filter((p) => p.teamId === 'team_a');
  const teamB = players.filter((p) => p.teamId === 'team_b');

  async function handleAutoBalance() {
    if (!onTeamChange || !isHost) return;
    for (let i = 0; i < players.length; i++) {
      const target = i % 2 === 0 ? 'team_a' : 'team_b';
      if (players[i]!.teamId !== target) {
        await onTeamChange(target, players[i]!.uid);
      }
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Modalidad
          </label>
          <select
            disabled={disabled}
            value={config.mode}
            onChange={(e) =>
              onChange({ ...config, mode: e.target.value as 'individual' | 'pairs' })
            }
            className="input-salon w-full"
          >
            <option value="individual">Individual (2–4 jug.)</option>
            <option value="pairs">Parejas 2v2 (con 4 jug.)</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Puntuación objetivo
          </label>
          <select
            disabled={disabled}
            value={config.targetScore}
            onChange={(e) => {
              const v = Number(e.target.value);
              onChange({ ...config, targetScore: v === 50 ? 50 : v === 100 ? 100 : 0 });
            }}
            className="input-salon w-full"
          >
            <option value={0}>Una mano rápida</option>
            <option value={50}>Primero en llegar a 50 pts</option>
            <option value={100}>Primero en llegar a 100 pts</option>
          </select>
        </div>
      </div>

      {config.mode === 'pairs' && room && onTeamChange && (
        <div className="space-y-2.5 border-t border-[var(--border)] pt-3">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              <Users className="h-3.5 w-3.5" />
              Parejas (requiere 4 jugadores)
            </span>
            {isHost && (
              <button
                type="button"
                disabled={Boolean(isSubmitting)}
                onClick={() => void handleAutoBalance()}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-1 text-xs font-semibold"
              >
                <Shuffle className="h-3.5 w-3.5" />
                Repartir
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {[
              { id: 'team_a', label: 'Equipo A', list: teamA },
              { id: 'team_b', label: 'Equipo B', list: teamB },
            ].map((team) => {
              const isMine = currentUserId ? room.players[currentUserId]?.teamId === team.id : false;
              const isFull = team.list.length >= 2 && !isMine;
              return (
                <div
                  key={team.id}
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/40 p-3 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold">{team.label} ({team.list.length}/2)</span>
                    <button
                      type="button"
                      disabled={Boolean(isSubmitting) || isMine || isFull}
                      onClick={() => void onTeamChange(team.id)}
                      className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-semibold disabled:opacity-45"
                    >
                      {isMine ? 'Tu pareja' : isFull ? 'Lleno' : 'Unirme'}
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {team.list.map((p) => (
                      <span key={p.uid} className="rounded-full bg-[var(--surface)] px-2.5 py-0.5 text-xs font-medium border border-[var(--border)]">
                        {p.displayName}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
