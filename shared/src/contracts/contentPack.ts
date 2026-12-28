import { z } from 'zod';
import type { GameType } from './game.js';

export const PACK_GAME_TYPES = ['trivial', 'pasapalabra', 'impostor', 'quien-soy'] as const;
export type PackGameType = (typeof PACK_GAME_TYPES)[number];

export interface ContentPackItem {
  id: string;
  prompt: string;
  answer?: string;
  aliases?: string[];
  category?: string;
  difficulty?: 1 | 2 | 3;
  metadata?: Record<string, unknown>;
}

export const TrivialQuestionSchema = z.object({
  id: z.string().trim().max(64).optional(),
  prompt: z.string().trim().min(5, 'La pregunta es demasiado corta.').max(240, 'Máximo 240 caracteres.'),
  options: z.tuple([
    z.string().trim().min(1, 'Completa las 4 opciones.').max(100),
    z.string().trim().min(1, 'Completa las 4 opciones.').max(100),
    z.string().trim().min(1, 'Completa las 4 opciones.').max(100),
    z.string().trim().min(1, 'Completa las 4 opciones.').max(100),
  ]),
  correctIndex: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  category: z.string().trim().max(40).optional(),
  explanation: z.string().trim().max(240).optional(),
});

export type TrivialQuestion = z.infer<typeof TrivialQuestionSchema>;

export const PasapalabraEntrySchema = z.object({
  letter: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-ZÑ]$/, 'Cada letra debe ser un único carácter A-Z o Ñ.'),
  mode: z.enum(['starts_with', 'contains']).default('starts_with'),
  clue: z.string().trim().min(5, 'La definición es demasiado corta.').max(240, 'Máximo 240 caracteres.'),
  answer: z.string().trim().min(1, 'Escribe la respuesta.').max(60, 'Máximo 60 caracteres.'),
  aliases: z.array(z.string().trim().min(1).max(60)).max(6).optional(),
});

export type PasapalabraEntry = z.infer<typeof PasapalabraEntrySchema>;

export const WordListItemSchema = z.object({
  word: z.string().trim().min(1).max(60),
  aliases: z.array(z.string().trim().min(1).max(60)).max(6).optional(),
  category: z.string().trim().max(40).optional(),
});

export type WordListItem = z.infer<typeof WordListItemSchema>;

const PackMetaFields = {
  title: z.string().trim().min(3, 'El título debe tener al menos 3 caracteres.').max(80, 'Máximo 80 caracteres.'),
  description: z.string().trim().max(240, 'Máximo 240 caracteres.').optional().default(''),
};

export const ContentPackInputSchema = z.discriminatedUnion('gameType', [
  z.object({
    gameType: z.literal('trivial'),
    ...PackMetaFields,
    items: z
      .array(TrivialQuestionSchema)
      .min(3, 'Añade al menos 3 preguntas para Trivial.')
      .max(50, 'Máximo 50 preguntas por banco.'),
  }),
  z.object({
    gameType: z.literal('pasapalabra'),
    ...PackMetaFields,
    items: z
      .array(PasapalabraEntrySchema)
      .min(10, 'Añade al menos 10 letras para Pasapalabra.')
      .max(27, 'Máximo 27 letras por rosco.')
      .refine(
        (items) => new Set(items.map((i) => i.letter)).size === items.length,
        'No puede haber letras repetidas en el rosco.'
      ),
  }),
  z.object({
    gameType: z.literal('impostor'),
    ...PackMetaFields,
    items: z
      .array(WordListItemSchema)
      .min(6, 'Añade al menos 6 palabras.')
      .max(100, 'Máximo 100 palabras.'),
  }),
  z.object({
    gameType: z.literal('quien-soy'),
    ...PackMetaFields,
    items: z
      .array(WordListItemSchema)
      .min(6, 'Añade al menos 6 tarjetas.')
      .max(100, 'Máximo 100 tarjetas.'),
  }),
]);

export type ContentPackInput = z.infer<typeof ContentPackInputSchema>;

export interface ContentPack {
  id: string;
  gameType: GameType;
  title: string;
  description: string;
  authorUid: string;
  authorName: string;
  visibility: 'public' | 'private';
  items: ContentPackItem[];
  itemCount: number;
  updatedAtMs: number;
}

export interface ContentPackSummary {
  id: string;
  gameType: PackGameType;
  title: string;
  description: string;
  authorUid: string;
  authorName: string;
  itemCount: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ContentPackDoc extends ContentPackSummary {
  items: Array<TrivialQuestion | PasapalabraEntry | WordListItem>;
}
