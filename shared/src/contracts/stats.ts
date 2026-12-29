import type { GameType, ScoringCategory } from './game.js';

export interface RawGameStat {
  uid: string;
  displayName: string;
  photoURL: string | null;
  gameType: GameType;
  scoringCategory: Exclude<ScoringCategory, 'cooperative'>;
  played: number;
  wins: number;
  podiums: number;
  losses: number;
  draws: number;
  elo: number;
  rankSum: number;
  bestScore: number | null;
  bestTimeMs: number | null;
  bestAttempts: number | null;
  accuracySum: number;
  accuracyCount: number;
  updatedAtMs: number;
}

export interface GameRankingRow {
  uid: string;
  displayName: string;
  photoURL: string | null;
  rank: number;
  provisional: boolean;
  played: number;
  wins: number;
  podiums: number;
  winRate: number;
  avgRank: number;
  elo: number;
  bestScore: number | null;
  bestTimeMs: number | null;
  bestAttempts: number | null;
  avgAccuracy: number | null;
  metricLabel: string;
}

export interface SeasonGameRankingDoc {
  seasonId: string;
  gameType: GameType;
  scoringCategory: Exclude<ScoringCategory, 'cooperative'>;
  minMatchesForRank: number;
  updatedAtMs: number;
  rawByUser: Record<string, RawGameStat>;
  rankings: GameRankingRow[];
}

export interface MedalBreakdownEntry {
  gameType: GameType;
  rank: number;
  points: number;
}

/** Copa del Salón mensual e histórica (5 / 3 / 1 pts por puesto en cada juego) */
export interface SeasonStandingDoc {
  seasonId: string;
  uid: string;
  displayName: string;
  photoURL: string | null;
  medalPoints: number;
  goldCount: number;
  silverCount: number;
  bronzeCount: number;
  gamesRanked: number;
  breakdown: MedalBreakdownEntry[];
  updatedAtMs: number;
}

export interface SeasonSummaryDoc {
  id: string;
  label: string;
  isAllTime: boolean;
  totalMatches: number;
  updatedAtMs: number;
  topStandings: SeasonStandingDoc[];
}

/** Estadísticas crudas globales por usuario (Google) y juego */
export interface UserGameStatsDoc {
  uid: string;
  gameType: GameType;
  played: number;
  wins: number;
  podiums: number;
  losses: number;
  draws: number;
  elo: number;
  bestScore: number | null;
  bestTimeMs: number | null;
  bestAttempts: number | null;
  avgAccuracy: number | null;
  updatedAtMs: number;
}

export interface GroupRecordRun {
  matchId: string;
  roomCode: string;
  completedPct: number;
  perfectClear: boolean;
  durationMs: number;
  score: number;
  livesRemaining: number | null;
  participantNames: string[];
  finishedAtMs: number;
}

/** Muro de Récords Grupales para juegos cooperativos (Geografía, Historia, Cine) */
export interface GroupRecordDoc {
  gameType: GameType;
  totalRuns: number;
  bestTimeMs: number | null;
  bestCompletionPct: number;
  bestScore: number;
  currentStreak: number;
  longestStreak: number;
  perfectClears: number;
  badges: string[];
  topRuns: GroupRecordRun[];
  updatedAtMs: number;
}

export type SeasonGameRankingPublic = Omit<SeasonGameRankingDoc, 'rawByUser'>;

export interface SeasonDetailResponse {
  season: SeasonSummaryDoc;
  standings: SeasonStandingDoc[];
  gameRankings: SeasonGameRankingPublic[];
}
