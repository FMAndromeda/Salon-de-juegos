import type { MatchResult, RoomPlayer } from '@salon/shared';
import { recordCompletedMatch } from './statsService.js';

/**
 * Hook de estadísticas y clasificaciones (activado en FASE 2).
 * Fail-safe: un error puntual de ranking nunca interrumpe el final de la partida.
 */
export async function onMatchFinished(
  result: MatchResult | null,
  meta: { roomCode: string; players: RoomPlayer[] }
): Promise<void> {
  if (!result) return;
  try {
    await recordCompletedMatch(result, meta);
  } catch (err) {
    console.warn('No se pudieron registrar estadísticas de la partida:', err);
  }
}
