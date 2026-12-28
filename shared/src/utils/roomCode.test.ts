import { describe, expect, it } from 'vitest';
import { generateRoomCode, isValidRoomCode, normalizeRoomCode } from './roomCode.js';

describe('roomCode', () => {
  it('genera códigos válidos de 6 caracteres sin símbolos ambiguos', () => {
    const code = generateRoomCode(() => 0.42);
    expect(code).toHaveLength(6);
    expect(isValidRoomCode(code)).toBe(true);
    expect(code).not.toMatch(/[0O1I]/);
  });

  it('normaliza espacios y minúsculas', () => {
    expect(normalizeRoomCode(' k7m-9pq ')).toBe('K7M9PQ');
    expect(isValidRoomCode(' k7m-9pq ')).toBe(true);
    expect(isValidRoomCode('0O1IAB')).toBe(false);
    expect(isValidRoomCode('ABC')).toBe(false);
  });
});
