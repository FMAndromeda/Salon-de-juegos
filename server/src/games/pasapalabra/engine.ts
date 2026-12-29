import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  PASAPALABRA_MINIGAME_IDS,
  PASAPALABRA_MINIGAME_META,
  PASAPALABRA_TEAM_META,
  fuzzyMatchSpanish,
  pasapalabraManifest,
  PasapalabraConfigSchema,
  PasapalabraMoveSchema,
  type MatchResult,
  type PasapalabraConfig,
  type PasapalabraMinigameId,
  type PasapalabraMinigamePublicState,
  type PasapalabraMove,
  type PasapalabraPlayerSecret,
  type PasapalabraPublicState,
  type PasapalabraTeamId,
  type PasapalabraTeamPublicState,
  type RoomPlayer,
  type RoscoLetterStatus,
  type TurnSummary,
  type WinnerCheckResult,
} from '@salon/shared';
import type { EngineContext, GameEngine, ValidationResult } from '../engine.js';

interface RoscoEntry {
  letter: string;
  mode: 'starts_with' | 'contains';
  clue: string;
  answer: string;
  aliases: string[];
}

type BuiltinRoscoKey =
  | 'clasico-1'
  | 'clasico-2'
  | 'cultura-3'
  | 'ciencia-4'
  | 'viajes-5'
  | 'cotidiano-6';

type BuiltinRoscoMap = Record<
  BuiltinRoscoKey,
  {
    label: string;
    entries: Array<{
      letter: string;
      mode: 'starts_with' | 'contains';
      clue: string;
      answer: string;
      aliases?: string[];
    }>;
  }
>;

interface UnaDeCuatroSet {
  theme: string;
  options: [string, string, string, string];
  clues: Array<{ prompt: string; correctIndex: 0 | 1 | 2 | 3 }>;
}

interface LaPistaCard {
  theme: string;
  year: string;
  clues: [string, string, string, string, string];
  answer: string;
  aliases?: string[];
}

interface DondeEstanPanel {
  id: string;
  title: string;
  words: [string, string, string, string, string, string, string, string, string];
}

interface PalabrasCruzadasPanel {
  id: string;
  theme: string;
  pairs: Array<{ left: string; right: string }>;
}

interface MinigamesBank {
  una_de_cuatro: UnaDeCuatroSet[];
  la_pista: LaPistaCard[];
  donde_estan: DondeEstanPanel[];
  palabras_cruzadas: PalabrasCruzadasPanel[];
}

const dirPath = path.dirname(fileURLToPath(import.meta.url));
const BUILTIN_ROSCOS = JSON.parse(
  fs.readFileSync(path.join(dirPath, 'roscos.json'), 'utf8')
) as BuiltinRoscoMap;
const BUILTIN_KEYS = Object.keys(BUILTIN_ROSCOS) as BuiltinRoscoKey[];

const MINIGAMES_BANK = JSON.parse(
  fs.readFileSync(path.join(dirPath, 'minigames.json'), 'utf8')
) as MinigamesBank;

const UNA_DE_CUATRO_MS = 60_000;
const DONDE_ESTAN_MEMORIZE_MS = 10_000;
const DONDE_ESTAN_SOLVE_MS = 60_000;
const PALABRAS_CRUZADAS_MS = 60_000;

interface TeamInternal {
  id: PasapalabraTeamId;
  name: string;
  color: string;
  memberIds: string[];
  captainUid: string;
  memberCursor: number;
  baseSeconds: number;
  bonusSeconds: number;
  roscoLabel: string;
  entries: RoscoEntry[];
  statuses: RoscoLetterStatus[];
  currentLetterIndex: number;
  correctCount: number;
  wrongCount: number;
  remainingMs: number;
  turnStartedAtMs: number | null;
  deadlineAtMs: number | null;
  finished: boolean;
}

type MinigameInternal =
  | {
      kind: 'una_de_cuatro';
      teamStep: number;
      subPhase: 'ready' | 'playing' | 'team_done';
      setByTeam: Partial<Record<PasapalabraTeamId, UnaDeCuatroSet>>;
      clueIndex: number;
      secondsEarnedThisTeam: number;
      totals: { blue: number; orange: number };
      deadlineAtMs: number | null;
      lastResult: { correct: boolean; answer: string; atMs: number } | null;
    }
  | {
      kind: 'la_pista';
      duelIndex: number;
      cards: LaPistaCard[];
      activeTeamId: PasapalabraTeamId;
      blueActorUid: string | null;
      orangeActorUid: string | null;
      clueLevel: number;
      isRebound: boolean;
      subPhase: 'playing' | 'duel_reveal';
      revealedAnswer: string | null;
      winnerTeamId: PasapalabraTeamId | null;
      secondsAwarded: number;
      totals: { blue: number; orange: number };
    }
  | {
      kind: 'donde_estan';
      teamStep: number;
      subPhase: 'pick_panel' | 'memorize' | 'solving' | 'team_done';
      panelChoices: DondeEstanPanel[];
      selectedPanel: DondeEstanPanel | null;
      revealedMask: boolean[];
      targetOrder: string[];
      targetCursor: number;
      currentStreak: number;
      bestStreak: number;
      secondsEarnedThisTeam: number;
      totals: { blue: number; orange: number };
      deadlineAtMs: number | null;
      lastWrongTile: { index: number; word: string; atMs: number } | null;
    }
  | {
      kind: 'palabras_cruzadas';
      teamStep: number;
      subPhase: 'ready' | 'playing' | 'team_done';
      panelByTeam: Partial<Record<PasapalabraTeamId, PalabrasCruzadasPanel>>;
      rightOrder: number[]; // rightOrder[displayIdx] = originalPairIdx
      leftMatched: boolean[];
      rightMatched: boolean[];
      secondsEarnedThisTeam: number;
      totals: { blue: number; orange: number };
      deadlineAtMs: number | null;
      lastResult: { correct: boolean; leftText: string; rightText: string; atMs: number } | null;
    };

export interface PasapalabraServerState {
  phase: PasapalabraPublicState['phase'];
  startedAtMs: number;
  finishedAtMs: number | null;
  hostId: string | null;
  config: PasapalabraConfig;
  controlMode: 'auto' | 'presenter';
  presenterUid: string | null;
  teamOrder: PasapalabraTeamId[];
  teams: Partial<Record<PasapalabraTeamId, TeamInternal>>;
  minigamePlan: PasapalabraMinigameId[];
  currentMinigameIndex: number;
  minigame: MinigameInternal | null;
  lastMinigameSummary: PasapalabraPublicState['lastMinigameSummary'];
  activeTeamId: PasapalabraTeamId | null;
  transitionPaused: boolean;
  transitionRemainingMs: number;
  transitionDeadlineAtMs: number | null;
  lastAction: PasapalabraPublicState['lastAction'];
  /** Pools pre-barajados para las pruebas */
  unaDeCuatroPool: UnaDeCuatroSet[];
  laPistaPool: LaPistaCard[];
  dondeEstanPool: DondeEstanPanel[];
  cruzadasPool: PalabrasCruzadasPanel[];
}

function shuffle<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i]!;
    arr[i] = arr[j]!;
    arr[j] = tmp;
  }
  return arr;
}

function getActiveMember(team: TeamInternal | undefined): string | null {
  if (!team || team.memberIds.length === 0) return null;
  return team.memberIds[team.memberCursor % team.memberIds.length] ?? null;
}

function rotateMember(team: TeamInternal): TeamInternal {
  if (team.memberIds.length <= 1) return team;
  return { ...team, memberCursor: (team.memberCursor + 1) % team.memberIds.length };
}

function findNextOpenIndex(statuses: RoscoLetterStatus[], fromIndex: number): number | null {
  const len = statuses.length;
  for (let offset = 1; offset <= len; offset++) {
    const idx = (fromIndex + offset) % len;
    const st = statuses[idx];
    if (st === 'pending' || st === 'passed') return idx;
  }
  return null;
}

