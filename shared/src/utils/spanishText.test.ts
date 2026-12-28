import { describe, expect, it } from 'vitest';
import { fuzzyMatchSpanish, levenshteinDistance, normalizeSpanish } from './spanishText.js';

describe('spanishText', () => {
  it('normaliza mayúsculas, tildes, eñes y signos', () => {
    expect(normalizeSpanish('  ¡El Pingüino Ñoño!  ')).toBe('el pinguino nono');
    expect(normalizeSpanish('Café-con--leche')).toBe('cafe con leche');
  });

  it('calcula distancia de Levenshtein correctamente', () => {
    expect(levenshteinDistance('gato', 'gato')).toBe(0);
    expect(levenshteinDistance('aeropuerto', 'aeropueto')).toBe(1);
    expect(levenshteinDistance('', 'abc')).toBe(3);
  });

  it('acepta tildes, artículos iniciales, alias y erratas pequeñas', () => {
    expect(fuzzyMatchSpanish('cancion', 'Canción')).toBe(true);
    expect(fuzzyMatchSpanish('el aeropuerto', 'Aeropuerto')).toBe(true);
    expect(fuzzyMatchSpanish('aeropueto', 'Aeropuerto')).toBe(true);
    expect(fuzzyMatchSpanish('Einstein', 'Albert Einstein', ['Einstein'])).toBe(true);
    expect(fuzzyMatchSpanish('sagrada famila', 'La Sagrada Familia')).toBe(true);
  });

  it('rechaza respuestas distintas y exige exactitud en cifras', () => {
    expect(fuzzyMatchSpanish('playa', 'Montaña')).toBe(false);
    expect(fuzzyMatchSpanish('1968', '1969')).toBe(false);
    expect(fuzzyMatchSpanish('1969', '1969')).toBe(true);
    expect(fuzzyMatchSpanish('sol', 'sal')).toBe(false);
    expect(fuzzyMatchSpanish('   ', 'Pizza')).toBe(false);
  });
});
