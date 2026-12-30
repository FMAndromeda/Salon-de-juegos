import crypto from 'node:crypto';
import type {
  GameRankingRow,
  GameType,
  GroupRecordDoc,
  GroupRecordRun,
  MatchResult,
  MedalBreakdownEntry,
  RawGameStat,
  RoomPlayer,
  ScoringCategory,
  SeasonDetailResponse,
  SeasonGameRankingDoc,
  SeasonStandingDoc,
  SeasonSummaryDoc,
  UserGameStatsDoc,
} from '@salon/shared';
import { db } from '../config/firebase.js';

const MATCHES_COL = 'matches';
const USER_STATS_COL = 'userStats';
const SEASONS_COL = 'seasons';
const GAME_RANKINGS_SUBCOL = 'gameRankings';
const STANDINGS_SUBCOL = 'standings';
const GROUP_RECORDS_COL = 'groupRecords';
const COOP_GAME_TYPES: GameType[] = ['coop-geo', 'coop-history', 'coop-cinema'];

export const ALL_TIME_SEASON_ID = 'all-time';
const MEDAL_POINTS: Record<number, number> = { 1: 5, 2: 3, 3: 1 };

const MONTH_NAMES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

export function getSeasonId(nowMs: number): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Madrid',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(new Date(nowMs));
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  return `${y}-${m}`;
}

export function formatSeasonLabel(seasonId: string): string {
  if (seasonId === ALL_TIME_SEASON_ID) return 'Salón de la Fama (Histórico)';
  const match = /^(\d{4})-(\d{2})$/.exec(seasonId);
  if (!match) return seasonId;
  const year = match[1]!;
  const monthIdx = Math.max(0, Math.min(11, Number(match[2]!) - 1));
  return `${MONTH_NAMES[monthIdx]} ${year}`;
}

