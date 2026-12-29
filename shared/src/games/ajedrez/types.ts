import { z } from 'zod';

export const AJEDREZ_TIME_CONTROLS = [
  'none',
  '5+3',
  '10+5',
  '15+10',
  'async_24h',
  'async_72h',
] as const;

export type AjedrezTimeControl = (typeof AJEDREZ_TIME_CONTROLS)[number];

export const AJEDREZ_TIME_CONTROL_LABELS: Record<AjedrezTimeControl, string> = {
  none: 'Sin reloj',
  '5+3': 'Rápida 5+3',
  '10+5': 'Clásica 10+5',
  '15+10': 'Larga 15+10',
  async_24h: 'Asíncrono (24 h / jugada)',
  async_72h: 'Asíncrono (72 h / jugada)',
};

export const AjedrezConfigSchema = z.object({
  timeControl: z.enum(AJEDREZ_TIME_CONTROLS).default('10+5'),
  whiteAssignment: z.enum(['random', 'host_white', 'host_black']).default('random'),
});

export type AjedrezConfig = z.infer<typeof AjedrezConfigSchema>;

export interface AjedrezMoveRecord {
  san: string;
  from: string;
  to: string;
  color: 'w' | 'b';
  atMs: number;
}

export interface AjedrezPublicState {
  phase: 'playing' | 'finished';
  fen: string;
  turnColor: 'w' | 'b';
  whiteUid: string;
  blackUid: string;
  clockMode: 'none' | 'fischer' | 'per_move';
  timeControl: AjedrezTimeControl;
  whiteRemainingMs: number | null;
  blackRemainingMs: number | null;
  turnStartedAtMs: number;
  deadlineAtMs: number | null;
  inCheck: boolean;
  lastMove: { from: string; to: string; san: string } | null;
  moves: AjedrezMoveRecord[];
  drawOfferBy: string | null;
  finishReason: string | null;
  winnerUid: string | null;
  isDraw: boolean;
}

export interface AjedrezPlayerSecret {
  color: 'w' | 'b';
}

const SquareSchema = z.string().regex(/^[a-h][1-8]$/, 'Casilla no válida.');

export const AjedrezMoveSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('make_move'),
    from: SquareSchema,
    to: SquareSchema,
    promotion: z.enum(['q', 'r', 'b', 'n']).optional(),
  }),
  z.object({
    type: z.literal('offer_draw'),
  }),
  z.object({
    type: z.literal('respond_draw'),
    accept: z.boolean(),
  }),
  z.object({
    type: z.literal('resign'),
  }),
]);

export type AjedrezMove = z.infer<typeof AjedrezMoveSchema>;
