import { describe, expect, it } from 'vitest';
import type { RoomPlayer } from '@salon/shared';
import { formatYearLabel, HISTORY_EVENTS } from './decks.js';
import { coopHistoryEngine } from './engine.js';

const PLAYERS: RoomPlayer[] = [
  { uid: 'u1', displayName: 'Ana', photoURL: null, isGuest: false, order: 0, teamId: null, ready: true, joinedAtMs: 1000 },
  { uid: 'u2', displayName: 'Beto', photoURL: null, isGuest: false, order: 1, teamId: null, ready: true, joinedAtMs: 1000 },
];

describe('coopHistoryEngine', () => {
  it('garantiza años estrictamente únicos en los 72 hitos históricos', () => {
    const years = new Set(HISTORY_EVENTS.map((e) => e.year));
    expect(HISTORY_EVENTS.length).toBe(72);
    expect(years.size).toBe(HISTORY_EVENTS.length);
  });

  it('valida timeline con pista direccional y victoria al 100 %', () => {
    const cfg = coopHistoryEngine.parseConfig({ mode: 'timeline', itemCount: 10, lives: 3 });
    let state = coopHistoryEngine.initState(PLAYERS, cfg, { nowMs: 1000, rng: () => 0.15 });
    expect(state.timeline).toHaveLength(2);

    // Colocar cada carta en su posición exacta
    for (let i = 0; i < 10; i++) {
      const nextId = state.sharedQueue[0]!;
      const ev = state.eventsById[nextId]!;
      const correctIdx = state.timeline.findIndex((t) => ev.year < t.year);
      const slot = correctIdx === -1 ? state.timeline.length : correctIdx;

      if (i === 0) {
        const wrongSlot = slot === 0 ? state.timeline.length : 0;
        state = coopHistoryEngine.applyMove(state, 'u1', { type: 'place_on_timeline', eventId: nextId, insertIndex: wrongSlot }, { nowMs: 2000, rng: () => 0.15 });
        expect(state.lives).toBe(2);
        expect(state.lastFeedback?.message).toMatch(/Ocurrió (antes|después)/);
      }

      state = coopHistoryEngine.applyMove(state, 'u2', { type: 'place_on_timeline', eventId: nextId, insertIndex: slot }, { nowMs: 3000 + i * 1000, rng: () => 0.15 });
    }

    expect(state.phase).toBe('finished');
    expect(state.perfectClear).toBe(true);
  });

  it('resuelve match_dates en lotes de 5 y redistribuye en asymmetric_lots al abandonar', () => {
    const cfg = coopHistoryEngine.parseConfig({ mode: 'match_dates', itemCount: 10, distributionMode: 'asymmetric_lots' });
    let state = coopHistoryEngine.initState(PLAYERS, cfg, { nowMs: 1000, rng: () => 0.4 });
    expect(state.batches).toHaveLength(2);

    state = coopHistoryEngine.onPlayerLeave(state, 'u2', { nowMs: 2000, rng: () => 0.4 });
    for (const batchIdx of [0, 1]) {
      expect(state.batchIndex).toBe(batchIdx);
      const ids = [...state.batches[batchIdx]!];
      for (const id of ids) {
        const yearLabel = formatYearLabel(state.eventsById[id]!.year);
        state = coopHistoryEngine.applyMove(state, 'u1', { type: 'match_date', eventId: id, yearLabel }, { nowMs: 3000, rng: () => 0.4 });
      }
    }
    expect(state.phase).toBe('finished');
    expect(state.perfectClear).toBe(true);
  });
});
