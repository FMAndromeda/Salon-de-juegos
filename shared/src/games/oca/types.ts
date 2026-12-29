import { z } from 'zod';

export const OcaConfigSchema = z.object({
  wellMaxTurns: z.union([z.literal(2), z.literal(3)]).default(2),
});

export type OcaConfig = z.infer<typeof OcaConfigSchema>;

export interface OcaLogEntry {
  id: number;
  uid: string;
  roll: number;
  from: number;
  to: number;
  rhyme: string;
  extraTurn: boolean;
  atMs: number;
}

export interface OcaPublicState {
  phase: 'playing' | 'finished';
  playerOrder: string[];
  currentTurnIndex: number;
  positions: Record<string, number>;
  skipTurns: Record<string, number>;
  colors: Record<string, string>;
  wellTrappedUid: string | null;
  lastRoll: number | null;
  lastRhyme: string | null;
  log: OcaLogEntry[];
  winnerUid: string | null;
  turnNumber: number;
}

export interface OcaPlayerSecret {
  uid: string;
}

export const OcaMoveSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('roll_dice'),
  }),
]);

export type OcaMove = z.infer<typeof OcaMoveSchema>;
