import type {
  ContentPack,
  GameManifest,
  MatchResult,
  PlayMode,
  RoomPlayer,
  TurnSummary,
  WinnerCheckResult,
} from '@salon/shared';

export interface EngineContext {
  nowMs: number;
  /** Generador pseudoaleatorio inyectable para pruebas deterministas y tiradas autoritativas */
  rng: () => number;
  /** Modo de ritmo de la sala (live o async) */
  playMode?: PlayMode;
  /** Reservado para Fases 2 y 3 (bancos JSON personalizados) */
  loadPack?: (packId: string) => Promise<ContentPack | null>;
}

export type ValidationResult =
  | { ok: true }
  | { ok: false; code: string; message: string };

/**
 * Contrato común para los 5 motores / 14 juegos del Salón de Juegos.
 * Cualquier juego de las Fases 1-4 implementa esta interfaz sin tocar el core de salas.
 */
export interface GameEngine<
  TConfig = Record<string, unknown>,
  TServerState = Record<string, unknown>,
  TPublicState = Record<string, unknown>,
  TPlayerSecret = Record<string, unknown>,
  TMove = Record<string, unknown>
> {
  readonly manifest: GameManifest<TConfig>;

  parseConfig(rawConfig: unknown): TConfig;

  parseMove(rawMove: unknown): TMove;

  initState(
    players: RoomPlayer[],
    config: TConfig,
    ctx: EngineContext
  ): Promise<TServerState> | TServerState;

  validateMove(
    state: TServerState,
    userId: string,
    move: TMove,
    ctx: EngineContext
  ): ValidationResult;

  applyMove(
    state: TServerState,
    userId: string,
    move: TMove,
    ctx: EngineContext
  ): TServerState;

  checkWinner(state: TServerState, ctx: EngineContext): WinnerCheckResult | null;

  projectPublicState(state: TServerState): TPublicState;

  projectPlayerSecret(state: TServerState, userId: string): TPlayerSecret | null;

  getTurnSummary(state: TServerState): TurnSummary;

  extractMatchResult(
    state: TServerState,
    players: RoomPlayer[],
    ctx: EngineContext
  ): MatchResult | null;

  /** Opcional: cierre de reloj en Cloud Run sin timers en memoria (Fases 2-3) */
  resolveTimeout?(state: TServerState, ctx: EngineContext): TServerState | null;

  /** Opcional: adaptación limpia si un jugador abandona a mitad de partida */
  onPlayerLeave?(state: TServerState, userId: string, ctx: EngineContext): TServerState;
}
