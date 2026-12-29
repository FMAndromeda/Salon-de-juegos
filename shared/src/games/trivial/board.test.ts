import { describe, expect, it } from 'vitest';
import {
  TRIVIAL_BOARD_MAP,
  TRIVIAL_BOARD_SPACES,
  getReachableTrivialSpaces,
} from './board.js';

describe('trivial board graph', () => {
  it('contiene exactamente 73 casillas con 6 quesitos y 12 vuelve a tirar', () => {
    expect(TRIVIAL_BOARD_SPACES.length).toBe(73);
    expect(TRIVIAL_BOARD_SPACES.filter((s) => s.kind === 'hub')).toHaveLength(1);
    expect(TRIVIAL_BOARD_SPACES.filter((s) => s.kind === 'wedge')).toHaveLength(6);
    expect(TRIVIAL_BOARD_SPACES.filter((s) => s.kind === 'roll_again')).toHaveLength(12);
    expect(TRIVIAL_BOARD_SPACES.filter((s) => s.kind === 'normal')).toHaveLength(54);
  });

  it('mantiene adyacencia simétrica sin auto-enlaces', () => {
    for (const space of TRIVIAL_BOARD_SPACES) {
      expect(space.neighbors.includes(space.id)).toBe(false);
      for (const n of space.neighbors) {
        const target = TRIVIAL_BOARD_MAP.get(n);
        expect(target).toBeDefined();
        expect(target!.neighbors.includes(space.id)).toBe(true);
      }
    }
  });

  it('calcula destinos exactos sin retroceso desde el centro y el anillo', () => {
    expect(getReachableTrivialSpaces('hub', 1)).toEqual([
      'spoke_0_1',
      'spoke_1_1',
      'spoke_2_1',
      'spoke_3_1',
      'spoke_4_1',
      'spoke_5_1',
    ]);
    expect(getReachableTrivialSpaces('hub', 6)).toEqual([
      'ring_0',
      'ring_14',
      'ring_21',
      'ring_28',
      'ring_35',
      'ring_7',
    ]);
    expect(getReachableTrivialSpaces('ring_0', 1)).toEqual(['ring_1', 'ring_41', 'spoke_0_5']);
    expect(getReachableTrivialSpaces('ring_0', 2)).toEqual(['ring_2', 'ring_40', 'spoke_0_4']);
    expect(getReachableTrivialSpaces('spoke_0_3', 1)).toEqual(['spoke_0_2', 'spoke_0_4']);
  });
});
