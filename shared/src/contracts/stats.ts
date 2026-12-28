import type { GameType } from './game.js';

/** Reservado para Fase 2: estadísticas crudas por usuario (Google) y juego */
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
  avgAccuracy: number | null;
  updatedAtMs: number;
}

/** Reservado para Fase 2: Copa del Salón mensual (5 / 3 / 1 pts por puesto) */
export interface SeasonStandingDoc {
  seasonId: string;
  uid: string;
  displayName: string;
  medalPoints: number;
  goldCount: number;
  silverCount: number;
  bronzeCount: number;
  updatedAtMs: number;
}

/** Reservado para Fase 3: Muro de Récords Grupales para cooperativos */
export interface GroupRecordDoc {
  gameType: GameType;
  bestTimeMs: number | null;
  bestCompletionPct: number;
  longestStreak: number;
  perfectClears: number;
  badges: string[];
  updatedAtMs: number;
}