function buildMinigamePlan(config: PasapalabraConfig): PasapalabraMinigameId[] {
  const count = Math.max(0, Math.min(4, config.minigameCount));
  if (count === 0) return [];
  const chosen: PasapalabraMinigameId[] = [];
  for (const id of config.selectedMinigames ?? []) {
    if (!chosen.includes(id)) chosen.push(id);
  }
  for (const fallback of PASAPALABRA_MINIGAME_IDS) {
    if (chosen.length >= count) break;
    if (!chosen.includes(fallback)) chosen.push(fallback);
  }
  return chosen.slice(0, count);
}

function initMinigameInternal(
  state: PasapalabraServerState,
  kind: PasapalabraMinigameId,
  rng: () => number
): MinigameInternal {
  const firstTeam = state.teamOrder[0]!;
  const secondTeam = state.teamOrder[1] ?? null;

  if (kind === 'una_de_cuatro') {
    const sets = state.unaDeCuatroPool;
    return {
      kind,
      teamStep: 0,
      subPhase: 'ready',
      setByTeam: {
        [firstTeam]: sets[0]!,
        ...(secondTeam ? { [secondTeam]: sets[1 % sets.length]! } : {}),
      },
      clueIndex: 0,
      secondsEarnedThisTeam: 0,
      totals: { blue: 0, orange: 0 },
      deadlineAtMs: null,
      lastResult: null,
    };
  }

  if (kind === 'la_pista') {
    const cards = state.laPistaPool.slice(0, 2);
    const blueTeam = state.teams.blue;
    const orangeTeam = state.teams.orange;
    return {
      kind,
      duelIndex: 0,
      cards,
      activeTeamId: firstTeam,
      blueActorUid: getActiveMember(blueTeam),
      orangeActorUid: getActiveMember(orangeTeam),
      clueLevel: 1,
      isRebound: false,
      subPhase: 'playing',
      revealedAnswer: null,
      winnerTeamId: null,
      secondsAwarded: 0,
      totals: { blue: 0, orange: 0 },
    };
  }

  if (kind === 'donde_estan') {
    const choices = state.dondeEstanPool.slice(0, 2);
    return {
      kind,
      teamStep: 0,
      subPhase: 'pick_panel',
      panelChoices: choices,
      selectedPanel: null,
      revealedMask: Array(9).fill(false),
      targetOrder: [],
      targetCursor: 0,
      currentStreak: 0,
      bestStreak: 0,
      secondsEarnedThisTeam: 0,
      totals: { blue: 0, orange: 0 },
      deadlineAtMs: null,
      lastWrongTile: null,
    };
  }

  // palabras_cruzadas
  const panels = state.cruzadasPool;
  return {
    kind: 'palabras_cruzadas',
    teamStep: 0,
    subPhase: 'ready',
    panelByTeam: {
      [firstTeam]: panels[0]!,
      ...(secondTeam ? { [secondTeam]: panels[1 % panels.length]! } : {}),
    },
    rightOrder: shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8], rng),
    leftMatched: Array(9).fill(false),
    rightMatched: Array(9).fill(false),
    secondsEarnedThisTeam: 0,
    totals: { blue: 0, orange: 0 },
    deadlineAtMs: null,
    lastResult: null,
  };
}

function addTeamBonus(state: PasapalabraServerState, teamId: PasapalabraTeamId, seconds: number): PasapalabraServerState {
  const team = state.teams[teamId];
  if (!team || seconds <= 0) return state;
  return {
    ...state,
    teams: {
      ...state.teams,
      [teamId]: { ...team, bonusSeconds: team.bonusSeconds + seconds },
    },
  };
}

function rotateTeamInState(state: PasapalabraServerState, teamId: PasapalabraTeamId): PasapalabraServerState {
  const team = state.teams[teamId];
  if (!team) return state;
  return {
    ...state,
    teams: {
      ...state.teams,
      [teamId]: rotateMember(team),
    },
  };
}

function finalizeMinigame(
  state: PasapalabraServerState,
  kind: PasapalabraMinigameId,
  totals: { blue: number; orange: number }
): PasapalabraServerState {
  return {
    ...state,
    phase: 'minigame_summary',
    minigame: null,
    lastMinigameSummary: {
      kind,
      title: PASAPALABRA_MINIGAME_META[kind].title,
      blueSeconds: totals.blue,
      orangeSeconds: totals.orange,
    },
  };
}

function finishTeamMinigameTurn(
  state: PasapalabraServerState,
  mg: Extract<MinigameInternal, { teamStep: number; totals: { blue: number; orange: number }; secondsEarnedThisTeam: number }>,
  earned: number,
  rng: () => number
): PasapalabraServerState {
  const activeTeamId = state.teamOrder[mg.teamStep]!;
  const totals = { ...mg.totals, [activeTeamId]: earned };
  let nextState = addTeamBonus(state, activeTeamId, earned);
  nextState = rotateTeamInState(nextState, activeTeamId);

  const nextStep = mg.teamStep + 1;
  if (nextStep >= state.teamOrder.length) {
    return finalizeMinigame(nextState, mg.kind, totals);
  }

  if (mg.kind === 'una_de_cuatro') {
    return {
      ...nextState,
      minigame: {
        ...mg,
        teamStep: nextStep,
        subPhase: 'ready',
        clueIndex: 0,
        secondsEarnedThisTeam: 0,
        totals,
        deadlineAtMs: null,
        lastResult: null,
      },
    };
  }

  if (mg.kind === 'donde_estan') {
    const usedIds = new Set(mg.selectedPanel ? [mg.selectedPanel.id] : []);
    const remainingChoices = nextState.dondeEstanPool.filter((p) => !usedIds.has(p.id)).slice(0, 2);
    return {
      ...nextState,
      minigame: {
        ...mg,
        teamStep: nextStep,
        subPhase: 'pick_panel',
        panelChoices: remainingChoices.length > 0 ? remainingChoices : mg.panelChoices,
        selectedPanel: null,
        revealedMask: Array(9).fill(false),
        targetOrder: [],
        targetCursor: 0,
        currentStreak: 0,
        bestStreak: 0,
        secondsEarnedThisTeam: 0,
        totals,
        deadlineAtMs: null,
        lastWrongTile: null,
      },
    };
  }

  // palabras_cruzadas
  return {
    ...nextState,
    minigame: {
      ...mg,
      teamStep: nextStep,
      subPhase: 'ready',
      rightOrder: shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8], rng),
      leftMatched: Array(9).fill(false),
      rightMatched: Array(9).fill(false),
      secondsEarnedThisTeam: 0,
      totals,
      deadlineAtMs: null,
      lastResult: null,
    },
  };
}

function getOtherTeam(state: PasapalabraServerState, teamId: PasapalabraTeamId): PasapalabraTeamId | null {
  return state.teamOrder.find((id) => id !== teamId) ?? null;
}

function getActiveRoscoTeam(state: PasapalabraServerState): TeamInternal | null {
  if (!state.activeTeamId) return null;
  return state.teams[state.activeTeamId] ?? null;
}

function getCurrentMinigameActor(state: PasapalabraServerState): { teamId: PasapalabraTeamId; uid: string | null } | null {
  const mg = state.minigame;
  if (!mg) return null;
  if (mg.kind === 'la_pista') {
    const uid = mg.activeTeamId === 'blue' ? mg.blueActorUid : mg.orangeActorUid;
    return { teamId: mg.activeTeamId, uid };
  }
  const teamId = state.teamOrder[mg.teamStep]!;
  return { teamId, uid: getActiveMember(state.teams[teamId]) };
}

function canControlMinigame(state: PasapalabraServerState, userId: string): boolean {
  if (state.controlMode === 'presenter' && userId === state.presenterUid) return true;
  const actor = getCurrentMinigameActor(state);
  return actor !== null && userId === actor.uid;
}

