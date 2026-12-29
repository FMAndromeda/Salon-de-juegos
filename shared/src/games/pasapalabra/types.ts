import { z } from 'zod';

export const PASAPALABRA_MINIGAME_IDS = [
  'una_de_cuatro',
  'la_pista',
  'donde_estan',
  'palabras_cruzadas',
] as const;

export type PasapalabraMinigameId = (typeof PASAPALABRA_MINIGAME_IDS)[number];

export const PASAPALABRA_MINIGAME_META: Record<
  PasapalabraMinigameId,
  { title: string; shortLabel: string; description: string; durationLabel: string }
> = {
  una_de_cuatro: {
    title: 'Una de Cuatro',
    shortLabel: 'Una de 4',
    description: 'Pistas rápidas con 4 opciones fijas contra reloj (+2 s por acierto).',
    durationLabel: '60 s por equipo',
  },
  la_pista: {
    title: 'La Pista',
    shortLabel: 'La Pista',
    description: 'Duelo con 5 pistas progresivas (de 5 s a 1 s según la pista).',
    durationLabel: '2 duelos',
  },
  donde_estan: {
    title: '¿Dónde Están?',
    shortLabel: '¿Dónde Están?',
    description: 'Panel de memoria de 9 casillas. Si fallas se oculta todo de nuevo (+10 s si lo completas).',
    durationLabel: '60 s por equipo',
  },
  palabras_cruzadas: {
    title: 'Palabras Cruzadas',
    shortLabel: 'Cruzadas',
    description: 'Empareja 9 términos con sus parejas contra reloj (+2 s por acierto).',
    durationLabel: '60 s por equipo',
  },
};

export const PASAPALABRA_TEAM_IDS = ['blue', 'orange'] as const;
export type PasapalabraTeamId = (typeof PASAPALABRA_TEAM_IDS)[number];

export const PASAPALABRA_TEAM_META: Record<
  PasapalabraTeamId,
  { name: string; color: string }
> = {
  blue: { name: 'Equipo Azul', color: '#3b82f6' },
  orange: { name: 'Equipo Naranja', color: '#f97316' },
};

export const PASAPALABRA_BUILTIN_ROSCOS = [
  'random',
  'clasico-1',
  'clasico-2',
  'cultura-3',
  'ciencia-4',
  'viajes-5',
  'cotidiano-6',
] as const;

export type PasapalabraBuiltinRosco = (typeof PASAPALABRA_BUILTIN_ROSCOS)[number];

export const PASAPALABRA_ROSCO_LABELS: Record<PasapalabraBuiltinRosco, string> = {
  random: 'Roscos aleatorios',
  'clasico-1': 'Rosco Clásico I',
  'clasico-2': 'Rosco Clásico II',
  'cultura-3': 'Rosco Cultura Pop',
  'ciencia-4': 'Rosco Ciencia y Saber',
  'viajes-5': 'Rosco Mundo y Viajes',
  'cotidiano-6': 'Rosco Vida Cotidiana',
};

export type RoscoLetterStatus = 'pending' | 'passed' | 'correct' | 'wrong';

export const PasapalabraConfigSchema = z.object({
  controlMode: z.enum(['auto', 'presenter']).default('auto'),
  packSource: z.enum(['builtin', 'custom']).default('builtin'),
  builtinRoscoId: z.enum(PASAPALABRA_BUILTIN_ROSCOS).default('random'),
  customPackId: z.string().trim().min(1).max(64).nullable().optional().default(null),
  minigameCount: z.number().int().min(0).max(4).default(4),
  selectedMinigames: z
    .array(z.enum(PASAPALABRA_MINIGAME_IDS))
    .max(4)
    .optional()
    .default(['una_de_cuatro', 'la_pista', 'donde_estan', 'palabras_cruzadas']),
  baseSeconds: z.number().int().min(45).max(240).default(85),
  /** Alias heredado para compatibilidad con salas previas */
  secondsPerPlayer: z.number().int().min(45).max(300).optional(),
  turnTransitionSeconds: z.number().int().min(2).max(15).default(5),
  captains: z
    .object({
      blue: z.string().nullable().optional().default(null),
      orange: z.string().nullable().optional().default(null),
    })
    .optional()
    .default({ blue: null, orange: null }),
});

export type PasapalabraConfig = z.infer<typeof PasapalabraConfigSchema>;

export interface PasapalabraLetterMeta {
  letter: string;
  mode: 'starts_with' | 'contains';
}

export interface PasapalabraTeamPublicState {
  id: PasapalabraTeamId;
  name: string;
  color: string;
  memberIds: string[];
  captainUid: string;
  activeMemberUid: string | null;
  baseSeconds: number;
  bonusSeconds: number;
  totalStartSeconds: number;
  rosco: {
    label: string;
    letters: PasapalabraLetterMeta[];
    statuses: RoscoLetterStatus[];
    currentLetterIndex: number;
    correctCount: number;
    wrongCount: number;
    remainingMs: number;
    turnStartedAtMs: number | null;
    deadlineAtMs: number | null;
    finished: boolean;
  };
}

