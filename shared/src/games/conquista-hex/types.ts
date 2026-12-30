import { z } from 'zod';

export const HEX_PLAYER_COLORS = ['#ef4444', '#3b82f6', '#22c55e', '#f59e0b'] as const;

export const ConquistaHexConfigSchema = z.object({
  mapSize: z.enum(['compact', 'standard']).default('standard'),
  winCondition: z.enum(['majority', 'domination']).default('majority'),
  turnLimit: z.union([z.literal(0), z.literal(12), z.literal(18)]).default(18),
});

export type ConquistaHexConfig = z.infer<typeof ConquistaHexConfigSchema>;

export interface HexRegionDef {
  id: string;
  name: string;
  bonus: number;
  color: string;
  hexIds: string[];
}

export interface HexTerritoryState {
  id: string;
  q: number;
  r: number;
  x: number;
  y: number;
  regionId: string;
  neighbors: string[];
  ownerId: string | null;
  troops: number;
  isCapital: boolean;
}

export interface HexBattleReport {
  fromId: string;
  toId: string;
  attackerUid: string;
  defenderUid: string | null;
  attackerDice: number[];
  defenderDice: number[];
  attackerLosses: number;
  defenderLosses: number;
  conquered: boolean;
  turnNumber: number;
}

export interface ConquistaHexPublicState {
  phase: 'reinforce' | 'attack' | 'fortify' | 'finished';
  mapSize: 'compact' | 'standard';
  winCondition: 'majority' | 'domination';
  majorityTarget: number;
  turnLimit: number;
  roundNumber: number;
  turnNumber: number;
  playerOrder: string[];
  eliminatedIds: string[];
  colors: Record<string, string>;
  currentTurnIndex: number;
  reinforcementsLeft: number;
  regions: HexRegionDef[];
  territories: Record<string, HexTerritoryState>;
  viewBox: string;
  lastBattle: HexBattleReport | null;
  lastEvent: string | null;
  winnerUid: string | null;
  log: Array<{ id: string; uid: string; text: string }>;
}

export interface ConquistaHexPlayerSecret {
  uid: string;
  color: string;
}

export const ConquistaHexMoveSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('deploy'),
    hexId: z.string().regex(/^h\d{1,2}$/),
    amount: z.number().int().min(1).max(99),
  }),
  z.object({
    type: z.literal('attack'),
    fromId: z.string().regex(/^h\d{1,2}$/),
    toId: z.string().regex(/^h\d{1,2}$/),
    diceCount: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
  }),
  z.object({ type: z.literal('end_attacks') }),
  z.object({
    type: z.literal('fortify'),
    fromId: z.string().regex(/^h\d{1,2}$/),
    toId: z.string().regex(/^h\d{1,2}$/),
    amount: z.number().int().min(1).max(99),
  }),
  z.object({ type: z.literal('end_turn') }),
]);

export type ConquistaHexMove = z.infer<typeof ConquistaHexMoveSchema>;
