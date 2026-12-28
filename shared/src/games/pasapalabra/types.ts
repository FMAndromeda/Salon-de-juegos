import { z } from 'zod';

export const PASAPALABRA_BUILTIN_ROSCOS = [
  'random',
  'clasico-1',
  'clasico-2',
  'cultura-3',
] as const;

export type PasapalabraBuiltinRosco = (typeof PASAPALABRA_BUILTIN_ROSCOS)[number];

export const PASAPALABRA_ROSCO_LABELS: Record<PasapalabraBuiltinRosco, string> = {
  random: 'Rosco aleatorio',
  'clasico-1': 'Rosco Clásico I',
  'clasico-2': 'Rosco Clásico II',
  'cultura-3': 'Rosco Cultura Pop',
};

export type RoscoLetterStatus = 'pending' | 'passed' | 'correct' | 'wrong';

export const PasapalabraConfigSchema = z.object({
  controlMode: z.enum(['auto', 'presenter']).default('auto'),
  packSource: z.enum(['builtin', 'custom']).default('builtin'),
  builtinRoscoId: z.enum(PASAPALABRA_BUILTIN_ROSCOS).default('random'),
  customPackId: z.string().trim().min(1).max(64).nullable().optional().default(null),
  secondsPerPlayer: z.number().int().min(60).max(300).default(150),
});

export type PasapalabraConfig = z.infer<typeof PasapalabraConfigSchema>;

export interface PasapalabraLetterMeta {
  letter: string;
  mode: 'starts_with' | 'contains';
}

export interface PasapalabraContestantState {
  correctCount: number;
  wrongCount: number;
  remainingMs: number;
  turnStartedAtMs: number | null;
  deadlineAtMs: number | null;
  finished: boolean;
  currentLetterIndex: number;
  statuses: RoscoLetterStatus[];
}

export interface PasapalabraPublicState {
  phase: 'playing' | 'finished';
  controlMode: 'auto' | 'presenter';
  packTitle: string;
  presenterUid: string | null;
  contestantIds: string[];
  activeContestantUid: string | null;
  letters: PasapalabraLetterMeta[];
  activeLetterIndex: number;
  currentClue: {
    letter: string;
    mode: 'starts_with' | 'contains';
    clue: string;
  } | null;
  sharedStatuses: Array<{
    status: RoscoLetterStatus;
    answeredByUid: string | null;
  }>;
  contestants: Record<string, PasapalabraContestantState>;
  lastAction: {
    uid: string;
    letter: string;
    outcome: 'correct' | 'wrong' | 'passed' | 'timeout';
    answerRevealed?: string;
    atMs: number;
  } | null;
  revealedAnswers: Array<{ letter: string; answer: string }> | null;
}

export interface PasapalabraPlayerSecret {
  role: 'presenter' | 'contestant';
  currentEntry: {
    letter: string;
    mode: 'starts_with' | 'contains';
    clue: string;
    answer?: string;
    aliases?: string[];
  } | null;
  allEntries?: Array<{
    letter: string;
    mode: 'starts_with' | 'contains';
    clue: string;
    answer: string;
  }>;
  lastFeedback?: {
    letter: string;
    outcome: 'correct' | 'wrong' | 'passed';
    answerRevealed?: string;
    atMs: number;
  } | null;
}

export const PasapalabraMoveSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('submit_answer'),
    answer: z.string().trim().min(1, 'Escribe una palabra.').max(60),
  }),
  z.object({
    type: z.literal('pass_letter'),
  }),
  z.object({
    type: z.literal('finish_early'),
  }),
  z.object({
    type: z.literal('judge_correct'),
  }),
  z.object({
    type: z.literal('judge_wrong'),
  }),
  z.object({
    type: z.literal('judge_pass'),
  }),
]);

export type PasapalabraMove = z.infer<typeof PasapalabraMoveSchema>;