function formatShortTime(ms: number | null): string {
  if (ms === null) return '—';
  const secs = Math.floor(ms / 1000);
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function minMatchesForCategory(category: Exclude<ScoringCategory, 'cooperative'>): number {
  return category === 'party_board' ? 3 : 1;
}

export function mergeRawGameStat(
  existing: RawGameStat | undefined,
  input: {
    uid: string;
    displayName: string;
    photoURL: string | null;
    gameType: GameType;
    scoringCategory: Exclude<ScoringCategory, 'cooperative'>;
    rank: number;
    won: boolean;
    drew?: boolean;
    score?: number;
    timeMs?: number;
    attempts?: number;
    accuracy?: number;
    eloDelta?: number;
    nowMs: number;
  }
): RawGameStat {
  const base: RawGameStat = existing ?? {
    uid: input.uid,
    displayName: input.displayName,
    photoURL: input.photoURL,
    gameType: input.gameType,
    scoringCategory: input.scoringCategory,
    played: 0,
    wins: 0,
    podiums: 0,
    losses: 0,
    draws: 0,
    elo: 1000,
    rankSum: 0,
    bestScore: null,
    bestTimeMs: null,
    bestAttempts: null,
    accuracySum: 0,
    accuracyCount: 0,
    updatedAtMs: input.nowMs,
  };

  const nextBestScore =
    input.score !== undefined
      ? base.bestScore === null
        ? input.score
        : Math.max(base.bestScore, input.score)
      : base.bestScore;

  const nextBestTime =
    input.timeMs !== undefined && input.timeMs > 0
      ? base.bestTimeMs === null
        ? input.timeMs
        : Math.min(base.bestTimeMs, input.timeMs)
      : base.bestTimeMs;

  const nextBestAttempts =
    input.attempts !== undefined && input.attempts > 0
      ? base.bestAttempts === null
        ? input.attempts
        : Math.min(base.bestAttempts, input.attempts)
      : base.bestAttempts;

  return {
    ...base,
    displayName: input.displayName,
    photoURL: input.photoURL,
    played: base.played + 1,
    wins: base.wins + (input.won ? 1 : 0),
    podiums: base.podiums + (input.rank <= 3 ? 1 : 0),
    losses: base.losses + (!input.won && !input.drew ? 1 : 0),
    draws: base.draws + (input.drew ? 1 : 0),
    elo: Math.round(base.elo + (input.eloDelta ?? 0)),
    rankSum: base.rankSum + input.rank,
    bestScore: nextBestScore,
    bestTimeMs: nextBestTime,
    bestAttempts: nextBestAttempts,
    accuracySum: base.accuracySum + (input.accuracy !== undefined ? input.accuracy : 0),
    accuracyCount: base.accuracyCount + (input.accuracy !== undefined ? 1 : 0),
    updatedAtMs: input.nowMs,
  };
}

export function computeGameLeaderboard(
  gameType: GameType,
  scoringCategory: Exclude<ScoringCategory, 'cooperative'>,
  rawByUser: Record<string, RawGameStat>
): GameRankingRow[] {
  const minMatches = minMatchesForCategory(scoringCategory);
  const rows = Object.values(rawByUser).map((stat) => {
    const winRate = stat.played > 0 ? stat.wins / stat.played : 0;
    const avgRank = stat.played > 0 ? stat.rankSum / stat.played : 99;
    const avgAccuracy = stat.accuracyCount > 0 ? stat.accuracySum / stat.accuracyCount : null;
    const provisional = stat.played < minMatches;

    let metricLabel = `${Math.round(winRate * 100)}% victorias`;
    if (scoringCategory === 'duel') {
      metricLabel =
        stat.draws > 0
          ? `${stat.elo} Elo · ${stat.wins}V/${stat.draws}E/${stat.losses}D`
          : `${stat.elo} Elo · ${stat.wins}V/${stat.losses}D`;
    } else if (scoringCategory === 'puzzle_quiz') {
      if (gameType === 'wordle-race') {
        metricLabel =
          stat.bestAttempts !== null
            ? `Mejor: ${stat.bestAttempts} int. · ${formatShortTime(stat.bestTimeMs)}`
            : `${stat.wins} resueltas`;
      } else if (gameType === 'sudoku-race') {
        metricLabel =
          stat.bestTimeMs !== null
            ? `Mejor: ${formatShortTime(stat.bestTimeMs)}`
            : `${stat.bestScore ?? 0} pts`;
      } else if (gameType === 'connections-race') {
        metricLabel =
          stat.bestScore !== null
            ? `Mejor: ${stat.bestScore} pts · ${formatShortTime(stat.bestTimeMs)}`
            : `${stat.wins} resueltos`;
      } else if (gameType === 'pasapalabra') {
        metricLabel = `Mejor: ${stat.bestScore ?? 0} aciertos`;
      } else {
        metricLabel = `Mejor: ${stat.bestScore ?? 0} pts`;
      }
    } else {
      metricLabel = `${Math.round(winRate * 100)}% vict. · Podio ${avgRank.toFixed(1)}`;
    }

    return {
      uid: stat.uid,
      displayName: stat.displayName,
      photoURL: stat.photoURL,
      rank: 0,
      provisional,
      played: stat.played,
      wins: stat.wins,
      podiums: stat.podiums,
      winRate,
      avgRank,
      elo: stat.elo,
      bestScore: stat.bestScore,
      bestTimeMs: stat.bestTimeMs,
      bestAttempts: stat.bestAttempts,
      avgAccuracy,
      metricLabel,
    } satisfies GameRankingRow;
  });

  rows.sort((a, b) => {
    if (a.provisional !== b.provisional) return a.provisional ? 1 : -1;

    if (scoringCategory === 'duel') {
      return b.elo - a.elo || b.wins - a.wins;
    }

    if (scoringCategory === 'puzzle_quiz') {
      if (gameType === 'wordle-race') {
        const aa = a.bestAttempts ?? Infinity;
        const ba = b.bestAttempts ?? Infinity;
        if (aa !== ba) return aa - ba;
        return (a.bestTimeMs ?? Infinity) - (b.bestTimeMs ?? Infinity);
      }
      if (gameType === 'sudoku-race') {
        const at = a.bestTimeMs ?? Infinity;
        const bt = b.bestTimeMs ?? Infinity;
        if (at !== bt) return at - bt;
        return (b.bestScore ?? 0) - (a.bestScore ?? 0);
      }
      if (gameType === 'connections-race') {
        return (b.bestScore ?? 0) - (a.bestScore ?? 0) || (a.bestTimeMs ?? Infinity) - (b.bestTimeMs ?? Infinity);
      }
      return (b.bestScore ?? 0) - (a.bestScore ?? 0) || (b.avgAccuracy ?? 0) - (a.avgAccuracy ?? 0);
    }

    // party_board
    if (b.winRate !== a.winRate) return b.winRate - a.winRate;
    if (a.avgRank !== b.avgRank) return a.avgRank - b.avgRank;
    return b.played - a.played;
  });

  return rows.map((row, idx) => ({ ...row, rank: idx + 1 }));
}

export function computeCopaStandings(
  seasonId: string,
  gameRankings: SeasonGameRankingDoc[],
  nowMs: number
): SeasonStandingDoc[] {
  const byUser = new Map<
    string,
    {
      uid: string;
      displayName: string;
      photoURL: string | null;
      medalPoints: number;
      goldCount: number;
      silverCount: number;
      bronzeCount: number;
      gamesRanked: number;
      breakdown: MedalBreakdownEntry[];
    }
  >();

  for (const gr of gameRankings) {
    const eligible = gr.rankings.filter((r) => !r.provisional);
    eligible.forEach((row, idx) => {
      const rank = idx + 1;
      const pts = MEDAL_POINTS[rank] ?? 0;
      const existing = byUser.get(row.uid) ?? {
        uid: row.uid,
        displayName: row.displayName,
        photoURL: row.photoURL,
        medalPoints: 0,
        goldCount: 0,
        silverCount: 0,
        bronzeCount: 0,
        gamesRanked: 0,
        breakdown: [],
      };
      existing.displayName = row.displayName;
      existing.photoURL = row.photoURL;
      existing.medalPoints += pts;
      existing.gamesRanked += 1;
      if (rank === 1) existing.goldCount += 1;
      if (rank === 2) existing.silverCount += 1;
      if (rank === 3) existing.bronzeCount += 1;
      if (pts > 0) {
        existing.breakdown.push({ gameType: gr.gameType, rank, points: pts });
      }
      byUser.set(row.uid, existing);
    });
  }

  return Array.from(byUser.values())
    .sort(
      (a, b) =>
        b.medalPoints - a.medalPoints ||
        b.goldCount - a.goldCount ||
        b.silverCount - a.silverCount ||
        b.bronzeCount - a.bronzeCount ||
        b.gamesRanked - a.gamesRanked
    )
    .map((entry) => ({
      seasonId,
      ...entry,
      updatedAtMs: nowMs,
    }));
}

async function updateSeasonStats(
  seasonId: string,
  result: Extract<MatchResult, { kind: 'competitive' }>,
  playerMeta: Map<string, RoomPlayer>,
  nowMs: number
): Promise<void> {
  const seasonRef = db.collection(SEASONS_COL).doc(seasonId);
  const gameRef = seasonRef.collection(GAME_RANKINGS_SUBCOL).doc(result.gameType);

  await db.runTransaction(async (tx) => {
    const [seasonSnap, gameSnap, allGamesSnap] = await Promise.all([
      tx.get(seasonRef),
      tx.get(gameRef),
      tx.get(seasonRef.collection(GAME_RANKINGS_SUBCOL)),
    ]);

    const prevGameDoc = gameSnap.exists ? (gameSnap.data() as SeasonGameRankingDoc) : null;
    const rawByUser: Record<string, RawGameStat> = { ...(prevGameDoc?.rawByUser ?? {}) };

    // Elo simple K=32 reservado para duelos 1v1 (Ajedrez, Hundir la flota)
    const eligible = result.placements.filter((p) => !p.isGuest);
    for (const p of eligible) {
      const meta = playerMeta.get(p.uid);
      let eloDelta = 0;
      if (result.scoringCategory === 'duel' && eligible.length === 2) {
        const opp = eligible.find((x) => x.uid !== p.uid);
        if (opp) {
          const myElo = rawByUser[p.uid]?.elo ?? 1000;
          const oppElo = rawByUser[opp.uid]?.elo ?? 1000;
          const expected = 1 / (1 + Math.pow(10, (oppElo - myElo) / 400));
          const actual = p.won ? 1 : p.drew ? 0.5 : 0;
          eloDelta = 32 * (actual - expected);
        }
      }
      rawByUser[p.uid] = mergeRawGameStat(rawByUser[p.uid], {
        uid: p.uid,
        displayName: meta?.displayName ?? 'Jugador',
        photoURL: meta?.photoURL ?? null,
        gameType: result.gameType,
        scoringCategory: result.scoringCategory,
        rank: p.rank,
        won: p.won,
        drew: p.drew,
        score: p.score,
        timeMs: p.timeMs,
        attempts: p.attempts,
        accuracy: p.accuracy,
        eloDelta,
        nowMs,
      });
    }

    const updatedGameDoc: SeasonGameRankingDoc = {
      seasonId,
      gameType: result.gameType,
      scoringCategory: result.scoringCategory,
      minMatchesForRank: minMatchesForCategory(result.scoringCategory),
      updatedAtMs: nowMs,
      rawByUser,
      rankings: computeGameLeaderboard(result.gameType, result.scoringCategory, rawByUser),
    };

    tx.set(gameRef, updatedGameDoc);

    const otherGames = allGamesSnap.docs
      .filter((d) => d.id !== result.gameType)
      .map((d) => d.data() as SeasonGameRankingDoc);
    const standings = computeCopaStandings(seasonId, [...otherGames, updatedGameDoc], nowMs);

    for (const st of standings) {
      tx.set(seasonRef.collection(STANDINGS_SUBCOL).doc(st.uid), st);
    }

    const prevSeason = seasonSnap.exists ? (seasonSnap.data() as SeasonSummaryDoc) : null;
    const summary: SeasonSummaryDoc = {
      id: seasonId,
      label: formatSeasonLabel(seasonId),
      isAllTime: seasonId === ALL_TIME_SEASON_ID,
      totalMatches: (prevSeason?.totalMatches ?? 0) + 1,
      updatedAtMs: nowMs,
      topStandings: standings.slice(0, 5),
    };
    tx.set(seasonRef, summary);
  });
}

function emptyGroupRecord(gameType: GameType, nowMs = Date.now()): GroupRecordDoc {
  return {
    gameType,
    totalRuns: 0,
    bestTimeMs: null,
    bestCompletionPct: 0,
    bestScore: 0,
    currentStreak: 0,
    longestStreak: 0,
    perfectClears: 0,
    badges: [],
    topRuns: [],
    updatedAtMs: nowMs,
  };
}

export function mergeGroupRecord(
  prev: GroupRecordDoc | null,
  gameType: GameType,
  run: GroupRecordRun,
  nowMs: number
): GroupRecordDoc {
  const base = prev ?? emptyGroupRecord(gameType, nowMs);
  const totalRuns = base.totalRuns + 1;
  const perfectClears = base.perfectClears + (run.perfectClear ? 1 : 0);
  const currentStreak = run.perfectClear ? base.currentStreak + 1 : 0;
  const longestStreak = Math.max(base.longestStreak, currentStreak);
  const bestCompletionPct = Math.max(base.bestCompletionPct, run.completedPct);
  const bestScore = Math.max(base.bestScore, run.score);
  const bestTimeMs =
    run.perfectClear && run.durationMs > 0
      ? base.bestTimeMs === null
        ? run.durationMs
        : Math.min(base.bestTimeMs, run.durationMs)
      : base.bestTimeMs;

  const topRuns = [...base.topRuns, run]
    .sort((a, b) => {
      if (a.perfectClear !== b.perfectClear) return a.perfectClear ? -1 : 1;
      if (b.completedPct !== a.completedPct) return b.completedPct - a.completedPct;
      if (a.durationMs !== b.durationMs) return a.durationMs - b.durationMs;
      return b.score - a.score;
    })
    .slice(0, 5);

  const badgeSet = new Set<string>(base.badges);
  if (perfectClears >= 1) badgeSet.add('Primera victoria');
  if (perfectClears >= 3) badgeSet.add('100 % impecable');
  if (run.perfectClear && (run.livesRemaining === null || run.livesRemaining >= 3)) {
    badgeSet.add('Sin apenas rasguños');
  }
  if (run.perfectClear && run.durationMs > 0 && run.durationMs <= 180_000) {
    badgeSet.add('Contrarreloj');
  }
  if (longestStreak >= 3) badgeSet.add('Racha x3');
  if (totalRuns >= 5) badgeSet.add('Veteranos');

  return {
    gameType,
    totalRuns,
    bestTimeMs,
    bestCompletionPct,
    bestScore,
    currentStreak,
    longestStreak,
    perfectClears,
    badges: Array.from(badgeSet),
    topRuns,
    updatedAtMs: nowMs,
  };
}

export async function listGroupRecords(): Promise<GroupRecordDoc[]> {
  const snaps = await Promise.all(
    COOP_GAME_TYPES.map((gt) => db.collection(GROUP_RECORDS_COL).doc(gt).get())
  );
  const nowMs = Date.now();
  return COOP_GAME_TYPES.map((gt, idx) => {
    const snap = snaps[idx];
    return snap && snap.exists
      ? (snap.data() as GroupRecordDoc)
      : emptyGroupRecord(gt, nowMs);
  });
}

export async function recordCompletedMatch(
  result: MatchResult,
  meta: { roomCode: string; players: RoomPlayer[] }
): Promise<void> {
  const nowMs = Date.now();
  const seasonId = getSeasonId(nowMs);
  const matchId = `m-${nowMs}-${crypto.randomBytes(3).toString('hex')}`;
  const playerMeta = new Map(meta.players.map((p) => [p.uid, p]));

  if (result.kind === 'cooperative') {
    const registeredUids = result.participantUids.filter((uid) => {
      const p = playerMeta.get(uid);
      return p && !p.isGuest;
    });
    if (registeredUids.length === 0) return;

    await db.collection(MATCHES_COL).doc(matchId).set({
      id: matchId,
      roomCode: meta.roomCode,
      gameType: result.gameType,
      scoringCategory: 'cooperative',
      seasonId,
      durationMs: result.durationMs,
      finishedAtMs: nowMs,
      participantUids: registeredUids,
      result,
    });

    const run: GroupRecordRun = {
      matchId,
      roomCode: meta.roomCode,
      completedPct: Math.round(result.completedPct),
      perfectClear: result.perfectClear,
      durationMs: result.durationMs,
      score: result.score ?? 0,
      livesRemaining: result.livesRemaining ?? null,
      participantNames: result.participantUids
        .map((uid) => playerMeta.get(uid)?.displayName ?? 'Jugador')
        .slice(0, 8),
      finishedAtMs: nowMs,
    };

    const recRef = db.collection(GROUP_RECORDS_COL).doc(result.gameType);
    await db.runTransaction(async (tx) => {
      const snap = await tx.get(recRef);
      const prev = snap.exists ? (snap.data() as GroupRecordDoc) : null;
      const merged = mergeGroupRecord(prev, result.gameType, run, nowMs);
      tx.set(recRef, merged);
    });
    return;
  }

  const registered = result.placements.filter((p) => !p.isGuest);
  if (registered.length === 0) return;

  await db.collection(MATCHES_COL).doc(matchId).set({
    id: matchId,
    roomCode: meta.roomCode,
    gameType: result.gameType,
    scoringCategory: result.scoringCategory,
    seasonId,
    durationMs: result.durationMs,
    finishedAtMs: nowMs,
    participantUids: registered.map((p) => p.uid),
    result,
  });

  // Actualizar estadísticas globales crudas por usuario
  const duelElos = new Map<string, number>();
  if (result.scoringCategory === 'duel' && registered.length === 2) {
    const snaps = await Promise.all(
      registered.map((p) =>
        db.collection(USER_STATS_COL).doc(p.uid).collection('games').doc(result.gameType).get()
      )
    );
    registered.forEach((p, idx) => {
      const prev = snaps[idx]?.exists ? (snaps[idx]!.data() as UserGameStatsDoc) : undefined;
      duelElos.set(p.uid, prev?.elo ?? 1000);
    });
  }

  for (const p of registered) {
    const statRef = db.collection(USER_STATS_COL).doc(p.uid).collection('games').doc(result.gameType);
    await db.runTransaction(async (tx) => {
      const snap = await tx.get(statRef);
      const prev = snap.exists ? (snap.data() as UserGameStatsDoc) : undefined;
      let nextElo = prev?.elo ?? 1000;
      if (result.scoringCategory === 'duel' && registered.length === 2) {
        const opp = registered.find((x) => x.uid !== p.uid);
        if (opp) {
          const myElo = duelElos.get(p.uid) ?? nextElo;
          const oppElo = duelElos.get(opp.uid) ?? 1000;
          const expected = 1 / (1 + Math.pow(10, (oppElo - myElo) / 400));
          const actual = p.won ? 1 : p.drew ? 0.5 : 0;
          nextElo = Math.round(nextElo + 32 * (actual - expected));
        }
      }
      const merged: UserGameStatsDoc = {
        uid: p.uid,
        gameType: result.gameType,
        played: (prev?.played ?? 0) + 1,
        wins: (prev?.wins ?? 0) + (p.won ? 1 : 0),
        podiums: (prev?.podiums ?? 0) + (p.rank <= 3 ? 1 : 0),
        losses: (prev?.losses ?? 0) + (!p.won && !p.drew ? 1 : 0),
        draws: (prev?.draws ?? 0) + (p.drew ? 1 : 0),
        elo: nextElo,
        bestScore:
          p.score !== undefined
            ? prev?.bestScore == null
              ? p.score
              : Math.max(prev.bestScore, p.score)
            : prev?.bestScore ?? null,
        bestTimeMs:
          p.timeMs !== undefined && p.timeMs > 0
            ? prev?.bestTimeMs == null
              ? p.timeMs
              : Math.min(prev.bestTimeMs, p.timeMs)
            : prev?.bestTimeMs ?? null,
        bestAttempts:
          p.attempts !== undefined && p.attempts > 0
            ? prev?.bestAttempts == null
              ? p.attempts
              : Math.min(prev.bestAttempts, p.attempts)
            : prev?.bestAttempts ?? null,
        avgAccuracy:
          p.accuracy !== undefined
            ? prev?.avgAccuracy == null
              ? p.accuracy
              : ((prev.avgAccuracy * (prev.played || 0)) + p.accuracy) / ((prev.played || 0) + 1)
            : prev?.avgAccuracy ?? null,
        updatedAtMs: nowMs,
      };
      tx.set(statRef, merged);
    });
  }

  await updateSeasonStats(seasonId, result, playerMeta, nowMs);
  await updateSeasonStats(ALL_TIME_SEASON_ID, result, playerMeta, nowMs);
}

export async function listSeasons(): Promise<SeasonSummaryDoc[]> {
  const currentId = getSeasonId(Date.now());
  const snap = await db.collection(SEASONS_COL).get();
  const byId = new Map<string, SeasonSummaryDoc>();
  for (const doc of snap.docs) {
    const data = doc.data() as SeasonSummaryDoc;
    byId.set(data.id, data);
  }
  if (!byId.has(currentId)) {
    byId.set(currentId, {
      id: currentId,
      label: formatSeasonLabel(currentId),
      isAllTime: false,
      totalMatches: 0,
      updatedAtMs: Date.now(),
      topStandings: [],
    });
  }
  if (!byId.has(ALL_TIME_SEASON_ID)) {
    byId.set(ALL_TIME_SEASON_ID, {
      id: ALL_TIME_SEASON_ID,
      label: formatSeasonLabel(ALL_TIME_SEASON_ID),
      isAllTime: true,
      totalMatches: 0,
      updatedAtMs: Date.now(),
      topStandings: [],
    });
  }

  return Array.from(byId.values()).sort((a, b) => {
    if (a.isAllTime) return 1;
    if (b.isAllTime) return -1;
    return b.id.localeCompare(a.id);
  });
}

export async function getSeasonDetail(seasonId: string): Promise<SeasonDetailResponse> {
  const seasonRef = db.collection(SEASONS_COL).doc(seasonId);
  const [seasonSnap, standingsSnap, gamesSnap] = await Promise.all([
    seasonRef.get(),
    seasonRef.collection(STANDINGS_SUBCOL).get(),
    seasonRef.collection(GAME_RANKINGS_SUBCOL).get(),
  ]);

  const season: SeasonSummaryDoc = seasonSnap.exists
    ? (seasonSnap.data() as SeasonSummaryDoc)
    : {
        id: seasonId,
        label: formatSeasonLabel(seasonId),
        isAllTime: seasonId === ALL_TIME_SEASON_ID,
        totalMatches: 0,
        updatedAtMs: Date.now(),
        topStandings: [],
      };

  const standings = standingsSnap.docs
    .map((d) => d.data() as SeasonStandingDoc)
    .sort(
      (a, b) =>
        b.medalPoints - a.medalPoints ||
        b.goldCount - a.goldCount ||
        b.silverCount - a.silverCount ||
        b.bronzeCount - a.bronzeCount
    );

  const gameRankings = gamesSnap.docs.map((d) => {
    const { rawByUser: _ignored, ...publicDoc } = d.data() as SeasonGameRankingDoc;
    return publicDoc;
  });

  return { season, standings, gameRankings };
}
