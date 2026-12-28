import type { GameType } from '@salon/shared';
import type { GameEngine } from './engine.js';
import { impostorEngine } from './impostor/engine.js';
import { quienSoyEngine } from './quien-soy/engine.js';

/**
 * Registro único de motores en backend.
 * Para añadir Fases 2, 3 y 4: importar su engine.ts y añadir una línea aquí.
 */
export const GAME_ENGINES: Partial<Record<GameType, GameEngine<any, any, any, any, any>>> = {
  impostor: impostorEngine,
  'quien-soy': quienSoyEngine,
};

export function getGameEngine(gameType: GameType): GameEngine<any, any, any, any, any> | null {
  return GAME_ENGINES[gameType] ?? null;
}
