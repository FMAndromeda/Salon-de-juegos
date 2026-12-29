import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Award, Clock, Flame, Medal, Sparkles, Trophy } from 'lucide-react';
import {
  GAME_CATALOG,
  getGameManifest,
  type GameType,
  type GroupRecordDoc,
  type SeasonDetailResponse,
  type SeasonSummaryDoc,
} from '@salon/shared';
import { useAuth } from '../../contexts/AuthContext';
import { apiRequest } from '../../lib/api';
import { AppShell } from '../layout/AppShell';

type RankingTab = 'copa' | 'games' | 'group';

function formatDuration(ms: number | null): string {
  if (ms === null || ms <= 0) return '—';
  const totalSec = Math.round(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function rankBadgeColor(rank: number): string {
  if (rank === 1) return 'bg-amber-400/20 text-amber-600 dark:text-amber-300 border-amber-400/50';
  if (rank === 2) return 'bg-zinc-400/20 text-zinc-600 dark:text-zinc-200 border-zinc-400/50';
  if (rank === 3) return 'bg-orange-400/20 text-orange-700 dark:text-orange-300 border-orange-400/50';
  return 'bg-[var(--surface-muted)] text-[var(--text-muted)] border-[var(--border)]';
}

export function RankingsPage() {
  const { session, loading: authLoading } = useAuth();
  const [seasons, setSeasons] = useState<SeasonSummaryDoc[]>([]);
  const [selectedSeasonId, setSelectedSeasonId] = useState<string>('');
  const [detail, setDetail] = useState<SeasonDetailResponse | null>(null);
  const [groupRecords, setGroupRecords] = useState<GroupRecordDoc[]>([]);
  const [tab, setTab] = useState<RankingTab>('copa');
  const [selectedGame, setSelectedGame] = useState<GameType>('impostor');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const competitiveCatalog = GAME_CATALOG.filter((g) => g.scoringCategory !== 'cooperative');

  useEffect(() => {
    if (!session?.canAccessSalonQueries) return;
    setLoading(true);
    Promise.all([
      apiRequest<{ seasons: SeasonSummaryDoc[] }>('/rankings/seasons'),
      apiRequest<{ records: GroupRecordDoc[] }>('/rankings/group-records'),
    ])
      .then(([seasonsRes, recordsRes]) => {
        setSeasons(seasonsRes.seasons);
        if (seasonsRes.seasons[0]) {
          setSelectedSeasonId(seasonsRes.seasons[0].id);
        }
        setGroupRecords(recordsRes.records);
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : 'No se pudieron cargar las clasificaciones.')
      )
      .finally(() => setLoading(false));
  }, [session?.canAccessSalonQueries]);

  useEffect(() => {
    if (!session?.canAccessSalonQueries || !selectedSeasonId) return;
    setLoading(true);
    setError(null);
    apiRequest<SeasonDetailResponse>(`/rankings/seasons/${selectedSeasonId}`)
      .then((res) => setDetail(res))
      .catch((err) =>
        setError(err instanceof Error ? err.message : 'No se pudo cargar la clasificación.')
      )
      .finally(() => setLoading(false));
  }, [selectedSeasonId, session?.canAccessSalonQueries]);

  if (authLoading) {
    return (
      <AppShell>
        <div className="py-12 text-center text-sm text-[var(--text-muted)]">Cargando...</div>
      </AppShell>
    );
  }

  if (!session?.canAccessSalonQueries) {
    return (
      <AppShell>
        <div className="mx-auto max-w-md py-12 text-center card-salon p-6 space-y-3">
          <h1 className="font-display text-2xl font-bold">Clasificación privada</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Inicia sesión con Google y desbloquea el salón para consultar la Copa del Salón, las tablas por juego y el Muro de Récords Grupales.
          </p>
          <Link to="/" className="btn-primary inline-flex w-full items-center justify-center">
            Volver al salón
          </Link>
        </div>
      </AppShell>
    );
  }

  const currentGameDoc = detail?.gameRankings.find((g) => g.gameType === selectedGame);
  const podium = detail?.standings.slice(0, 3) ?? [];

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <Link
              to="/"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Volver al salón
            </Link>
            <h1 className="font-display text-3xl font-bold tracking-tight flex items-center gap-2">
              <Trophy className="h-7 w-7 text-[var(--accent)]" />
              Copa del Salón
            </h1>
            <p className="text-sm text-[var(--text-muted)]">
              Cada podio de juego otorga 5, 3 y 1 puntos para el medallero. Los cooperativos suman récords colectivos en el Muro grupal.
            </p>
          </div>

          {tab !== 'group' && seasons.length > 0 && (
            <select
              value={selectedSeasonId}
              onChange={(e) => setSelectedSeasonId(e.target.value)}
              className="input-salon sm:w-64 text-sm"
            >
              {seasons.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label} ({s.totalMatches})
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Pestañas */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setTab('copa')}
            className={`min-h-[48px] rounded-xl border px-2 text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition ${
              tab === 'copa'
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border-[var(--border)] bg-[var(--surface-muted)]/60'
            }`}
          >
            <Medal className="h-4 w-4 shrink-0" />
            <span>Medallero</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('games')}
            className={`min-h-[48px] rounded-xl border px-2 text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition ${
              tab === 'games'
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border-[var(--border)] bg-[var(--surface-muted)]/60'
            }`}
          >
            <Trophy className="h-4 w-4 shrink-0" />
            <span>Por juego</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('group')}
            className={`min-h-[48px] rounded-xl border px-2 text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition ${
              tab === 'group'
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border-[var(--border)] bg-[var(--surface-muted)]/60'
            }`}
          >
            <Award className="h-4 w-4 shrink-0" />
            <span>Muro grupal</span>
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-4 py-3 text-sm text-[var(--danger)]">
            {error}
          </div>
        )}

        {loading && !detail && tab !== 'group' ? (
          <div className="card-salon p-6 text-center text-sm text-[var(--text-muted)]">
            Cargando clasificación...
          </div>
        ) : tab === 'copa' ? (
          <div className="space-y-4">
            {!detail || detail.standings.length === 0 ? (
              <div className="card-salon p-6 text-center text-sm text-[var(--text-muted)]">
                Aún no hay clasificaciones cerradas en esta temporada. ¡Jugad partidas con cuentas Google para inaugurar el medallero!
              </div>
            ) : (
              <>
                {podium.length > 0 && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {podium.map((entry, idx) => (
                      <div
                        key={entry.uid}
                        className={`card-salon p-4 text-center space-y-2 border ${rankBadgeColor(idx + 1)}`}
                      >
                        <div className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/10 font-mono text-sm font-bold dark:bg-white/10">
                          #{idx + 1}
                        </div>
                        <p className="font-display text-lg font-bold truncate">{entry.displayName}</p>
                        <p className="font-mono text-2xl font-extrabold">{entry.medalPoints} pts</p>
                        <p className="text-xs text-[var(--text-muted)]">
                          Oro: {entry.goldCount} · Plata: {entry.silverCount} · Bronce: {entry.bronzeCount}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                <section className="card-salon overflow-hidden">
                  <div className="divide-y divide-[var(--border)]">
                    {detail.standings.map((entry, idx) => (
                      <div
                        key={entry.uid}
                        className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border font-mono text-xs font-bold ${rankBadgeColor(
                              idx + 1
                            )}`}
                          >
                            #{idx + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-semibold">{entry.displayName}</p>
                            <div className="flex flex-wrap gap-1 mt-1">
                              {entry.breakdown.map((b) => (
                                <span
                                  key={`${b.gameType}-${b.rank}`}
                                  className="rounded-md bg-[var(--surface-muted)] px-1.5 py-0.5 text-[11px] text-[var(--text-muted)]"
                                >
                                  {getGameManifest(b.gameType)?.name ?? b.gameType} #{b.rank} (+{b.points})
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
                          <span className="text-xs text-[var(--text-muted)]">
                            {entry.gamesRanked} juego(s)
                          </span>
                          <span className="font-mono text-lg font-extrabold tabular-nums">
                            {entry.medalPoints} pts
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </>
            )}
          </div>
        ) : tab === 'games' ? (
          <div className="space-y-4">
            <div className="flex gap-2 overflow-x-auto pb-1">
              {competitiveCatalog.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setSelectedGame(g.id)}
                  className={`shrink-0 min-h-[40px] rounded-xl border px-3.5 text-xs font-semibold transition ${
                    selectedGame === g.id
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border)] bg-[var(--surface-muted)]/60'
                  }`}
                >
                  {g.name}
                </button>
              ))}
            </div>

            {!currentGameDoc || currentGameDoc.rankings.length === 0 ? (
              <div className="card-salon p-6 text-center text-sm text-[var(--text-muted)]">
                Todavía no hay resultados registrados para{' '}
                <strong>{getGameManifest(selectedGame)?.name ?? selectedGame}</strong> en esta temporada.
              </div>
            ) : (
              <section className="card-salon overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] px-4 py-3 text-xs text-[var(--text-muted)]">
                  <span>
                    Clasificación oficial a partir de {currentGameDoc.minMatchesForRank}{' '}
                    {currentGameDoc.minMatchesForRank === 1 ? 'partida' : 'partidas'}.
                  </span>
                  <span>{currentGameDoc.rankings.length} jugador(es)</span>
                </div>
                <div className="divide-y divide-[var(--border)]">
                  {currentGameDoc.rankings.map((row) => (
                    <div
                      key={row.uid}
                      className="flex flex-col gap-1.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border font-mono text-xs font-bold ${
                            row.provisional
                              ? 'bg-[var(--surface-muted)] text-[var(--text-muted)] border-[var(--border)]'
                              : rankBadgeColor(row.rank)
                          }`}
                        >
                          {row.provisional ? '—' : `#${row.rank}`}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="truncate font-semibold">{row.displayName}</span>
                            {row.provisional && (
                              <span className="rounded-full bg-[var(--surface-muted)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-muted)]">
                                Provisional
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[var(--text-muted)]">
                            {row.played} jug. · {row.wins} vict. · {row.podiums} podios
                          </p>
                        </div>
                      </div>
                      <span className="text-sm font-semibold tabular-nums self-end sm:self-center">
                        {row.metricLabel}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4">
              {groupRecords.map((rec) => {
                const manifest = getGameManifest(rec.gameType);
                return (
                  <section key={rec.gameType} className="card-salon p-5 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h2 className="font-display text-2xl font-bold">
                          {manifest?.name ?? rec.gameType}
                        </h2>
                        <p className="text-xs text-[var(--text-muted)]">
                          {rec.totalRuns} {rec.totalRuns === 1 ? 'expedición jugada' : 'expediciones jugadas'}
                        </p>
                      </div>
                      {rec.bestCompletionPct >= 100 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                          <Sparkles className="h-3.5 w-3.5" />
                          100 % completado
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      <div className="rounded-xl bg-[var(--surface-muted)]/70 p-3 text-center">
                        <div className="flex items-center justify-center gap-1 text-[11px] text-[var(--text-muted)]">
                          <Clock className="h-3.5 w-3.5" />
                          Mejor tiempo
                        </div>
                        <div className="mt-1 font-mono text-lg font-extrabold">
                          {formatDuration(rec.bestTimeMs)}
                        </div>
                      </div>
                      <div className="rounded-xl bg-[var(--surface-muted)]/70 p-3 text-center">
                        <div className="text-[11px] text-[var(--text-muted)]">Mejor avance</div>
                        <div className="mt-1 font-mono text-lg font-extrabold">
                          {rec.bestCompletionPct} %
                        </div>
                      </div>
                      <div className="rounded-xl bg-[var(--surface-muted)]/70 p-3 text-center">
                        <div className="text-[11px] text-[var(--text-muted)]">Perfectas</div>
                        <div className="mt-1 font-mono text-lg font-extrabold">
                          {rec.perfectClears}
                        </div>
                      </div>
                      <div className="rounded-xl bg-[var(--surface-muted)]/70 p-3 text-center">
                        <div className="flex items-center justify-center gap-1 text-[11px] text-[var(--text-muted)]">
                          <Flame className="h-3.5 w-3.5 text-amber-500" />
                          Mayor racha
                        </div>
                        <div className="mt-1 font-mono text-lg font-extrabold">
                          {rec.longestStreak}
                        </div>
                      </div>
                    </div>

                    {rec.badges.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {rec.badges.map((badge) => (
                          <span
                            key={badge}
                            className="inline-flex items-center gap-1 rounded-full border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--accent)]"
                          >
                            <Award className="h-3 w-3" />
                            {badge}
                          </span>
                        ))}
                      </div>
                    )}

                    {rec.topRuns.length === 0 ? (
                      <p className="text-xs text-[var(--text-muted)]">
                        Aún no hay marcas registradas para este desafío cooperativo. ¡Abriendo sala podréis inaugurar el muro!
                      </p>
                    ) : (
                      <div className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)] overflow-hidden">
                        {rec.topRuns.map((run, idx) => (
                          <div
                            key={run.matchId}
                            className="flex flex-wrap items-center justify-between gap-2 bg-[var(--surface)]/50 px-3.5 py-2.5 text-xs"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="font-mono font-bold text-[var(--accent)]">
                                #{idx + 1}
                              </span>
                              <span className="truncate font-medium">
                                {run.participantNames.join(', ')}
                              </span>
                            </div>
                            <div className="flex items-center gap-3 font-mono tabular-nums text-[var(--text-muted)]">
                              <span
                                className={
                                  run.perfectClear
                                    ? 'font-bold text-emerald-600 dark:text-emerald-400'
                                    : ''
                                }
                              >
                                {run.completedPct} %
                              </span>
                              <span>{formatDuration(run.durationMs)}</span>
                              <span>{run.score} pts</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
