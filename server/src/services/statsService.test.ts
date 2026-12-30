import { describe, expect, it } from 'vitest';
import type { RawGameStat, SeasonGameRankingDoc } from '@salon/shared';
import {
  computeCopaStandings,
  computeGameLeaderboard,
  formatSeasonLabel,
  getSeasonId,
  mergeGroupRecord,
  mergeRawGameStat,
} from './statsService.js';

describe('statsService', () => {
  it('genera IDs de temporada mensuales en formato YYYY-MM', () => {
    const id = getSeasonId(Date.UTC(2026, 11, 28, 1, 0, 0));
    expect(id).toBe('2026-12');
    expect(formatSeasonLabel('2026-12')).toBe('Diciembre 2026');
    expect(formatSeasonLabel('all-time')).toContain('Salón de la Fama');
  });

  it('marca como provisionales los party_board con menos de 3 partidas y ordena puzzle_quiz por mejor marca', () => {
    const rawParty: Record<string, RawGameStat> = {
      a: mergeRawGameStat(undefined, {
        uid: 'a', displayName: 'Ana', photoURL: null, gameType: 'impostor', scoringCategory: 'party_board', rank: 1, won: true, nowMs: 1,
      }),
      b: [1, 2, 3].reduce<RawGameStat | undefined>(
        (acc, _) =>
          mergeRawGameStat(acc, {
            uid: 'b', displayName: 'Beto', photoURL: null, gameType: 'impostor', scoringCategory: 'party_board', rank: 2, won: false, nowMs: 1,
          }),
        undefined
      )!,
    };
    const partyBoard = computeGameLeaderboard('impostor', 'party_board', rawParty);
    expect(partyBoard[0]?.uid).toBe('b');
    expect(partyBoard[0]?.provisional).toBe(false);
    expect(partyBoard[1]?.uid).toBe('a');
    expect(partyBoard[1]?.provisional).toBe(true);

    const rawWordle: Record<string, RawGameStat> = {
      x: mergeRawGameStat(undefined, {
        uid: 'x', displayName: 'X', photoURL: null, gameType: 'wordle-race', scoringCategory: 'puzzle_quiz', rank: 1, won: true, attempts: 4, timeMs: 30000, nowMs: 1,
      }),
      y: mergeRawGameStat(undefined, {
        uid: 'y', displayName: 'Y', photoURL: null, gameType: 'wordle-race', scoringCategory: 'puzzle_quiz', rank: 1, won: true, attempts: 3, timeMs: 50000, nowMs: 1,
      }),
    };
    const wordleBoard = computeGameLeaderboard('wordle-race', 'puzzle_quiz', rawWordle);
    expect(wordleBoard[0]?.uid).toBe('y');
    expect(wordleBoard[1]?.uid).toBe('x');
  });

  it('calcula la Copa del Salón sumando 5 / 3 / 1 puntos por puesto en cada juego', () => {
    const games: SeasonGameRankingDoc[] = [
      {
        seasonId: '2026-12',
        gameType: 'wordle-race',
        scoringCategory: 'puzzle_quiz',
        minMatchesForRank: 1,
        updatedAtMs: 1,
        rawByUser: {},
        rankings: [
          { uid: 'u1', displayName: 'Ana', photoURL: null, rank: 1, provisional: false, played: 1, wins: 1, podiums: 1, winRate: 1, avgRank: 1, elo: 1000, bestScore: 400, bestTimeMs: 10000, bestAttempts: 3, avgAccuracy: 1, metricLabel: '' },
          { uid: 'u2', displayName: 'Beto', photoURL: null, rank: 2, provisional: false, played: 1, wins: 0, podiums: 1, winRate: 0, avgRank: 2, elo: 1000, bestScore: 300, bestTimeMs: 20000, bestAttempts: 4, avgAccuracy: 1, metricLabel: '' },
        ],
      },
      {
        seasonId: '2026-12',
        gameType: 'trivial',
        scoringCategory: 'puzzle_quiz',
        minMatchesForRank: 1,
        updatedAtMs: 1,
        rawByUser: {},
        rankings: [
          { uid: 'u2', displayName: 'Beto', photoURL: null, rank: 1, provisional: false, played: 1, wins: 1, podiums: 1, winRate: 1, avgRank: 1, elo: 1000, bestScore: 2000, bestTimeMs: 3000, bestAttempts: null, avgAccuracy: 1, metricLabel: '' },
          { uid: 'u3', displayName: 'Clara', photoURL: null, rank: 2, provisional: false, played: 1, wins: 0, podiums: 1, winRate: 0, avgRank: 2, elo: 1000, bestScore: 1500, bestTimeMs: 5000, bestAttempts: null, avgAccuracy: 0.8, metricLabel: '' },
          { uid: 'u1', displayName: 'Ana', photoURL: null, rank: 3, provisional: false, played: 1, wins: 0, podiums: 1, winRate: 0, avgRank: 3, elo: 1000, bestScore: 1000, bestTimeMs: 6000, bestAttempts: null, avgAccuracy: 0.6, metricLabel: '' },
        ],
      },
    ];

    const standings = computeCopaStandings('2026-12', games, 1);
    expect(standings[0]?.uid).toBe('u2');
    expect(standings[0]?.medalPoints).toBe(8); // 3 + 5
    expect(standings[1]?.uid).toBe('u1');
    expect(standings[1]?.medalPoints).toBe(6); // 5 + 1
    expect(standings[2]?.uid).toBe('u3');
    expect(standings[2]?.medalPoints).toBe(3); // 3
  });

  it('registra empates en duelos 1v1 sin sumar derrotas y calcula Elo en metricLabel', () => {
    const raw: Record<string, RawGameStat> = {
      a: mergeRawGameStat(undefined, {
        uid: 'a', displayName: 'Ana', photoURL: null, gameType: 'ajedrez', scoringCategory: 'duel', rank: 1, won: false, drew: true, eloDelta: 0, nowMs: 1,
      }),
      b: mergeRawGameStat(undefined, {
        uid: 'b', displayName: 'Beto', photoURL: null, gameType: 'ajedrez', scoringCategory: 'duel', rank: 1, won: true, eloDelta: 16, nowMs: 1,
      }),
    };
    const board = computeGameLeaderboard('ajedrez', 'duel', raw);
    expect(board[0]?.uid).toBe('b');
    expect(board[0]?.metricLabel).toContain('1V/0D');
    expect(board[1]?.uid).toBe('a');
    expect(board[1]?.metricLabel).toContain('0V/1E/0D');
  });

  it('acumula récords grupales, rachas e insignias en mergeGroupRecord', () => {
    const r1 = mergeGroupRecord(null, 'coop-geo', {
      matchId: 'm1', roomCode: 'AAAAAA', completedPct: 100, perfectClear: true, durationMs: 150_000, score: 1200, livesRemaining: 4, participantNames: ['Ana', 'Luis'], finishedAtMs: 1000,
    }, 1000);
    expect(r1.totalRuns).toBe(1);
    expect(r1.perfectClears).toBe(1);
    expect(r1.currentStreak).toBe(1);
    expect(r1.bestTimeMs).toBe(150_000);
    expect(r1.badges).toContain('Primera victoria');
    expect(r1.badges).toContain('Contrarreloj');
    expect(r1.badges).toContain('Sin apenas rasguños');

    const r2 = mergeGroupRecord(r1, 'coop-geo', {
      matchId: 'm2', roomCode: 'BBBBBB', completedPct: 60, perfectClear: false, durationMs: 40_000, score: 500, livesRemaining: 0, participantNames: ['Ana', 'Luis'], finishedAtMs: 2000,
    }, 2000);
    expect(r2.totalRuns).toBe(2);
    expect(r2.currentStreak).toBe(0);
    expect(r2.longestStreak).toBe(1);
    // El fallo rápido NO reemplaza bestTimeMs
    expect(r2.bestTimeMs).toBe(150_000);
    expect(r2.topRuns[0]?.matchId).toBe('m1');
  });

  it('ordena connections-race por mejor puntuación y desempata por menor tiempo', () => {
    const base = {
      displayName: 'Jugador',
      photoURL: null,
      gameType: 'connections-race' as const,
      scoringCategory: 'puzzle_quiz' as const,
      played: 1,
      wins: 1,
      podiums: 1,
      losses: 0,
      draws: 0,
      elo: 1000,
      rankSum: 1,
      bestAttempts: null,
      accuracySum: 1,
      accuracyCount: 1,
      updatedAtMs: 1000,
    };
    const board = computeGameLeaderboard('connections-race', 'puzzle_quiz', {
      u1: { ...base, uid: 'u1', displayName: 'Ana', bestScore: 950, bestTimeMs: 90_000 },
      u2: { ...base, uid: 'u2', displayName: 'Beto', bestScore: 1080, bestTimeMs: 110_000 },
      u3: { ...base, uid: 'u3', displayName: 'Clara', bestScore: 1080, bestTimeMs: 75_000 },
    });
    expect(board.map((r) => r.uid)).toEqual(['u3', 'u2', 'u1']);
    expect(board[0]?.metricLabel).toBe('Mejor: 1080 pts · 1:15');
  });
});
