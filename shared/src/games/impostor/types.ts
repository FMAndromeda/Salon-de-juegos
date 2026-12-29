import { z } from 'zod';

export const IMPOSTOR_CATEGORIES = [
  'random',
  'lugares',
  'comida',
  'profesiones',
  'cine_series',
  'objetos',
  'animales',
  'deportes',
] as const;

export type ImpostorCategory = (typeof IMPOSTOR_CATEGORIES)[number];

export const IMPOSTOR_CATEGORY_LABELS: Record<ImpostorCategory, string> = {
  random: 'Aleatoria',
  lugares: 'Lugares',
  comida: 'Comida',
  profesiones: 'Profesiones',
  cine_series: 'Cine y series',
  objetos: 'Objetos',
  animales: 'Animales',
  deportes: 'Deportes',
};

export const ImpostorConfigSchema = z.object({
  category: z.enum(IMPOSTOR_CATEGORIES).default('random'),
  packSource: z.enum(['builtin', 'custom']).default('builtin'),
  customPackId: z.string().trim().min(1).max(64).nullable().optional().default(null),
  clueMode: z.enum(['voice', 'text']).default('voice'),
  impostorCount: z.union([z.literal(1), z.literal(2)]).default(1),
  showCategoryToImpostor: z.boolean().default(true),
  allowLastChanceGuess: z.boolean().default(true),
  eliminationMode: z.enum(['multi_round', 'single_vote']).default('multi_round'),
});

export type ImpostorConfig = z.infer<typeof ImpostorConfigSchema>;

export interface ImpostorClue {
  round: number;
  uid: string;
  text: string;
  submittedAtMs: number;
}

export interface ImpostorVoteSummary {
  round: number;
  eliminatedUid: string | null;
  wasImpostor: boolean;
  isTie: boolean;
  skipped: boolean;
  /** Mapa votante -> elegido o 'skip' (revelado al cerrarse la votación) */
  votes: Record<string, string>;
  tally: Record<string, number>;
}

export interface ImpostorPublicState {
  phase: 'clues' | 'voting' | 'last_chance' | 'finished';
  round: number;
  clueMode: 'voice' | 'text';
  impostorCount: number;
  showCategoryToImpostor: boolean;
  allowLastChanceGuess: boolean;
  eliminationMode: 'multi_round' | 'single_vote';
  turnOrder: string[];
  currentTurnIndex: number;
  aliveIds: string[];
  eliminatedIds: string[];
  clues: ImpostorClue[];
  votedIds: string[];
  lastVoteResult: ImpostorVoteSummary | null;
  lastChanceImpostorUid: string | null;
  categoryLabel: string | null;
  revealedWord: string | null;
  revealedImpostorIds: string[];
  lastChanceGuess: { guess: string; correct: boolean } | null;
}

export interface ImpostorPlayerSecret {
  role: 'crew' | 'impostor';
  word: string | null;
  categoryLabel: string | null;
}

export const ImpostorMoveSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('submit_clue'),
    text: z.string().trim().min(1, 'Escribe una pista.').max(60, 'Máximo 60 caracteres.'),
  }),
  z.object({
    type: z.literal('advance_turn'),
  }),
  z.object({
    type: z.literal('start_voting'),
  }),
  z.object({
    type: z.literal('cast_vote'),
    targetUid: z.string().trim().min(1).max(128),
  }),
  z.object({
    type: z.literal('impostor_guess'),
    guess: z.string().trim().min(1, 'Escribe tu respuesta.').max(80, 'Máximo 80 caracteres.'),
  }),
  z.object({
    type: z.literal('skip_last_chance'),
  }),
]);

export type ImpostorMove = z.infer<typeof ImpostorMoveSchema>;
