import { z } from 'zod';
import {
  TRIVIAL_CATEGORIES,
  TRIVIAL_CATEGORY_META,
  type TrivialCategory,
  type TrivialTeamId,
} from './board.js';

export const TRIVIAL_BUILTIN_CATEGORIES = ['mixed', ...TRIVIAL_CATEGORIES] as const;

export type TrivialBuiltinCategory = (typeof TRIVIAL_BUILTIN_CATEGORIES)[number];

export const TRIVIAL_CATEGORY_LABELS: Record<TrivialBuiltinCategory, string> = {
  mixed: 'Mixto (todas)',
  geografia: TRIVIAL_CATEGORY_META.geografia.label,
  entretenimiento: TRIVIAL_CATEGORY_META.entretenimiento.label,
  historia: TRIVIAL_CATEGORY_META.historia.label,
  arte_literatura: TRIVIAL_CATEGORY_META.arte_literatura.label,
  ciencia: TRIVIAL_CATEGORY_META.ciencia.label,
  deportes: TRIVIAL_CATEGORY_META.deportes.label,
};

function mapLegacyCategory(val: unknown): unknown {
  if (val === 'cultura') return 'arte_literatura';
  if (val === 'geografia_historia') return 'historia';
  return val;
}

export const TrivialConfigSchema = z.object({
  gameMode: z.enum(['board', 'quick_quiz']).default('board'),
  teamCount: z.number().int().min(2).max(4).default(2),
  packSource: z.enum(['builtin', 'custom']).default('builtin'),
  builtinCategory: z.preprocess(
    mapLegacyCategory,
    z.enum(TRIVIAL_BUILTIN_CATEGORIES)
  ).default('mixed'),
  customPackId: z.string().trim().min(1).max(64).nullable().optional().default(null),
  questionCount: z.number().int().min(3).max(20).default(10),
  secondsPerQuestion: z.number().int().min(10).max(60).default(25),
});

export type TrivialConfig = z.infer<typeof TrivialConfigSchema>;

export interface TrivialPlayerRoundResult {
  optionIndex: number | null;
  correct: boolean;
  pointsEarned: number;
  responseMs: number | null;
}

export interface TrivialBoardTeamState {
  id: TrivialTeamId;
  name: string;
  color: string;
  memberIds: string[];
  turnCursor: number;
  activePlayerUid: string | null;
  position: string;
  wedges: TrivialCategory[];
  correctCount: number;
  wrongCount: number;
}

export interface TrivialBoardPublicState {
  gameMode: 'board';
  phase: 'roll' | 'choose_destination' | 'choose_category' | 'question' | 'reveal' | 'finished';
  packTitle: string;
  teams: TrivialBoardTeamState[];
  activeTeamIndex: number;
  activeTeamId: TrivialTeamId;
  activePlayerUid: string | null;
  categoryChooserUid: string | null;
  categoryChooserTeamId: TrivialTeamId | null;
  isFinalQuestion: boolean;
  isWedgeAttempt: boolean;
  diceRoll: number | null;
  validDestinations: string[];
  currentCategory: TrivialCategory | null;
  question: {
    prompt: string;
    options: [string, string, string, string];
    category: TrivialCategory;
    categoryLabel: string;
  } | null;
  questionStartedAtMs: number;
  deadlineAtMs: number | null;
  reveal: {
    correctIndex: number;
    selectedOptionIndex: number | null;
    correct: boolean;
    explanation: string | null;
    wedgeAwarded: TrivialCategory | null;
    wonGame: boolean;
    nextActionLabel: string;
  } | null;
  lastBanner: string | null;
  turnNumber: number;
  winnerTeamId: TrivialTeamId | null;
}

export interface TrivialQuickQuizPublicState {
  gameMode: 'quick_quiz';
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

export type TrivialPublicState = TrivialBoardPublicState | TrivialQuickQuizPublicState;

export interface TrivialPlayerSecret {
  selectedOptionIndex: number | null;
}

export const TrivialMoveSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('roll_dice'),
  }),
  z.object({
    type: z.literal('choose_destination'),
    spaceId: z.string().trim().min(1).max(32),
  }),
  z.object({
    type: z.literal('choose_category'),
    category: z.enum(TRIVIAL_CATEGORIES),
  }),
  z.object({
    type: z.literal('submit_answer'),
    optionIndex: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  }),
  z.object({
    type: z.literal('continue_turn'),
  }),
  z.object({
    type: z.literal('next_question'),
  }),
]);

export type TrivialMove = z.infer<typeof TrivialMoveSchema>;
