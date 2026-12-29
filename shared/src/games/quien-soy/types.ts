import { z } from 'zod';

export const QUIEN_SOY_CATEGORIES = [
  'random',
  'personajes',
  'ficcion',
  'animales',
  'objetos',
  'lugares',
  'cifras',
] as const;

export type QuienSoyCategory = (typeof QUIEN_SOY_CATEGORIES)[number];

export const QUIEN_SOY_CATEGORY_LABELS: Record<QuienSoyCategory, string> = {
  random: 'Aleatoria',
  personajes: 'Personajes reales',
  ficcion: 'Ficción y cultura pop',
  animales: 'Animales',
  objetos: 'Objetos',
  lugares: 'Lugares',
  cifras: 'Cifras y años',
};

export const QuienSoyConfigSchema = z.object({
  assignmentMode: z.enum(['deck', 'manual_postit']).default('deck'),
  category: z.enum(QUIEN_SOY_CATEGORIES).default('random'),
  packSource: z.enum(['builtin', 'custom']).default('builtin'),
  customPackId: z.string().trim().min(1).max(64).nullable().optional().default(null),
  finishMode: z.enum(['full_podium', 'first_winner']).default('full_podium'),
  allowTextGuess: z.boolean().default(true),
});

export type QuienSoyConfig = z.infer<typeof QuienSoyConfigSchema>;

export interface QuienSoyIdentityCard {
  label: string;
  categoryLabel: string | null;
}

export interface QuienSoySolvedEntry {
  uid: string;
  rank: number;
  identity: string;
  categoryLabel: string | null;
  attempts: number;
  solvedAtMs: number;
}

export interface QuienSoyPendingGuess {
  targetUid: string;
  spokenGuess: string | null;
  approvals: string[];
  rejections: string[];
  requestedAtMs: number;
}

export interface QuienSoyPublicState {
  phase: 'assigning' | 'playing' | 'finished';
  assignmentMode: 'deck' | 'manual_postit';
  finishMode: 'full_podium' | 'first_winner';
  allowTextGuess: boolean;
  turnOrder: string[];
  currentTurnIndex: number;
  submittedAssignerIds: string[];
  totalPlayers: number;
  solvedOrder: QuienSoySolvedEntry[];
  pendingGuess: QuienSoyPendingGuess | null;
  /** Solo contiene jugadores que ya acertaron, o a todos cuando phase === 'finished' */
  revealedIdentities: Record<string, QuienSoyIdentityCard>;
  attemptCounts: Record<string, number>;
  lastFeedback: {
    uid: string;
    guess: string | null;
    correct: boolean;
    source: 'text' | 'voice';
    atMs: number;
  } | null;
}

export interface QuienSoyPlayerSecret {
  phase: 'assigning' | 'playing' | 'finished';
  /** Solo en modo manual_postit: a qué compañero debes escribirle el papel */
  assignTargetUid: string | null;
  hasSubmittedAssignment: boolean;
  /** Asimetría invertida: contiene las tarjetas de todos los demás, NUNCA la propia */
  othersIdentities: Record<string, QuienSoyIdentityCard>;
}

export const QuienSoyMoveSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('assign_identity'),
    label: z
      .string()
      .trim()
      .min(1, 'Escribe una palabra, personaje o cifra.')
      .max(60, 'Máximo 60 caracteres.'),
    categoryHint: z.string().trim().max(32).optional(),
  }),
  z.object({
    type: z.literal('pass_turn'),
  }),
  z.object({
    type: z.literal('request_guess_check'),
    spokenGuess: z.string().trim().max(80).optional(),
  }),
  z.object({
    type: z.literal('confirm_guess'),
    correct: z.boolean(),
  }),
  z.object({
    type: z.literal('cancel_guess_check'),
  }),
  z.object({
    type: z.literal('submit_text_guess'),
    guess: z.string().trim().min(1, 'Escribe tu intento.').max(80, 'Máximo 80 caracteres.'),
  }),
]);

export type QuienSoyMove = z.infer<typeof QuienSoyMoveSchema>;
