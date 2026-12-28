import { z } from 'zod';
import type { SudokuDifficulty } from './generator.js';

export const SUDOKU_DIFFICULTY_LABELS: Record<SudokuDifficulty, string> = {
  easy: 'Fácil',
  medium: 'Media',
  hard: 'Difícil',
};

export const SudokuRaceConfigSchema = z.object({
  difficulty: z.enum(['easy', 'medium', 'hard']).default('easy'),
  dailySeedMode: z.boolean().default(false),
  showConflicts: z.boolean().default(true),
});

export type SudokuRaceConfig = z.infer<typeof SudokuRaceConfigSchema>;

export interface SudokuPlayerProgress {
  filledCount: number;
  progressPct: number;
  mistakes: number;
  solved: boolean;
  gaveUp: boolean;
  finishedAtMs: number | null;
  elapsedMs: number | null;
}

export interface SudokuRacePublicState {
  phase: 'playing' | 'finished';
  seed: number;
  difficulty: SudokuDifficulty;
  dailyLabel: string | null;
  puzzle: string;
  totalBlanks: number;
  showConflicts: boolean;
  startedAtMs: number;
  progress: Record<string, SudokuPlayerProgress>;
}

export interface SudokuRacePlayerSecret {
  savedBoard: string;
}

export const SudokuRaceMoveSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('report_progress'),
    board: z.string().regex(/^[0-9]{81}$/, 'Tablero inválido.'),
  }),
  z.object({
    type: z.literal('submit_solution'),
    board: z.string().regex(/^[0-9]{81}$/, 'Tablero inválido.'),
  }),
  z.object({
    type: z.literal('give_up'),
  }),
]);

export type SudokuRaceMove = z.infer<typeof SudokuRaceMoveSchema>;
