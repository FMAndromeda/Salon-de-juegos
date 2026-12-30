import { z } from 'zod';

export type HundirShipType =
  | 'carrier'
  | 'battleship'
  | 'cruiser'
  | 'submarine'
  | 'destroyer';

export type HundirOrientation = 'h' | 'v';

export interface HundirShipPlacement {
  type: HundirShipType;
  row: number;
  col: number;
  orientation: HundirOrientation;
}

export interface HundirShipState extends HundirShipPlacement {
  length: number;
  hits: Array<{ row: number; col: number }>;
  repairedOnce: boolean;
}

export interface HundirSunkShip extends HundirShipPlacement {
  length: number;
}

export interface HundirShotCell {
  row: number;
  col: number;
  result: 'miss' | 'hit' | 'sunk';
  shipType?: HundirShipType;
}

export interface HundirSonarPing {
  centerRow: number;
  centerCol: number;
  count: number;
  turn: number;
}

export interface HundirCooldowns {
  sonar: number;
  salvo: number;
  repair: number;
}

export const HundirFlotaConfigSchema = z.object({
  boardSize: z.union([z.literal(8), z.literal(10)]).default(10),
  abilitiesEnabled: z.boolean().default(true),
  bonusTurnOnHit: z.boolean().default(true),
  noAdjacentShips: z.boolean().default(false),
});

export type HundirFlotaConfig = z.infer<typeof HundirFlotaConfigSchema>;

export interface HundirFlotaPublicState {
  phase: 'deploy' | 'battle' | 'finished';
  boardSize: 8 | 10;
  abilitiesEnabled: boolean;
  bonusTurnOnHit: boolean;
  noAdjacentShips: boolean;
  playerOrder: [string, string];
  currentTurnIndex: 0 | 1;
  readyByPlayer: Record<string, boolean>;
  shotsByAttacker: Record<string, HundirShotCell[]>;
  sunkShipsByOwner: Record<string, HundirSunkShip[]>;
  remainingShipsByOwner: Record<string, number>;
  energyByPlayer: Record<string, number>;
  cooldownsByPlayer: Record<string, HundirCooldowns>;
  repairsUsedByPlayer: Record<string, number>;
  turnNumber: number;
  lastAction: string | null;
  winnerUid: string | null;
  log: Array<{ id: string; uid: string; text: string }>;
  revealedFleets: Record<string, HundirSunkShip[]> | null;
}

export interface HundirFlotaPlayerSecret {
  myShips: HundirShipState[];
  sonarPings: HundirSonarPing[];
}

const ShipPlacementSchema = z.object({
  type: z.enum(['carrier', 'battleship', 'cruiser', 'submarine', 'destroyer']),
  row: z.number().int().min(0).max(9),
  col: z.number().int().min(0).max(9),
  orientation: z.enum(['h', 'v']),
});

const CoordFields = {
  row: z.number().int().min(0).max(9),
  col: z.number().int().min(0).max(9),
};

export const HundirFlotaMoveSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('place_fleet'),
    ships: z.array(ShipPlacementSchema).min(4).max(5),
  }),
  z.object({ type: z.literal('fire'), ...CoordFields }),
  z.object({ type: z.literal('use_sonar'), ...CoordFields }),
  z.object({ type: z.literal('use_salvo'), ...CoordFields }),
  z.object({ type: z.literal('use_repair'), ...CoordFields }),
  z.object({ type: z.literal('resign') }),
]);

export type HundirFlotaMove = z.infer<typeof HundirFlotaMoveSchema>;
