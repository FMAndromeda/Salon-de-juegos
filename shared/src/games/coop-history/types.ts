import { z } from 'zod';

export const COOP_HISTORY_PACKS = ['all', 'universal', 'spain_europe', 'science_art'] as const;
export type CoopHistoryPack = (typeof COOP_HISTORY_PACKS)[number];

export const COOP_HISTORY_PACK_LABELS: Record<CoopHistoryPack, string> = {
  all: 'Todos los temas',
  universal: 'Historia universal',
  spain_europe: 'España y Europa',
  science_art: 'Ciencia y arte',
};

export const CoopHistoryConfigSchema = z.object({
  pack: z.enum(COOP_HISTORY_PACKS).default('all'),
  mode: z.enum(['timeline', 'match_dates']).default('timeline'),
  itemCount: z.union([z.literal(10), z.literal(15), z.literal(20)]).default(10),
  lives: z.union([z.literal(3), z.literal(5), z.literal(7)]).default(5),
  timeLimitSec: z
    .union([z.literal(0), z.literal(300), z.literal(480), z.literal(720)])
    .default(480),
  distributionMode: z.enum(['shared', 'asymmetric_lots']).default('shared'),
});

export type CoopHistoryConfig = z.infer<typeof CoopHistoryConfigSchema>;

export interface CoopHistoryCardView {
  id: string;
  title: string;
  hint: string;
}

export interface CoopHistoryTimelineEntry {
  id: string;
  title: string;
  year: number;
  yearLabel: string;
  placedBy: string | null;
  color: string | null;
}

export interface CoopHistoryFeedback {
  uid: string;
  correct: boolean;
  message: string;
  atMs: number;
}

export interface CoopHistoryPublicState {
  phase: 'playing' | 'finished';
  mode: 'timeline' | 'match_dates';
  pack: CoopHistoryPack;
  distributionMode: 'shared' | 'asymmetric_lots';
  totalCount: number;
  solvedCount: number;
  lives: number;
  maxLives: number;
  streak: number;
  score: number;
  startedAtMs: number;
  deadlineAtMs: number | null;
  playerOrder: string[];
  colors: Record<string, string>;
  countsByPlayer: Record<string, number>;
  /** Modo timeline: hitos ya revelados en orden cronológico */
  timeline: CoopHistoryTimelineEntry[];
  /** Modo timeline + shared: carta pendiente */
  activeTimelineCard: CoopHistoryCardView | null;
  /** Modo match_dates: lote actual */
  batchNumber: number;
  totalBatches: number;
  batchCards: CoopHistoryCardView[];
  batchYearLabels: string[];
  solvedBatchPairs: Record<string, { yearLabel: string; solvedBy: string; color: string }>;
  pendingByPlayer: Record<string, number>;
  lastFeedback: CoopHistoryFeedback | null;
  perfectClear: boolean;
  finishReason: string | null;
}

export interface CoopHistoryPlayerSecret {
  /** En asymmetric_lots, tus cartas privadas sin año */
  hand: CoopHistoryCardView[];
}

export const CoopHistoryMoveSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('place_on_timeline'),
    eventId: z.string().trim().min(1).max(40),
    insertIndex: z.number().int().min(0).max(50),
  }),
  z.object({
    type: z.literal('match_date'),
    eventId: z.string().trim().min(1).max(40),
    yearLabel: z.string().trim().min(1).max(20),
  }),
]);

export type CoopHistoryMove = z.infer<typeof CoopHistoryMoveSchema>;
