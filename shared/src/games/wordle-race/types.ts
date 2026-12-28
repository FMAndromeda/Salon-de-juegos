import { z } from 'zod';
import type { WordleTileStatus } from './evaluator.js';

export const WordleRaceConfigSchema = z.object({
  maxAttempts: z.number().int().min(4).max(8).default(6),
  strictDictionary: z.boolean().default(true),
  dailySeedMode: z.boolean().default(false),
});

export type WordleRaceConfig = z.infer<typeof WordleRaceConfigSchema>;

export interface WordleGuessEntry {
  word: string;
  statuses: WordleTileStatus[];
}

export interface WordlePlayerProgress {
  attemptsUsed: number;
  solved: boolean;
  failed: boolean;
  finishedAtMs: number | null;
  elapsedMs: number | null;
  rows: WordleTileStatus[][];
}

export interface WordleRacePublicState {
  phase: 'playing' | 'finished';
  startedAtMs: number;
  maxAttempts: number;
  strictDictionary: boolean;
  dailyLabel: string | null;
  progress: Record<string, WordlePlayerProgress>;
  revealedWord: string | null;
}

export interface WordleRacePlayerSecret {
  guesses: WordleGuessEntry[];
}

export const WordleRaceMoveSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('submit_guess'),
    word: z.string().trim().min(1).max(16),
  }),
  z.object({
    type: z.literal('give_up'),
  }),
]);

export type WordleRaceMove = z.infer<typeof WordleRaceMoveSchema>;
