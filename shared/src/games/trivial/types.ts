import { z } from 'zod';

export const TRIVIAL_BUILTIN_CATEGORIES = [
  'mixed',
  'cultura',
  'entretenimiento',
  'ciencia',
  'geografia_historia',
] as const;

export type TrivialBuiltinCategory = (typeof TRIVIAL_BUILTIN_CATEGORIES)[number];

export const TRIVIAL_CATEGORY_LABELS: Record<TrivialBuiltinCategory, string> = {
  mixed: 'Mixto (todas)',
  cultura: 'Cultura general',
  entretenimiento: 'Cine, música y series',
  ciencia: 'Ciencia y tecnología',
  geografia_historia: 'Geografía e historia',
};

export const TrivialConfigSchema = z.object({
  packSource: z.enum(['builtin', 'custom']).default('builtin'),
  builtinCategory: z.enum(TRIVIAL_BUILTIN_CATEGORIES).default('mixed'),
  customPackId: z.string().trim().min(1).max(64).nullable().optional().default(null),
  questionCount: z.number().int().min(3).max(20).default(10),
  secondsPerQuestion: z.number().int().min(10).max(60).default(20),
});

export type TrivialConfig = z.infer<typeof TrivialConfigSchema>;

export interface TrivialPlayerRoundResult {
  optionIndex: number | null;
  correct: boolean;
  pointsEarned: number;
  responseMs: number | null;
}

export interface TrivialPublicState {
  phase: 'question' | 'reveal' | 'finished';
  packTitle: string;
  currentIndex: number;
  totalQuestions: number;
  question: {
    prompt: string;
    options: [string, string, string, string];
    category: string | null;
  } | null;
  questionStartedAtMs: number;
  deadlineAtMs: number | null;
  answeredIds: string[];
  scores: Record<string, number>;
  streaks: Record<string, number>;
  correctCounts: Record<string, number>;
  reveal: {
    correctIndex: number;
    explanation: string | null;
    playerResults: Record<string, TrivialPlayerRoundResult>;
  } | null;
}

export interface TrivialPlayerSecret {
  selectedOptionIndex: number | null;
}

export const TrivialMoveSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('submit_answer'),
    optionIndex: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  }),
  z.object({
    type: z.literal('next_question'),
  }),
]);

export type TrivialMove = z.infer<typeof TrivialMoveSchema>;
