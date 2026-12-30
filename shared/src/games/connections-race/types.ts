import { z } from 'zod';

export type ConnectionsDifficulty = 0 | 1 | 2 | 3;

export const CONNECTIONS_DIFFICULTY_META: Record<
  ConnectionsDifficulty,
  { label: string; bg: string; text: string; dot: string }
> = {
  0: { label: 'Fácil', bg: '#f9df6d', text: '#1c1917', dot: '#eab308' },
  1: { label: 'Media', bg: '#a0c35a', text: '#1c1917', dot: '#65a30d' },
  2: { label: 'Difícil', bg: '#b0c4ef', text: '#1c1917', dot: '#3b82f6' },
  3: { label: 'Experta', bg: '#ba81c5', text: '#1c1917', dot: '#9333ea' },
};

export const ConnectionsRaceConfigSchema = z.object({
  dailySeedMode: z.boolean().default(false),
  maxMistakes: z.union([z.literal(4), z.literal(6)]).default(4),
  timeLimitSec: z
    .union([z.literal(0), z.literal(180), z.literal(300), z.literal(480)])
    .default(300),
});

export type ConnectionsRaceConfig = z.infer<typeof ConnectionsRaceConfigSchema>;

export interface ConnectionsGroup {
  id: string;
  title: string;
  difficulty: ConnectionsDifficulty;
  items: [string, string, string, string];
}

export interface ConnectionsPlayerProgress {
  uid: string;
  solvedDifficulties: ConnectionsDifficulty[];
  solvedCount: number;
  mistakes: number;
  finished: boolean;
  won: boolean;
  elapsedMs: number | null;
  score: number;
}

export interface ConnectionsRacePublicState {
  phase: 'playing' | 'finished';
  tiles: string[];
  dailyLabel: string | null;
  maxMistakes: number;
  startedAtMs: number;
  deadlineAtMs: number | null;
  playerOrder: string[];
  progress: Record<string, ConnectionsPlayerProgress>;
  revealedGroups: ConnectionsGroup[] | null;
}

export type ConnectionsHint = 'solved' | 'one_away' | 'wrong' | 'duplicate';

export interface ConnectionsRacePlayerSecret {
  solvedGroups: ConnectionsGroup[];
  mistakes: number;
  pastGuesses: string[][];
  lastHint: ConnectionsHint | null;
  finished: boolean;
}

export const ConnectionsRaceMoveSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('submit_group'),
    words: z.tuple([
      z.string().trim().min(1).max(64),
      z.string().trim().min(1).max(64),
      z.string().trim().min(1).max(64),
      z.string().trim().min(1).max(64),
    ]),
  }),
  z.object({
    type: z.literal('give_up'),
  }),
]);

export type ConnectionsRaceMove = z.infer<typeof ConnectionsRaceMoveSchema>;