export type PasapalabraMinigamePublicState =
  | {
      kind: 'una_de_cuatro';
      activeTeamId: PasapalabraTeamId;
      activeActorUid: string | null;
      subPhase: 'ready' | 'playing' | 'team_done';
      theme: string;
      options: [string, string, string, string];
      currentClue: string | null;
      clueIndex: number;
      totalClues: number;
      secondsEarnedThisTeam: number;
      deadlineAtMs: number | null;
      lastResult: { correct: boolean; answer: string; atMs: number } | null;
    }
  | {
      kind: 'la_pista';
      duelIndex: number;
      totalDuels: number;
      theme: string;
      year: string;
      activeTeamId: PasapalabraTeamId;
      activeActorUid: string | null;
      blueActorUid: string | null;
      orangeActorUid: string | null;
      clueLevel: number;
      potentialSeconds: number;
      revealedClues: string[];
      isRebound: boolean;
      subPhase: 'playing' | 'duel_reveal';
      revealedAnswer: string | null;
      winnerTeamId: PasapalabraTeamId | null;
      secondsAwarded: number;
    }
  | {
      kind: 'donde_estan';
      activeTeamId: PasapalabraTeamId;
      activeActorUid: string | null;
      subPhase: 'pick_panel' | 'memorize' | 'solving' | 'team_done';
      panelChoices: Array<{ id: string; title: string }> | null;
      panelTitle: string | null;
      tiles: Array<{ index: number; word: string | null; revealed: boolean }>;
      targetWord: string | null;
      currentStreak: number;
      bestStreak: number;
      secondsEarnedThisTeam: number;
      deadlineAtMs: number | null;
      lastWrongTile: { index: number; word: string; atMs: number } | null;
    }
  | {
      kind: 'palabras_cruzadas';
      activeTeamId: PasapalabraTeamId;
      activeActorUid: string | null;
      subPhase: 'ready' | 'playing' | 'team_done';
      theme: string;
      leftItems: Array<{ index: number; text: string; matched: boolean }>;
      rightItems: Array<{ index: number; text: string; matched: boolean }>;
      secondsEarnedThisTeam: number;
      deadlineAtMs: number | null;
      lastResult: { correct: boolean; leftText: string; rightText: string; atMs: number } | null;
    };

export interface PasapalabraPublicState {
  phase:
    | 'minigame_intro'
    | 'minigame_playing'
    | 'minigame_summary'
    | 'rosco_intro'
    | 'rosco_transition'
    | 'rosco_playing'
    | 'finished';
  controlMode: 'auto' | 'presenter';
  presenterUid: string | null;
  teamOrder: PasapalabraTeamId[];
  teams: Partial<Record<PasapalabraTeamId, PasapalabraTeamPublicState>>;
  minigamePlan: PasapalabraMinigameId[];
  currentMinigameIndex: number;
  minigame: PasapalabraMinigamePublicState | null;
  lastMinigameSummary: {
    kind: PasapalabraMinigameId;
    title: string;
    blueSeconds: number;
    orangeSeconds: number;
  } | null;
  activeTeamId: PasapalabraTeamId | null;
  transitionPaused: boolean;
  transitionRemainingMs: number;
  transitionDeadlineAtMs: number | null;
  currentClue: {
    teamId: PasapalabraTeamId;
    letter: string;
    mode: 'starts_with' | 'contains';
    clue: string;
  } | null;
  lastAction: {
    teamId: PasapalabraTeamId;
    uid: string;
    letter: string;
    outcome: 'correct' | 'wrong' | 'passed' | 'timeout';
    answerRevealed?: string;
    atMs: number;
  } | null;
  revealedRoscos: Partial<
    Record<PasapalabraTeamId, Array<{ letter: string; answer: string }>>
  > | null;
}

export interface PasapalabraPlayerSecret {
  role: 'presenter' | 'contestant';
  presenterMinigameAnswer?: {
    label: string;
    answer: string;
    aliases?: string[];
  } | null;
  presenterRoscoEntry?: {
    teamId: PasapalabraTeamId;
    letter: string;
    mode: 'starts_with' | 'contains';
    clue: string;
    answer: string;
    aliases?: string[];
  } | null;
  presenterRoscoAllEntries?: Partial<
    Record<
      PasapalabraTeamId,
      Array<{
        letter: string;
        mode: 'starts_with' | 'contains';
        clue: string;
        answer: string;
      }>
    >
  > | null;
}

export const PasapalabraMoveSchema = z.discriminatedUnion('type', [
  // Control de fases y pausas
  z.object({ type: z.literal('start_minigame') }),
  z.object({ type: z.literal('advance_stage') }),
  z.object({ type: z.literal('start_rosco') }),
  z.object({ type: z.literal('toggle_pause_transition') }),
  z.object({ type: z.literal('start_next_turn_now') }),

  // Pruebas previas (minijuegos)
  z.object({ type: z.literal('mg_start_team_turn') }),
  z.object({
    type: z.literal('mg_pick_option'),
    optionIndex: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  }),
  z.object({
    type: z.literal('mg_submit_pista'),
    answer: z.string().trim().min(1, 'Escribe una respuesta.').max(60),
  }),
  z.object({ type: z.literal('mg_pass_pista') }),
  z.object({
    type: z.literal('mg_judge_pista'),
    correct: z.boolean(),
  }),
  z.object({
    type: z.literal('mg_pick_panel'),
    panelId: z.string().trim().min(1).max(40),
  }),
  z.object({ type: z.literal('mg_skip_memorize') }),
  z.object({
    type: z.literal('mg_pick_tile'),
    tileIndex: z.number().int().min(0).max(8),
  }),
  z.object({
    type: z.literal('mg_match_pair'),
    leftIndex: z.number().int().min(0).max(8),
    rightIndex: z.number().int().min(0).max(8),
  }),

  // El Rosco Final
  z.object({
    type: z.literal('submit_answer'),
    answer: z.string().trim().min(1, 'Escribe una palabra.').max(60),
  }),
  z.object({ type: z.literal('pass_letter') }),
  z.object({ type: z.literal('finish_early') }),
  z.object({ type: z.literal('judge_correct') }),
  z.object({ type: z.literal('judge_wrong') }),
  z.object({ type: z.literal('judge_pass') }),
]);

export type PasapalabraMove = z.infer<typeof PasapalabraMoveSchema>;
