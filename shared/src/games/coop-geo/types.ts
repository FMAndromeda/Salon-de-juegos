import { z } from 'zod';
import type { CoopGeoRegion } from './countries.js';

export const CoopGeoConfigSchema = z.object({
  region: z
    .enum(['world', 'europe', 'americas', 'asia_oceania', 'africa'])
    .default('world'),
  mode: z.enum(['countries', 'capitals', 'flags']).default('countries'),
  itemCount: z.union([z.literal(12), z.literal(18), z.literal(25)]).default(12),
  lives: z.union([z.literal(3), z.literal(5), z.literal(7)]).default(5),
  timeLimitSec: z
    .union([z.literal(0), z.literal(300), z.literal(480), z.literal(720)])
    .default(480),
  distributionMode: z.enum(['shared', 'asymmetric_lots']).default('shared'),
});

export type CoopGeoConfig = z.infer<typeof CoopGeoConfigSchema>;

export interface CoopGeoTargetView {
  label: string;
  hint: string | null;
  flag: string | null;
}

export interface CoopGeoSolvedItem {
  iso2: string;
  name: string;
  capital: string;
  flag: string;
  solvedBy: string;
  color: string;
  atMs: number;
}

export interface CoopGeoFeedback {
  uid: string;
  correct: boolean;
  clickedIso2: string;
  clickedName: string;
  atMs: number;
}

export interface CoopGeoPublicState {
  phase: 'playing' | 'finished';
  region: CoopGeoRegion;
  mode: 'countries' | 'capitals' | 'flags';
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
  /** En modo shared, el objetivo actual visible para todo el equipo */
  currentTarget: CoopGeoTargetView | null;
  /** En modo asymmetric_lots, cuántos objetivos pendientes le quedan a cada jugador */
  pendingByPlayer: Record<string, number>;
  solved: Record<string, CoopGeoSolvedItem>;
  lastFeedback: CoopGeoFeedback | null;
  perfectClear: boolean;
  finishReason: string | null;
}

export interface CoopGeoPlayerSecret {
  /** En modo asymmetric_lots, tu objetivo actual y la cola de países que debes encontrar */
  currentTarget: CoopGeoTargetView | null;
  remainingQueue: CoopGeoTargetView[];
}

export const CoopGeoMoveSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('select_country'),
    iso2: z.string().regex(/^[A-Z]{2}$/, 'Código de país no válido.'),
  }),
]);

export type CoopGeoMove = z.infer<typeof CoopGeoMoveSchema>;
