import type { GameManifest, RoomPublicDoc } from '@salon/shared';

export interface GameConfigFormProps<TConfig> {
  config: TConfig;
  disabled: boolean;
  onChange: (next: TConfig) => void;
  room?: RoomPublicDoc;
  currentUserId?: string;
  isHost?: boolean;
  isSubmitting?: boolean;
  onTeamChange?: (teamId: string | null, targetUid?: string) => Promise<void>;
}

export interface GameViewProps<TPublicState, TPlayerSecret, TMove> {
  room: RoomPublicDoc<Record<string, unknown>, TPublicState>;
  publicState: TPublicState;
  secret: TPlayerSecret | null;
  currentUserId: string;
  isHost: boolean;
  isSubmitting: boolean;
  onMove: (move: TMove) => Promise<void>;
  onTick?: () => Promise<void>;
}

export interface ClientGameModule<
  TConfig = any,
  TPublicState = any,
  TPlayerSecret = any,
  TMove = any
> {
  manifest: GameManifest<TConfig>;
  ConfigForm: React.ComponentType<GameConfigFormProps<TConfig>>;
  GameView: React.ComponentType<GameViewProps<TPublicState, TPlayerSecret, TMove>>;
}
