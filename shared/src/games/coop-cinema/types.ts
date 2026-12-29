import { z } from 'zod';

export const COOP_CINEMA_PACKS = [
  'all',
  'classics_oscar',
  'scifi_fantasy',
  'spanish_euro',
  'soundtracks',
] as const;
export type CoopCinemaPack = (typeof COOP_CINEMA_PACKS)[number];

export const COOP_CINEMA_PACK_LABELS: Record<CoopCinemaPack, string> = {
  all: 'Todo el catálogo',
  classics_oscar: 'Clásicos y Óscar',
  scifi_fantasy: 'Ciencia ficción y fantasía',
  spanish_euro: 'Cine español y europeo',
  soundtracks: 'Grandes bandas sonoras',
};

export const CoopCinemaConfigSchema = z.object({
  pack: z.enum(COOP_CINEMA_PACKS).default('all'),
  challengeType: z.enum(['director', 'soundtrack', 'mixed']).default('mixed'),
  itemCount: z.union([z.literal(10), z.literal(15), z.literal(20)]).default(10),
  lives: z.union([z.literal(3), z.literal(5), z.literal(7)]).default(5),
  timeLimitSec: z
    .union([z.literal(0), z.literal(300), z.literal(480), z.literal(720)])
    .default(480),
  distributionMode: z.enum(['shared', 'asymmetric_lots']).default('shared'),
});

export type CoopCinemaConfig = z.infer<typeof CoopCinemaConfigSchema>;

export interface CoopCinemaMovieCard {
  id: string;
  title: string;
  year: number;
  kindLabel: 'Dirección' | 'Banda sonora';
  hint: string;
}

export interface CoopCinemaAnswerOption {
  id: string;
  label: string;
}

export interface CoopCinemaFeedback {
  uid: string;
  correct: boolean;
  message: string;
  atMs: number;
}

export interface CoopCinemaPublicState {
  phase: 'playing' | 'finished';
  pack: CoopCinemaPack;
  challengeType: 'director' | 'soundtrack' | 'mixed';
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
  batchNumber: number;
  totalBatches: number;
  batchMovies: CoopCinemaMovieCard[];
  batchAnswers: CoopCinemaAnswerOption[];
  solvedPairs: Record<string, { answerId: string; answerLabel: string; solvedBy: string; color: string }>;
  pendingByPlayer: Record<string, number>;
  lastFeedback: CoopCinemaFeedback | null;
  perfectClear: boolean;
  finishReason: string | null;
}

export interface CoopCinemaPlayerSecret {
  hand: CoopCinemaMovieCard[];
}

export const CoopCinemaMoveSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('pair_items'),
    movieId: z.string().trim().min(1).max(40),
    answerId: z.string().trim().min(1).max(40),
  }),
]);

export type CoopCinemaMove = z.infer<typeof CoopCinemaMoveSchema>;