function finishGame(state: PasapalabraServerState, nowMs: number): PasapalabraServerState {
  const nextTeams: Partial<Record<PasapalabraTeamId, TeamInternal>> = {};
  for (const id of state.teamOrder) {
    const t = state.teams[id];
    if (!t) continue;
    nextTeams[id] = {
      ...t,
      finished: true,
      turnStartedAtMs: null,
      deadlineAtMs: null,
    };
  }
  return {
    ...state,
    phase: 'finished',
    finishedAtMs: nowMs,
    activeTeamId: null,
    transitionPaused: false,
    transitionDeadlineAtMs: null,
    teams: nextTeams,
  };
}

function startRoscoTurn(
  state: PasapalabraServerState,
  teamId: PasapalabraTeamId,
  nowMs: number
): PasapalabraServerState {
  const team = state.teams[teamId];
  if (!team || team.finished || team.remainingMs <= 0) {
    return finishGame(state, nowMs);
  }
  return {
    ...state,
    phase: 'rosco_playing',
    activeTeamId: teamId,
    transitionPaused: false,
    transitionRemainingMs: 0,
    transitionDeadlineAtMs: null,
    teams: {
      ...state.teams,
      [teamId]: {
        ...team,
        turnStartedAtMs: nowMs,
        deadlineAtMs: nowMs + team.remainingMs,
      },
    },
  };
}

function enterRoscoTransitionOrStay(
  state: PasapalabraServerState,
  justPlayedTeamId: PasapalabraTeamId,
  nowMs: number
): PasapalabraServerState {
  const otherId = getOtherTeam(state, justPlayedTeamId);
  const otherTeam = otherId ? state.teams[otherId] : null;
  const currentTeam = state.teams[justPlayedTeamId];

  if (otherTeam && !otherTeam.finished && otherTeam.remainingMs > 0) {
    const transitionMs = state.config.turnTransitionSeconds * 1000;
    return {
      ...state,
      phase: 'rosco_transition',
      activeTeamId: otherTeam.id,
      transitionPaused: false,
      transitionRemainingMs: transitionMs,
      transitionDeadlineAtMs: nowMs + transitionMs,
    };
  }

  if (currentTeam && !currentTeam.finished && currentTeam.remainingMs > 0) {
    return startRoscoTurn(state, currentTeam.id, nowMs);
  }

  return finishGame(state, nowMs);
}

function buildRankedTeams(state: PasapalabraServerState) {
  return state.teamOrder
    .map((id) => state.teams[id]!)
    .filter(Boolean)
    .sort((a, b) => {
      if (b.correctCount !== a.correctCount) return b.correctCount - a.correctCount;
      if (a.wrongCount !== b.wrongCount) return a.wrongCount - b.wrongCount;
      return b.remainingMs - a.remainingMs;
    });
}

function projectMinigame(state: PasapalabraServerState): PasapalabraMinigamePublicState | null {
  const mg = state.minigame;
  if (!mg) return null;

  if (mg.kind === 'una_de_cuatro') {
    const activeTeamId = state.teamOrder[mg.teamStep]!;
    const set = mg.setByTeam[activeTeamId]!;
    const clue = mg.subPhase === 'playing' ? (set.clues[mg.clueIndex]?.prompt ?? null) : null;
    return {
      kind: 'una_de_cuatro',
      activeTeamId,
      activeActorUid: getActiveMember(state.teams[activeTeamId]),
      subPhase: mg.subPhase,
      theme: set.theme,
      options: set.options,
      currentClue: clue,
      clueIndex: mg.clueIndex,
      totalClues: set.clues.length,
      secondsEarnedThisTeam: mg.secondsEarnedThisTeam,
      deadlineAtMs: mg.deadlineAtMs,
      lastResult: mg.lastResult,
    };
  }

  if (mg.kind === 'la_pista') {
    const card = mg.cards[mg.duelIndex]!;
    return {
      kind: 'la_pista',
      duelIndex: mg.duelIndex,
      totalDuels: mg.cards.length,
      theme: card.theme,
      year: card.year,
      activeTeamId: mg.activeTeamId,
      activeActorUid: mg.activeTeamId === 'blue' ? mg.blueActorUid : mg.orangeActorUid,
      blueActorUid: mg.blueActorUid,
      orangeActorUid: mg.orangeActorUid,
      clueLevel: mg.clueLevel,
      potentialSeconds: Math.max(1, 6 - mg.clueLevel),
      revealedClues: card.clues.slice(0, mg.clueLevel),
      isRebound: mg.isRebound,
      subPhase: mg.subPhase,
      revealedAnswer: mg.subPhase === 'duel_reveal' ? mg.revealedAnswer : null,
      winnerTeamId: mg.winnerTeamId,
      secondsAwarded: mg.secondsAwarded,
    };
  }

  if (mg.kind === 'donde_estan') {
    const activeTeamId = state.teamOrder[mg.teamStep]!;
    const panel = mg.selectedPanel;
    const tiles = panel
      ? panel.words.map((word, index) => {
          const revealed = Boolean(mg.revealedMask[index]);
          const showWord = mg.subPhase === 'memorize' || mg.subPhase === 'team_done' || revealed;
          return {
            index,
            word: showWord ? word : null,
            revealed,
          };
        })
      : [];
    return {
      kind: 'donde_estan',
      activeTeamId,
      activeActorUid: getActiveMember(state.teams[activeTeamId]),
      subPhase: mg.subPhase,
      panelChoices:
        mg.subPhase === 'pick_panel'
          ? mg.panelChoices.map((p) => ({ id: p.id, title: p.title }))
          : null,
      panelTitle: panel?.title ?? null,
      tiles,
      targetWord:
        mg.subPhase === 'solving' ? (mg.targetOrder[mg.targetCursor] ?? null) : null,
      currentStreak: mg.currentStreak,
      bestStreak: mg.bestStreak,
      secondsEarnedThisTeam: mg.secondsEarnedThisTeam,
      deadlineAtMs: mg.deadlineAtMs,
      lastWrongTile: mg.lastWrongTile,
    };
  }

  // palabras_cruzadas
  const activeTeamId = state.teamOrder[mg.teamStep]!;
  const panel = mg.panelByTeam[activeTeamId]!;
  return {
    kind: 'palabras_cruzadas',
    activeTeamId,
    activeActorUid: getActiveMember(state.teams[activeTeamId]),
    subPhase: mg.subPhase,
    theme: panel.theme,
    leftItems: panel.pairs.map((p, index) => ({
      index,
      text: p.left,
      matched: Boolean(mg.leftMatched[index]),
    })),
    rightItems: mg.rightOrder.map((origIdx, displayIdx) => ({
      index: displayIdx,
      text: panel.pairs[origIdx]!.right,
      matched: Boolean(mg.rightMatched[displayIdx]),
    })),
    secondsEarnedThisTeam: mg.secondsEarnedThisTeam,
    deadlineAtMs: mg.deadlineAtMs,
    lastResult: mg.lastResult,
  };
}

export const pasapalabraEngine: GameEngine<
  PasapalabraConfig,
  PasapalabraServerState,
  PasapalabraPublicState,
  PasapalabraPlayerSecret,
  PasapalabraMove
