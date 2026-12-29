export type GameType =
  // Fase 1 — Motor 1
  | 'impostor'
  | 'quien-soy'
  // Fase 2 — Motores 1, 2 y 3
  | 'wordle-race'
  | 'sudoku-race'
  | 'trivial'
  | 'pasapalabra'
  // Fase 3 — Motores 3 y 4
  | 'oca'
  | 'parchis'
  | 'domino'
  | 'ajedrez'
  | 'coop-geo'
  | 'coop-history'
  | 'coop-cinema'
  // Fase 4 — Motores 2 y 5
  | 'hundir-flota'
  | 'conquista-hex'
  | 'connections-race';

export type EngineFamily = 1 | 2 | 3 | 4 | 5;

export type ScoringCategory =
  | 'duel'
  | 'party_board'
  | 'puzzle_quiz'
  | 'cooperative';

export interface GameManifest<TConfig = Record<string, unknown>> {
  id: GameType;
  name: string;
  tagline: string;
  description: string;
  engineFamily: EngineFamily;
  scoringCategory: ScoringCategory;
  phase: 1 | 2 | 3 | 4;
  enabled: boolean;
  minPlayers: number;
  maxPlayers: number;
  durationLabel: string;
  supportsAsync: boolean;
  supportsTeams: boolean;
  supportsCustomPacks: boolean;
  recommendedVoice: boolean;
  defaultConfig: TConfig;
}

export interface TurnSummary {
  activePlayerIds: string[];
  phase: string;
  turnNumber: number;
  deadlineAtMs: number | null;
}

export interface WinnerPlacement {
  uid: string;
  rank: number;
  score?: number;
  timeMs?: number;
  label?: string;
}

export interface WinnerCheckResult {
  finished: boolean;
  winnerIds: string[];
  placements?: WinnerPlacement[];
  summary: string;
  reveal?: Record<string, unknown>;
}

export type MatchResult =
  | {
      kind: 'competitive';
      gameType: GameType;
      scoringCategory: Exclude<ScoringCategory, 'cooperative'>;
      durationMs: number;
      placements: Array<{
        uid: string;
        isGuest: boolean;
        rank: number;
        won: boolean;
        drew?: boolean;
        score?: number;
        timeMs?: number;
        attempts?: number;
        accuracy?: number;
      }>;
    }
  | {
      kind: 'cooperative';
      gameType: GameType;
      scoringCategory: 'cooperative';
      durationMs: number;
      participantUids: string[];
      completedPct: number;
      perfectClear: boolean;
      livesRemaining?: number;
      score?: number;
    };
