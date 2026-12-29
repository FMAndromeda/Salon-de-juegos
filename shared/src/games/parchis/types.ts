import { z } from 'zod';
import type { ParchisColor } from './board.js';

export const ParchisConfigSchema = z.object({
  startWithOneOut: z.boolean().default(true),
  sixCountsSevenWhenAllOut: z.boolean().default(true),
});

export type ParchisConfig = z.infer<typeof ParchisConfigSchema>;

export interface ParchisLegalMove {
  tokenIndex: 0 | 1 | 2 | 3;
  fromSteps: number;
  toSteps: number;
  stepsDelta: number;
  isExit: boolean;
  willCapture: boolean;
  willGoal: boolean;
}

export interface ParchisLogEntry {
  id: number;
  uid: string;
  text: string;
  atMs: number;
}

export interface ParchisPublicState {
  phase: 'roll' | 'choose_move' | 'finished';
  playerOrder: string[];
  currentTurnIndex: number;
  colors: Record<string, ParchisColor>;
  /** pasos por jugador (4 fichas): -1 casa, 0..63 circuito exterior, 64..70 pasillo, 71 meta */
  tokens: Record<string, [number, number, number, number]>;
  lastRoll: number | null;
  pendingMoveSteps: number | null;
  pendingBonus: number | null;
  consecutiveSixes: number;
  extraTurnPending: boolean;
  legalMoves: ParchisLegalMove[];
  log: ParchisLogEntry[];
  winnerUid: string | null;
  turnNumber: number;
}

export interface ParchisPlayerSecret {
  color: ParchisColor;
}

export const ParchisMoveSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('roll_dice'),
  }),
  z.object({
    type: z.literal('move_token'),
    tokenIndex: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  }),
]);

export type ParchisMove = z.infer<typeof ParchisMoveSchema>;
