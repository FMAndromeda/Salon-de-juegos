const SPANISH_ARTICLES = /^(el|la|los|las|un|una|unos|unas)\s+/;

/** Normaliza texto en español: minúsculas, sin tildes, sin signos y espacios colapsados */
export function normalizeSpanish(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function stripLeadingArticle(normalized: string): string {
  return normalized.replace(SPANISH_ARTICLES, '').trim();
}

/** Distancia de Levenshtein iterativa O(n*m) con memoria O(m) */
export function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  let prev = new Array<number>(b.length + 1);
  let curr = new Array<number>(b.length + 1);

  for (let j = 0; j <= b.length; j++) {
    prev[j] = j;
  }

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    const chA = a.charCodeAt(i - 1);
    for (let j = 1; j <= b.length; j++) {
      const cost = chA === b.charCodeAt(j - 1) ? 0 : 1;
      const deletion = (prev[j] ?? 0) + 1;
      const insertion = (curr[j - 1] ?? 0) + 1;
      const substitution = (prev[j - 1] ?? 0) + cost;
      curr[j] = Math.min(deletion, insertion, substitution);
    }
    const tmp = prev;
    prev = curr;
    curr = tmp;
  }

  return prev[b.length] ?? Math.max(a.length, b.length);
}

function maxAllowedDistance(normalizedTarget: string): number {
  // Las cifras cortas o puramente numéricas deben coincidir de forma exacta
  if (/^\d+$/.test(normalizedTarget)) return 0;
  if (normalizedTarget.length >= 9) return 2;
  if (normalizedTarget.length >= 5) return 1;
  return 0;
}

/**
 * Compara un intento en español con la respuesta objetivo y sus alias opcionales.
 * Tolera tildes, mayúsculas, artículos iniciales y erratas leves (Levenshtein).
 */
export function fuzzyMatchSpanish(
  guess: string,
  target: string,
  aliases: string[] = []
): boolean {
  const normGuess = normalizeSpanish(guess);
  if (!normGuess) return false;
  const guessNoArt = stripLeadingArticle(normGuess);

  const candidates = [target, ...aliases];
  for (const candidate of candidates) {
    const normTarget = normalizeSpanish(candidate);
    if (!normTarget) continue;
    const targetNoArt = stripLeadingArticle(normTarget);

    if (normGuess === normTarget || guessNoArt === targetNoArt) {
      return true;
    }

    const threshold = maxAllowedDistance(targetNoArt);
    if (threshold > 0 && levenshteinDistance(guessNoArt, targetNoArt) <= threshold) {
      return true;
    }
  }

  return false;
}
