import { describe, expect, it } from 'vitest';
import {
  evaluateWordleGuess,
  normalizeWordleWord,
  validateWordleGuessLocal,
} from './evaluator.js';

describe('wordle-race evaluator', () => {
  it('quita tildes pero conserva la Ñ', () => {
    expect(normalizeWordleWord('sueño')).toBe('SUEÑO');
    expect(normalizeWordleWord('avión')).toBe('AVION');
    expect(normalizeWordleWord('niños')).toBe('NIÑOS');
  });

  it('gestiona letras repetidas en 2 pasadas', () => {
    // Objetivo: PERRO (R en idx 2 y 3)
    expect(evaluateWordleGuess('CARRO', 'PERRO')).toEqual([
      'absent',
      'absent',
      'correct',
      'correct',
      'correct',
    ]);
    // Objetivo: CASAS (A en 1,3; S en 2,4) vs SALSA (S en 0,3; A en 1,4)
    expect(evaluateWordleGuess('SALSA', 'CASAS')).toEqual([
      'present',
      'correct',
      'absent',
      'present',
      'present',
    ]);
  });

  it('valida diccionario estricto y permite desactivarlo', () => {
    expect(validateWordleGuessLocal('playa', true).ok).toBe(true);
    expect(validateWordleGuessLocal('abcde', true).ok).toBe(false);
    expect(validateWordleGuessLocal('abcde', false).ok).toBe(true);
    expect(validateWordleGuessLocal('sol', false).ok).toBe(false);
  });
});