> = {
  manifest: pasapalabraManifest,

  parseConfig(rawConfig: unknown): PasapalabraConfig {
    return PasapalabraConfigSchema.parse(rawConfig ?? {});
  },

  parseMove(rawMove: unknown): PasapalabraMove {
    return PasapalabraMoveSchema.parse(rawMove);
  },

  async initState(
    players: RoomPlayer[],
    config: PasapalabraConfig,
    ctx: EngineContext
  ): Promise<PasapalabraServerState> {
    const ordered = [...players].sort((a, b) => a.order - b.order);
    const controlMode: 'auto' | 'presenter' =
      config.controlMode === 'presenter' && ordered.length >= 2 ? 'presenter' : 'auto';

    let presenterUid: string | null = null;
    let contestants = ordered;
    if (controlMode === 'presenter') {
      const explicitPresenter = ordered.find((p) => p.teamId === 'presenter') ?? ordered[0]!;
      presenterUid = explicitPresenter.uid;
      contestants = ordered.filter((p) => p.uid !== presenterUid);
    }

    const blueMembers: string[] = [];
    const orangeMembers: string[] = [];
    const unassigned: RoomPlayer[] = [];

    for (const p of contestants) {
      if (p.teamId === 'blue' && blueMembers.length < 3) blueMembers.push(p.uid);
      else if (p.teamId === 'orange' && orangeMembers.length < 3) orangeMembers.push(p.uid);
      else unassigned.push(p);
    }

    for (const p of unassigned) {
      if (contestants.length === 1) {
        blueMembers.push(p.uid);
      } else if (blueMembers.length <= orangeMembers.length && blueMembers.length < 3) {
        blueMembers.push(p.uid);
      } else if (orangeMembers.length < 3) {
        orangeMembers.push(p.uid);
      } else {
        blueMembers.push(p.uid);
      }
    }

    // Si hay >=2 concursantes y todos quedaron en un equipo, repartir el último para poder competir
    if (contestants.length >= 2) {
      if (blueMembers.length === 0 && orangeMembers.length >= 2) {
        blueMembers.push(orangeMembers.pop()!);
      } else if (orangeMembers.length === 0 && blueMembers.length >= 2) {
        orangeMembers.push(blueMembers.pop()!);
      }
    }

    const teamOrder: PasapalabraTeamId[] =
      orangeMembers.length > 0 ? ['blue', 'orange'] : ['blue'];

    // Selección de dos roscos independientes
    let blueRosco: { label: string; entries: RoscoEntry[] } | null = null;
    let orangeRosco: { label: string; entries: RoscoEntry[] } | null = null;

    if (config.packSource === 'custom' && config.customPackId && ctx.loadPack) {
      const pack = await ctx.loadPack(config.customPackId);
      if (pack && pack.gameType === 'pasapalabra' && pack.items.length >= 10) {
        blueRosco = {
          label: pack.title,
          entries: pack.items.map((item) => ({
            letter: String(item.metadata?.letter ?? item.category ?? 'A').toUpperCase(),
            mode: item.metadata?.mode === 'contains' ? 'contains' : 'starts_with',
            clue: item.prompt,
            answer: item.answer ?? '',
            aliases: item.aliases ?? [],
          })),
        };
      }
    }

    const shuffledKeys = shuffle(BUILTIN_KEYS, ctx.rng);
    const chosenKey: BuiltinRoscoKey =
      config.builtinRoscoId !== 'random' && BUILTIN_ROSCOS[config.builtinRoscoId]
        ? config.builtinRoscoId
        : shuffledKeys[0]!;
    const secondKey: BuiltinRoscoKey =
      shuffledKeys.find((k) => k !== chosenKey) ?? 'clasico-2';

    if (!blueRosco) {
      const r = BUILTIN_ROSCOS[chosenKey];
      blueRosco = {
        label: r.label,
        entries: r.entries.map((e) => ({
          letter: e.letter,
          mode: e.mode,
          clue: e.clue,
          answer: e.answer,
          aliases: e.aliases ?? [],
        })),
      };
    }

    const r2 = BUILTIN_ROSCOS[secondKey];
    orangeRosco = {
      label: r2.label,
      entries: r2.entries.map((e) => ({
        letter: e.letter,
        mode: e.mode,
        clue: e.clue,
        answer: e.answer,
        aliases: e.aliases ?? [],
      })),
    };

    const baseSeconds = config.baseSeconds ?? config.secondsPerPlayer ?? 85;
    const blueCaptain =
      config.captains?.blue && blueMembers.includes(config.captains.blue)
        ? config.captains.blue
        : blueMembers[0]!;

    const teams: Partial<Record<PasapalabraTeamId, TeamInternal>> = {
      blue: {
        id: 'blue',
        name: PASAPALABRA_TEAM_META.blue.name,
        color: PASAPALABRA_TEAM_META.blue.color,
        memberIds: blueMembers,
        captainUid: blueCaptain,
        memberCursor: 0,
        baseSeconds,
        bonusSeconds: 0,
        roscoLabel: blueRosco.label,
        entries: blueRosco.entries,
        statuses: blueRosco.entries.map(() => 'pending'),
        currentLetterIndex: 0,
        correctCount: 0,
        wrongCount: 0,
        remainingMs: baseSeconds * 1000,
        turnStartedAtMs: null,
        deadlineAtMs: null,
        finished: false,
      },
    };

    if (orangeMembers.length > 0) {
      const orangeCaptain =
        config.captains?.orange && orangeMembers.includes(config.captains.orange)
          ? config.captains.orange
          : orangeMembers[0]!;
      teams.orange = {
        id: 'orange',
        name: PASAPALABRA_TEAM_META.orange.name,
        color: PASAPALABRA_TEAM_META.orange.color,
        memberIds: orangeMembers,
        captainUid: orangeCaptain,
        memberCursor: 0,
        baseSeconds,
        bonusSeconds: 0,
        roscoLabel: orangeRosco.label,
        entries: orangeRosco.entries,
        statuses: orangeRosco.entries.map(() => 'pending'),
        currentLetterIndex: 0,
        correctCount: 0,
        wrongCount: 0,
        remainingMs: baseSeconds * 1000,
        turnStartedAtMs: null,
        deadlineAtMs: null,
        finished: false,
      };
    }

    const minigamePlan = buildMinigamePlan(config);

    return {
      phase: minigamePlan.length > 0 ? 'minigame_intro' : 'rosco_intro',
      startedAtMs: ctx.nowMs,
      finishedAtMs: null,
      hostId: ordered[0]?.uid ?? null,
      config: { ...config, controlMode, baseSeconds },
      controlMode,
      presenterUid,
      teamOrder,
      teams,
      minigamePlan,
      currentMinigameIndex: 0,
      minigame: null,
      lastMinigameSummary: null,
      activeTeamId: null,
      transitionPaused: false,
      transitionRemainingMs: 0,
      transitionDeadlineAtMs: null,
      lastAction: null,
      unaDeCuatroPool: shuffle(MINIGAMES_BANK.una_de_cuatro, ctx.rng),
      laPistaPool: shuffle(MINIGAMES_BANK.la_pista, ctx.rng),
      dondeEstanPool: shuffle(MINIGAMES_BANK.donde_estan, ctx.rng),
      cruzadasPool: shuffle(MINIGAMES_BANK.palabras_cruzadas, ctx.rng),
    };
  },

  validateMove(state, userId, move, ctx): ValidationResult {
    if (state.phase === 'finished') {
      return { ok: false, code: 'GAME_FINISHED', message: 'El programa ya ha terminado.' };
    }

    const isPrivileged = userId === state.hostId || (state.presenterUid !== null && userId === state.presenterUid);

    if (move.type === 'start_minigame') {
      if (state.phase !== 'minigame_intro') {
        return { ok: false, code: 'INVALID_PHASE', message: 'No hay prueba lista para iniciar.' };
      }
      if (!isPrivileged && !Object.values(state.teams).some((t) => t?.memberIds.includes(userId))) {
        return { ok: false, code: 'NOT_PLAYER', message: 'No participas en esta sala.' };
      }
      return { ok: true };
    }

    if (move.type === 'advance_stage') {
      const validDuelReveal =
        state.phase === 'minigame_playing' &&
        state.minigame?.kind === 'la_pista' &&
        state.minigame.subPhase === 'duel_reveal';
      if (state.phase !== 'minigame_summary' && !validDuelReveal) {
        return { ok: false, code: 'INVALID_PHASE', message: 'Todavía no puedes avanzar de fase.' };
      }
      return { ok: true };
    }

    if (move.type === 'start_rosco') {
      if (state.phase !== 'rosco_intro') {
        return { ok: false, code: 'INVALID_PHASE', message: 'No toca empezar El Rosco ahora.' };
      }
      if (!isPrivileged && userId !== state.teams.blue?.captainUid) {
        return { ok: false, code: 'HOST_ONLY', message: 'Solo el anfitrión, presentador o capitán azul puede lanzar El Rosco.' };
      }
      return { ok: true };
    }

    if (move.type === 'toggle_pause_transition' || move.type === 'start_next_turn_now') {
      if (state.phase !== 'rosco_transition') {
        return { ok: false, code: 'INVALID_PHASE', message: 'Solo disponible durante la pausa entre turnos.' };
      }
      const inRoom =
        isPrivileged || Object.values(state.teams).some((t) => t?.memberIds.includes(userId));
      if (!inRoom) return { ok: false, code: 'NOT_PLAYER', message: 'No participas en esta sala.' };
      return { ok: true };
    }

    // Minigames
    if (move.type.startsWith('mg_')) {
      if (state.phase !== 'minigame_playing' || !state.minigame) {
        return { ok: false, code: 'INVALID_PHASE', message: 'No hay ninguna prueba previa activa.' };
      }
      const mg = state.minigame;

      if (move.type === 'mg_judge_pista') {
        if (state.controlMode !== 'presenter' || userId !== state.presenterUid) {
          return { ok: false, code: 'PRESENTER_ONLY', message: 'Solo el presentador valora La Pista.' };
        }
        if (mg.kind !== 'la_pista' || mg.subPhase !== 'playing') {
          return { ok: false, code: 'INVALID_PHASE', message: 'La Pista no espera valoración.' };
        }
        return { ok: true };
      }

      if (!canControlMinigame(state, userId)) {
        return { ok: false, code: 'NOT_YOUR_TURN', message: 'En este turno controla otro compañero.' };
      }

      if (move.type === 'mg_start_team_turn') {
        if (
          (mg.kind === 'una_de_cuatro' || mg.kind === 'palabras_cruzadas') &&
          mg.subPhase === 'ready'
        ) {
          return { ok: true };
        }
        return { ok: false, code: 'INVALID_PHASE', message: 'El turno ya está iniciado.' };
      }

      if (move.type === 'mg_pick_option') {
        if (mg.kind !== 'una_de_cuatro' || mg.subPhase !== 'playing') {
          return { ok: false, code: 'INVALID_PHASE', message: 'Una de Cuatro no está activa.' };
        }
        return { ok: true };
      }

      if (move.type === 'mg_submit_pista' || move.type === 'mg_pass_pista') {
        if (mg.kind !== 'la_pista' || mg.subPhase !== 'playing') {
          return { ok: false, code: 'INVALID_PHASE', message: 'La Pista no espera respuesta.' };
        }
        return { ok: true };
      }

      if (move.type === 'mg_pick_panel') {
        if (mg.kind !== 'donde_estan' || mg.subPhase !== 'pick_panel') {
          return { ok: false, code: 'INVALID_PHASE', message: 'No toca elegir panel.' };
        }
        if (!mg.panelChoices.some((p) => p.id === move.panelId)) {
          return { ok: false, code: 'INVALID_PANEL', message: 'Panel no disponible.' };
        }
        return { ok: true };
      }

      if (move.type === 'mg_skip_memorize') {
        if (mg.kind !== 'donde_estan' || mg.subPhase !== 'memorize') {
          return { ok: false, code: 'INVALID_PHASE', message: 'No estás en fase de memorización.' };
        }
        return { ok: true };
      }

      if (move.type === 'mg_pick_tile') {
        if (mg.kind !== 'donde_estan' || mg.subPhase !== 'solving') {
          return { ok: false, code: 'INVALID_PHASE', message: 'Todavía no toca elegir casilla.' };
        }
        if (mg.revealedMask[move.tileIndex]) {
          return { ok: false, code: 'ALREADY_REVEALED', message: 'Esa casilla ya está descubierta.' };
        }
        return { ok: true };
      }

      if (move.type === 'mg_match_pair') {
        if (mg.kind !== 'palabras_cruzadas' || mg.subPhase !== 'playing') {
          return { ok: false, code: 'INVALID_PHASE', message: 'Palabras Cruzadas no está activa.' };
        }
        if (mg.leftMatched[move.leftIndex] || mg.rightMatched[move.rightIndex]) {
          return { ok: false, code: 'ALREADY_MATCHED', message: 'Ese término ya está emparejado.' };
        }
        return { ok: true };
      }
    }

    // Rosco moves
    if (state.phase !== 'rosco_playing') {
      return { ok: false, code: 'INVALID_PHASE', message: 'El Rosco aún no está en juego.' };
    }
    const activeTeam = getActiveRoscoTeam(state);
    if (!activeTeam) {
      return { ok: false, code: 'NO_ACTIVE_TEAM', message: 'No hay equipo activo.' };
    }

    if (state.controlMode === 'presenter') {
      if (userId !== state.presenterUid) {
        return { ok: false, code: 'PRESENTER_ONLY', message: 'Solo el presentador juzga El Rosco.' };
      }
      if (!['judge_correct', 'judge_wrong', 'judge_pass'].includes(move.type)) {
        return { ok: false, code: 'INVALID_MOVE', message: 'Usa Acierto, Fallo o Pasapalabra.' };
      }
      return { ok: true };
    }

    if (userId !== activeTeam.captainUid) {
      return { ok: false, code: 'CAPTAIN_ONLY', message: 'Solo el capitán del equipo activo responde El Rosco.' };
    }
    if (!['submit_answer', 'pass_letter', 'finish_early'].includes(move.type)) {
      return { ok: false, code: 'INVALID_MOVE', message: 'Acción no válida en modo automático.' };
    }
    if (
      activeTeam.deadlineAtMs !== null &&
      ctx.nowMs >= activeTeam.deadlineAtMs &&
      move.type !== 'finish_early'
    ) {
      return { ok: false, code: 'TIME_UP', message: 'Se agotó el tiempo de tu equipo.' };
    }
    return { ok: true };
  },

  applyMove(state, userId, move, ctx): PasapalabraServerState {
    if (move.type === 'start_minigame') {
      const kind = state.minigamePlan[state.currentMinigameIndex]!;
      return {
        ...state,
        phase: 'minigame_playing',
        minigame: initMinigameInternal(state, kind, ctx.rng),
        lastMinigameSummary: null,
      };
    }

    if (move.type === 'advance_stage') {
      if (state.phase === 'minigame_playing' && state.minigame?.kind === 'la_pista') {
        const mg = state.minigame;
        if (mg.duelIndex + 1 < mg.cards.length) {
          let nextState = state;
          for (const tid of state.teamOrder) nextState = rotateTeamInState(nextState, tid);
          const starter = state.teamOrder[(mg.duelIndex + 1) % state.teamOrder.length]!;
          return {
            ...nextState,
            minigame: {
              ...mg,
              duelIndex: mg.duelIndex + 1,
              activeTeamId: starter,
              blueActorUid: getActiveMember(nextState.teams.blue),
              orangeActorUid: getActiveMember(nextState.teams.orange),
              clueLevel: 1,
              isRebound: false,
              subPhase: 'playing',
              revealedAnswer: null,
              winnerTeamId: null,
              secondsAwarded: 0,
            },
          };
        }
        let nextState = state;
        for (const tid of state.teamOrder) nextState = rotateTeamInState(nextState, tid);
        return finalizeMinigame(nextState, 'la_pista', mg.totals);
      }

      // From minigame_summary
      const nextIdx = state.currentMinigameIndex + 1;
      if (nextIdx >= state.minigamePlan.length) {
        return { ...state, phase: 'rosco_intro', minigame: null };
      }
      return { ...state, phase: 'minigame_intro', currentMinigameIndex: nextIdx, minigame: null };
    }

    if (move.type === 'start_rosco') {
      const nextTeams: Partial<Record<PasapalabraTeamId, TeamInternal>> = {};
      for (const id of state.teamOrder) {
        const t = state.teams[id]!;
        nextTeams[id] = {
          ...t,
          remainingMs: (t.baseSeconds + t.bonusSeconds) * 1000,
          turnStartedAtMs: null,
          deadlineAtMs: null,
          finished: false,
        };
      }
      return startRoscoTurn(
        { ...state, teams: nextTeams, lastMinigameSummary: null, minigame: null },
        state.teamOrder[0]!,
        ctx.nowMs
      );
    }

    if (move.type === 'toggle_pause_transition') {
      if (state.transitionPaused) {
        return {
          ...state,
          transitionPaused: false,
          transitionDeadlineAtMs: ctx.nowMs + Math.max(1000, state.transitionRemainingMs),
        };
      }
      const left = state.transitionDeadlineAtMs
        ? Math.max(1000, state.transitionDeadlineAtMs - ctx.nowMs)
        : state.transitionRemainingMs;
      return {
        ...state,
        transitionPaused: true,
        transitionRemainingMs: left,
        transitionDeadlineAtMs: null,
      };
    }

    if (move.type === 'start_next_turn_now') {
      const target = state.activeTeamId ?? state.teamOrder[0]!;
      return startRoscoTurn(state, target, ctx.nowMs);
    }

    // Minigames
    if (move.type.startsWith('mg_') && state.minigame) {
      const mg = state.minigame;

      if (move.type === 'mg_start_team_turn') {
        if (mg.kind === 'una_de_cuatro') {
          return {
            ...state,
            minigame: { ...mg, subPhase: 'playing', deadlineAtMs: ctx.nowMs + UNA_DE_CUATRO_MS },
          };
        }
        if (mg.kind === 'palabras_cruzadas') {
          return {
            ...state,
            minigame: { ...mg, subPhase: 'playing', deadlineAtMs: ctx.nowMs + PALABRAS_CRUZADAS_MS },
          };
        }
      }

      if (move.type === 'mg_pick_option' && mg.kind === 'una_de_cuatro') {
        const activeTeamId = state.teamOrder[mg.teamStep]!;
        const set = mg.setByTeam[activeTeamId]!;
        const clue = set.clues[mg.clueIndex]!;
        const correct = move.optionIndex === clue.correctIndex;
        const earned = mg.secondsEarnedThisTeam + (correct ? 2 : 0);
        const nextClueIndex = mg.clueIndex + 1;
        const updatedMg = {
          ...mg,
          clueIndex: nextClueIndex,
          secondsEarnedThisTeam: earned,
          lastResult: {
            correct,
            answer: set.options[clue.correctIndex]!,
            atMs: ctx.nowMs,
          },
        };
        if (nextClueIndex >= set.clues.length) {
          return finishTeamMinigameTurn(state, updatedMg, earned, ctx.rng);
        }
        return { ...state, minigame: updatedMg };
      }

      if (
        (move.type === 'mg_submit_pista' || move.type === 'mg_pass_pista' || move.type === 'mg_judge_pista') &&
        mg.kind === 'la_pista'
      ) {
        const card = mg.cards[mg.duelIndex]!;
        const isCorrect =
          move.type === 'mg_judge_pista'
            ? move.correct
            : move.type === 'mg_submit_pista'
              ? fuzzyMatchSpanish(move.answer, card.answer, card.aliases ?? [])
              : false;

        if (isCorrect) {
          const pts = Math.max(1, 6 - mg.clueLevel);
          const nextState = addTeamBonus(state, mg.activeTeamId, pts);
          return {
            ...nextState,
            minigame: {
              ...mg,
              subPhase: 'duel_reveal',
              revealedAnswer: card.answer,
              winnerTeamId: mg.activeTeamId,
              secondsAwarded: pts,
              totals: { ...mg.totals, [mg.activeTeamId]: mg.totals[mg.activeTeamId] + pts },
            },
          };
        }

        const otherId = getOtherTeam(state, mg.activeTeamId);
        if (!mg.isRebound && otherId) {
          return {
            ...state,
            minigame: { ...mg, activeTeamId: otherId, isRebound: true },
          };
        }

        if (mg.clueLevel < 5) {
          const starter = state.teamOrder[mg.duelIndex % state.teamOrder.length]!;
          const nextTeam = mg.clueLevel % 2 === 0 ? starter : (getOtherTeam(state, starter) ?? starter);
          return {
            ...state,
            minigame: {
              ...mg,
              clueLevel: mg.clueLevel + 1,
              activeTeamId: nextTeam,
              isRebound: false,
            },
          };
        }

        return {
          ...state,
          minigame: {
            ...mg,
            subPhase: 'duel_reveal',
            revealedAnswer: card.answer,
            winnerTeamId: null,
            secondsAwarded: 0,
          },
        };
      }

      if (move.type === 'mg_pick_panel' && mg.kind === 'donde_estan') {
        const panel = mg.panelChoices.find((p) => p.id === move.panelId)!;
        return {
          ...state,
          minigame: {
            ...mg,
            selectedPanel: panel,
            subPhase: 'memorize',
            revealedMask: Array(9).fill(false),
            targetOrder: shuffle([...panel.words], ctx.rng),
            targetCursor: 0,
            currentStreak: 0,
            bestStreak: 0,
            deadlineAtMs: ctx.nowMs + DONDE_ESTAN_MEMORIZE_MS,
            lastWrongTile: null,
          },
        };
      }

      if (move.type === 'mg_skip_memorize' && mg.kind === 'donde_estan') {
        return {
          ...state,
          minigame: {
            ...mg,
            subPhase: 'solving',
            deadlineAtMs: ctx.nowMs + DONDE_ESTAN_SOLVE_MS,
          },
        };
      }

      if (move.type === 'mg_pick_tile' && mg.kind === 'donde_estan' && mg.selectedPanel) {
        const word = mg.selectedPanel.words[move.tileIndex]!;
        const target = mg.targetOrder[mg.targetCursor]!;
        if (word === target) {
          const revealedMask = [...mg.revealedMask];
          revealedMask[move.tileIndex] = true;
          const streak = mg.currentStreak + 1;
          const best = Math.max(mg.bestStreak, streak);
          const earned = best >= 9 ? 10 : best;
          const updatedMg = {
            ...mg,
            revealedMask,
            targetCursor: mg.targetCursor + 1,
            currentStreak: streak,
            bestStreak: best,
            secondsEarnedThisTeam: earned,
            lastWrongTile: null,
          };
          if (streak >= 9) {
            return finishTeamMinigameTurn(state, updatedMg, 10, ctx.rng);
          }
          return { ...state, minigame: updatedMg };
        }

        // Fallo: se vuelve a tapar todo y reinicia racha
        return {
          ...state,
          minigame: {
            ...mg,
            revealedMask: Array(9).fill(false),
            targetCursor: 0,
            currentStreak: 0,
            lastWrongTile: { index: move.tileIndex, word, atMs: ctx.nowMs },
          },
        };
      }

      if (move.type === 'mg_match_pair' && mg.kind === 'palabras_cruzadas') {
        const activeTeamId = state.teamOrder[mg.teamStep]!;
        const panel = mg.panelByTeam[activeTeamId]!;
        const origRightPairIdx = mg.rightOrder[move.rightIndex]!;
        const matched = origRightPairIdx === move.leftIndex;

        if (matched) {
          const leftMatched = [...mg.leftMatched];
          const rightMatched = [...mg.rightMatched];
          leftMatched[move.leftIndex] = true;
          rightMatched[move.rightIndex] = true;
          const earned = mg.secondsEarnedThisTeam + 2;
          const allDone = leftMatched.every(Boolean);
          const updatedMg = {
            ...mg,
            leftMatched,
            rightMatched,
            secondsEarnedThisTeam: earned,
            lastResult: {
              correct: true,
              leftText: panel.pairs[move.leftIndex]!.left,
              rightText: panel.pairs[origRightPairIdx]!.right,
              atMs: ctx.nowMs,
            },
          };
          if (allDone) {
            return finishTeamMinigameTurn(state, updatedMg, earned, ctx.rng);
          }
          return { ...state, minigame: updatedMg };
        }

        return {
          ...state,
          minigame: {
            ...mg,
            lastResult: {
              correct: false,
              leftText: panel.pairs[move.leftIndex]!.left,
              rightText: panel.pairs[origRightPairIdx]!.right,
              atMs: ctx.nowMs,
            },
          },
        };
      }
    }

    // Rosco moves (ambos modos: auto y presenter)
    const team = getActiveRoscoTeam(state)!;
    const entry = team.entries[team.currentLetterIndex]!;
    const remainingMs =
      team.deadlineAtMs !== null ? Math.max(0, team.deadlineAtMs - ctx.nowMs) : team.remainingMs;

    if (move.type === 'finish_early') {
      const updatedState: PasapalabraServerState = {
        ...state,
        teams: {
          ...state.teams,
          [team.id]: {
            ...team,
            remainingMs,
            finished: true,
            turnStartedAtMs: null,
            deadlineAtMs: null,
          },
        },
      };
      return enterRoscoTransitionOrStay(updatedState, team.id, ctx.nowMs);
    }

    let outcome: 'correct' | 'wrong' | 'passed' = 'passed';
    if (move.type === 'judge_correct') outcome = 'correct';
    else if (move.type === 'judge_wrong') outcome = 'wrong';
    else if (move.type === 'judge_pass' || move.type === 'pass_letter') outcome = 'passed';
    else if (move.type === 'submit_answer') {
      outcome = fuzzyMatchSpanish(move.answer, entry.answer, entry.aliases) ? 'correct' : 'wrong';
    }

    const statuses = [...team.statuses];
    statuses[team.currentLetterIndex] = outcome;
    const nextIdx = findNextOpenIndex(statuses, team.currentLetterIndex);
    const finished = nextIdx === null || remainingMs <= 0;

    const updatedTeam: TeamInternal = {
      ...team,
      statuses,
      correctCount: team.correctCount + (outcome === 'correct' ? 1 : 0),
      wrongCount: team.wrongCount + (outcome === 'wrong' ? 1 : 0),
      currentLetterIndex: nextIdx ?? team.currentLetterIndex,
      remainingMs,
      finished,
      turnStartedAtMs: !finished && outcome === 'correct' ? ctx.nowMs : null,
      deadlineAtMs: !finished && outcome === 'correct' ? ctx.nowMs + remainingMs : null,
    };

    const nextState: PasapalabraServerState = {
      ...state,
      teams: {
        ...state.teams,
        [team.id]: updatedTeam,
      },
      lastAction: {
        teamId: team.id,
        uid: userId,
        letter: entry.letter,
        outcome,
        ...(outcome !== 'passed' ? { answerRevealed: entry.answer } : {}),
        atMs: ctx.nowMs,
      },
    };

    if (outcome === 'correct' && !finished) {
      return nextState;
    }

    return enterRoscoTransitionOrStay(nextState, team.id, ctx.nowMs);
  },

  resolveTimeout(state, ctx): PasapalabraServerState | null {
    if (state.phase === 'finished') return null;

    if (state.phase === 'minigame_playing' && state.minigame) {
      const mg = state.minigame;
      if (mg.kind === 'una_de_cuatro' && mg.subPhase === 'playing' && mg.deadlineAtMs !== null && ctx.nowMs >= mg.deadlineAtMs) {
        return finishTeamMinigameTurn(state, mg, mg.secondsEarnedThisTeam, ctx.rng);
      }
      if (mg.kind === 'palabras_cruzadas' && mg.subPhase === 'playing' && mg.deadlineAtMs !== null && ctx.nowMs >= mg.deadlineAtMs) {
        return finishTeamMinigameTurn(state, mg, mg.secondsEarnedThisTeam, ctx.rng);
      }
      if (mg.kind === 'donde_estan' && mg.deadlineAtMs !== null && ctx.nowMs >= mg.deadlineAtMs) {
        if (mg.subPhase === 'memorize') {
          return {
            ...state,
            minigame: { ...mg, subPhase: 'solving', deadlineAtMs: ctx.nowMs + DONDE_ESTAN_SOLVE_MS },
          };
        }
        if (mg.subPhase === 'solving') {
          const earned = mg.bestStreak >= 9 ? 10 : mg.bestStreak;
          return finishTeamMinigameTurn(state, mg, earned, ctx.rng);
        }
      }
      return null;
    }

    if (state.phase === 'rosco_transition') {
      if (state.transitionPaused || state.transitionDeadlineAtMs === null) return null;
      if (ctx.nowMs < state.transitionDeadlineAtMs) return null;
      return startRoscoTurn(state, state.activeTeamId ?? state.teamOrder[0]!, ctx.nowMs);
    }

    if (state.phase === 'rosco_playing') {
      const team = getActiveRoscoTeam(state);
      if (!team || team.deadlineAtMs === null || ctx.nowMs < team.deadlineAtMs) return null;
      const updatedState: PasapalabraServerState = {
        ...state,
        teams: {
          ...state.teams,
          [team.id]: {
            ...team,
            remainingMs: 0,
            finished: true,
            turnStartedAtMs: null,
            deadlineAtMs: null,
          },
        },
        lastAction: {
          teamId: team.id,
          uid: team.captainUid,
          letter: team.entries[team.currentLetterIndex]?.letter ?? '—',
          outcome: 'timeout',
          atMs: ctx.nowMs,
        },
      };
      return enterRoscoTransitionOrStay(updatedState, team.id, ctx.nowMs);
    }

    return null;
  },

  checkWinner(state): WinnerCheckResult | null {
    if (state.phase !== 'finished') return null;
    const ranked = buildRankedTeams(state);
    const best = ranked[0];
    const placements: NonNullable<WinnerCheckResult['placements']> = [];
    ranked.forEach((team, idx) => {
      for (const uid of team.memberIds) {
        placements.push({
          uid,
          rank: idx + 1,
          score: team.correctCount,
          label: `${team.name} · ${team.correctCount} ac. · ${team.wrongCount} fallos`,
        });
      }
    });

    return {
      finished: true,
      winnerIds: best ? [...best.memberIds] : [],
      placements,
      summary: best
        ? `¡Gana ${best.name} con ${best.correctCount} aciertos en El Rosco!`
        : 'Programa finalizado.',
    };
  },

  projectPublicState(state): PasapalabraPublicState {
    const projectedTeams: Partial<Record<PasapalabraTeamId, PasapalabraTeamPublicState>> = {};
    for (const id of state.teamOrder) {
      const t = state.teams[id];
      if (!t) continue;
      projectedTeams[id] = {
        id: t.id,
        name: t.name,
        color: t.color,
        memberIds: t.memberIds,
        captainUid: t.captainUid,
        activeMemberUid: getActiveMember(t),
        baseSeconds: t.baseSeconds,
        bonusSeconds: t.bonusSeconds,
        totalStartSeconds: t.baseSeconds + t.bonusSeconds,
        rosco: {
          label: t.roscoLabel,
          letters: t.entries.map((e) => ({ letter: e.letter, mode: e.mode })),
          statuses: t.statuses,
          currentLetterIndex: t.currentLetterIndex,
          correctCount: t.correctCount,
          wrongCount: t.wrongCount,
          remainingMs: t.remainingMs,
          turnStartedAtMs: t.turnStartedAtMs,
          deadlineAtMs: t.deadlineAtMs,
          finished: t.finished,
        },
      };
    }

    let currentClue: PasapalabraPublicState['currentClue'] = null;
    if (state.phase === 'rosco_playing' && state.activeTeamId) {
      const team = state.teams[state.activeTeamId];
      const entry = team?.entries[team.currentLetterIndex];
      if (team && entry) {
        currentClue = {
          teamId: team.id,
          letter: entry.letter,
          mode: entry.mode,
          clue: entry.clue,
        };
      }
    }

    let revealedRoscos: PasapalabraPublicState['revealedRoscos'] = null;
    if (state.phase === 'finished') {
      revealedRoscos = {};
      for (const id of state.teamOrder) {
        const t = state.teams[id];
        if (t) {
          revealedRoscos[id] = t.entries.map((e) => ({ letter: e.letter, answer: e.answer }));
        }
      }
    }

    return {
      phase: state.phase,
      controlMode: state.controlMode,
      presenterUid: state.presenterUid,
      teamOrder: state.teamOrder,
      teams: projectedTeams,
      minigamePlan: state.minigamePlan,
      currentMinigameIndex: state.currentMinigameIndex,
      minigame: projectMinigame(state),
      lastMinigameSummary: state.lastMinigameSummary,
      activeTeamId: state.activeTeamId,
      transitionPaused: state.transitionPaused,
      transitionRemainingMs: state.transitionRemainingMs,
      transitionDeadlineAtMs: state.transitionDeadlineAtMs,
      currentClue,
      lastAction: state.lastAction,
      revealedRoscos,
    };
  },

  projectPlayerSecret(state, userId): PasapalabraPlayerSecret | null {
    if (state.controlMode === 'presenter' && userId === state.presenterUid) {
      let presenterMinigameAnswer: PasapalabraPlayerSecret['presenterMinigameAnswer'] = null;
      if (state.phase === 'minigame_playing' && state.minigame) {
        const mg = state.minigame;
        if (mg.kind === 'la_pista') {
          const card = mg.cards[mg.duelIndex]!;
          presenterMinigameAnswer = {
            label: 'Respuesta de La Pista',
            answer: card.answer,
            aliases: card.aliases ?? [],
          };
        } else if (mg.kind === 'una_de_cuatro' && mg.subPhase === 'playing') {
          const tid = state.teamOrder[mg.teamStep]!;
          const set = mg.setByTeam[tid]!;
          const clue = set.clues[mg.clueIndex];
          if (clue) {
            presenterMinigameAnswer = {
              label: 'Opción correcta',
              answer: set.options[clue.correctIndex]!,
            };
          }
        }
      }

      const activeTeam = getActiveRoscoTeam(state);
      const entry = activeTeam?.entries[activeTeam.currentLetterIndex] ?? null;
      const allEntries: NonNullable<PasapalabraPlayerSecret['presenterRoscoAllEntries']> = {};
      for (const id of state.teamOrder) {
        const t = state.teams[id];
        if (t) {
          allEntries[id] = t.entries.map((e) => ({
            letter: e.letter,
            mode: e.mode,
            clue: e.clue,
            answer: e.answer,
          }));
        }
      }

      return {
        role: 'presenter',
        presenterMinigameAnswer,
        presenterRoscoEntry:
          state.phase === 'rosco_playing' && activeTeam && entry
            ? {
                teamId: activeTeam.id,
                letter: entry.letter,
                mode: entry.mode,
                clue: entry.clue,
                answer: entry.answer,
                aliases: entry.aliases,
              }
            : null,
        presenterRoscoAllEntries: allEntries,
      };
    }

    return { role: 'contestant' };
  },

  getTurnSummary(state): TurnSummary {
    if (state.phase === 'finished') {
      return { activePlayerIds: [], phase: 'finished', turnNumber: state.minigamePlan.length + 1, deadlineAtMs: null };
    }
    if (state.phase === 'minigame_playing' && state.minigame) {
      const actor = getCurrentMinigameActor(state);
      const deadline =
        state.minigame.kind === 'la_pista' ? null : state.minigame.deadlineAtMs;
      return {
        activePlayerIds: actor?.uid ? [actor.uid] : [],
        phase: state.phase,
        turnNumber: state.currentMinigameIndex + 1,
        deadlineAtMs: deadline,
      };
    }
    if (state.phase === 'rosco_transition') {
      return {
        activePlayerIds: state.activeTeamId && state.teams[state.activeTeamId]
          ? [state.teams[state.activeTeamId]!.captainUid]
          : [],
        phase: state.phase,
        turnNumber: state.minigamePlan.length + 1,
        deadlineAtMs: state.transitionDeadlineAtMs,
      };
    }
    if (state.phase === 'rosco_playing') {
      const activeTeam = getActiveRoscoTeam(state);
      return {
        activePlayerIds:
          state.controlMode === 'presenter' && state.presenterUid
            ? [state.presenterUid]
            : activeTeam
              ? [activeTeam.captainUid]
              : [],
        phase: state.phase,
        turnNumber: state.minigamePlan.length + 1,
        deadlineAtMs: activeTeam?.deadlineAtMs ?? null,
      };
    }
    return {
      activePlayerIds: state.hostId ? [state.hostId] : [],
      phase: state.phase,
      turnNumber: state.currentMinigameIndex + 1,
      deadlineAtMs: null,
    };
  },

  extractMatchResult(state, players, ctx): MatchResult | null {
    if (state.phase !== 'finished') return null;
    const ranked = buildRankedTeams(state);
    const metaByUid = new Map<string, { rank: number; won: boolean; score: number; accuracy: number; timeMs: number }>();

    ranked.forEach((team, idx) => {
      const total = team.entries.length || 1;
      for (const uid of team.memberIds) {
        metaByUid.set(uid, {
          rank: idx + 1,
          won: idx === 0,
          score: team.correctCount,
          accuracy: team.correctCount / total,
          timeMs: Math.max(0, (team.baseSeconds + team.bonusSeconds) * 1000 - team.remainingMs),
        });
      }
    });

    const contestants = players.filter((p) => metaByUid.has(p.uid));
    return {
      kind: 'competitive',
      gameType: 'pasapalabra',
      scoringCategory: 'puzzle_quiz',
      durationMs: Math.max(0, (state.finishedAtMs ?? ctx.nowMs) - state.startedAtMs),
      placements: contestants.map((p) => {
        const entry = metaByUid.get(p.uid)!;
        return {
          uid: p.uid,
          isGuest: p.isGuest,
          rank: entry.rank,
          won: entry.won,
          score: entry.score,
          accuracy: entry.accuracy,
          timeMs: entry.timeMs,
        };
      }),
    };
  },

  onPlayerLeave(state, userId, ctx): PasapalabraServerState {
    if (state.phase === 'finished') return state;
    if (state.controlMode === 'presenter' && userId === state.presenterUid) {
      return finishGame(state, ctx.nowMs);
    }

    const nextTeams: Partial<Record<PasapalabraTeamId, TeamInternal>> = {};
    const remainingOrder: PasapalabraTeamId[] = [];

    for (const id of state.teamOrder) {
      const t = state.teams[id];
      if (!t) continue;
      const filtered = t.memberIds.filter((uid) => uid !== userId);
      if (filtered.length === 0) continue;
      remainingOrder.push(id);
      nextTeams[id] = {
        ...t,
        memberIds: filtered,
        captainUid: filtered.includes(t.captainUid) ? t.captainUid : filtered[0]!,
        memberCursor: t.memberCursor % filtered.length,
      };
    }

    if (remainingOrder.length === 0 || (state.teamOrder.length >= 2 && remainingOrder.length < 2)) {
      return finishGame({ ...state, teamOrder: remainingOrder, teams: nextTeams }, ctx.nowMs);
    }

    return {
      ...state,
      teamOrder: remainingOrder,
      teams: nextTeams,
    };
  },
};
