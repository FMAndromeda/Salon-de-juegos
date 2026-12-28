import { WORDLE_VALID_SET } from './dictionary.js';

export type WordleTileStatus = 'correct' | 'present' | 'absent';

export const WORDLE_LENGTH = 5;

/**
 * Normaliza una palabra española para Wordle:
 * - Mayúsculas
 * - Elimina tildes y diéresis (áéíóúü -> AEIOUU)
 * - Conserva estrictamente la letra Ñ
 */
export function normalizeWordleWord(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[ÁÀÄÂ]/g, 'A')
    .replace(/[ÉÈËÊ]/g, 'E')
    .replace(/[ÍÌÏÎ]/g, 'I')
    .replace(/[ÓÒÖÔ]/g, 'O')
    .replace(/[ÚÙÜÛ]/g, 'U')
    .replace(/[^A-ZÑ]/g, '');
}

/**
 * Algoritmo oficial Wordle en 2 pasadas para manejar letras repetidas correctamente.
 */
export function evaluateWordleGuess(guessRaw: string, targetRaw: string): WordleTileStatus[] {
  const guess = normalizeWordleWord(guessRaw);
  const target = normalizeWordleWord(targetRaw);
  const result: WordleTileStatus[] = Array.from({ length: WORDLE_LENGTH }, () => 'absent');
  const remaining = new Map<string, number>();

  for (let i = 0; i < WORDLE_LENGTH; i++) {
    const g = guess[i];
    const t = target[i];
    if (g && t && g === t) {
      result[i] = 'correct';
    } else if (t) {
      remaining.set(t, (remaining.get(t) ?? 0) + 1);
    }
  }

  for (let i = 0; i < WORDLE_LENGTH; i++) {
    if (result[i] === 'correct') continue;
    const g = guess[i];
    if (!g) continue;
    const count = remaining.get(g) ?? 0;
    if (count > 0) {
      result[i] = 'present';
      remaining.set(g, count - 1);
    }
  }

  return result;
}

export function validateWordleGuessLocal(
  raw: string,
  strictDictionary: boolean
): { ok: true; word: string } | { ok: false; message: string } {
  const word = normalizeWordleWord(raw);
  if (word.length !== WORDLE_LENGTH) {
    return { ok: false, message: 'La palabra debe tener exactamente 5 letras.' };
  }
  if (strictDictionary && !WORDLE_VALID_SET.has(word)) {
    return { ok: false, message: `"${word}" no está en el diccionario.` };
  }
  return { ok: true, word };
}
