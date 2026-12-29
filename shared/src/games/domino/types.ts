import { z } from 'zod';

export const DominoConfigSchema = z.object({
  mode: z.enum(['individual', 'pairs']).default('individual'),
  targetScore: z.union([z.literal(0), z.literal(50), z.literal(100)]).default(0),
});

export type DominoConfig = z.infer<typeof DominoConfigSchema>;

export interface DominoTile {
  id: string;
  a: number; // 0..6 (a <= b)
  b: number; // 0..6
}

export interface PlacedDominoTile {
  id: string;
  left: number;
  right: number;
  isDouble: boolean;
}

export interface DominoHandSummary {
  handNumber: number;
  reason: 'domino' | 'blocked';
  winnerLabel: string;
  pointsAwarded: number;
  atMs: number;
}

export interface DominoPublicState {
  phase: 'playing' | 'finished';
  mode: 'individual' | 'pairs';
  targetScore: number;
  handNumber: number;
  playerOrder: string[];
  currentTurnIndex: number;
  teams: Record<string, 'team_a' | 'team_b' | null>;
  handCounts: Record<string, number>;
  boneyardCount: number;
  board: PlacedDominoTile[];
  openLeft: number | null;
  openRight: number | null;
  scores: Record<string, number>; // uid -> score (individual) o team_a/team_b -> score (pairs)
  consecutivePasses: number;
  lastHandSummary: DominoHandSummary | null;
  lastEvent: string | null;
  winnerIds: string[];
  turnNumber: number;
}

export interface DominoPlayerSecret {
  hand: DominoTile[];
}

export const DominoMoveSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('play_tile'),
    tileId: z.string().regex(/^[0-6]-[0-6]$/, 'Ficha no válida.'),
    side: z.enum(['left', 'right']),
  }),
  z.object({
    type: z.literal('draw_tile'),
  }),
  z.object({
    type: z.literal('pass_turn'),
  }),
]);

export type DominoMove = z.infer<typeof DominoMoveSchema>;
