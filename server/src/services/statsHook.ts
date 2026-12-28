import type { MatchResult } from '@salon/shared';

/**
 * Hook de estadísticas y clasificaciones.
 *
 * En FASE 1 es intencionalmente un no-op (no persiste estadísticas en Firestore).
 * En FASE 2 registrará:
 * - matches/{matchId}
 * - userStats/{userId}/games/{gameType} (solo cuentas Google, excluyendo invitados)
 * - seasons/{YYYY-MM}/gameRankings/{gameType} y standings/{userId} (Copa del Salón 5/3/1)
 * - groupRecords/{gameType} (para juegos cooperativos de Fase 3)
 */
export async function onMatchFinished(_result: MatchResult | null): Promise<void> {
  // No-op en Fase 1 por decisión de diseño.
}
