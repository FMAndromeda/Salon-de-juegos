import type { GameType } from '@salon/shared';
import type { GameEngine } from './engine.js';
import { impostorEngine } from './impostor/engine.js';
import { quienSoyEngine } from './quien-soy/engine.js';
import { wordleRaceEngine } from './wordle-race/engine.js';
import { sudokuRaceEngine } from './sudoku-race/engine.js';
import { trivialEngine } from './trivial/engine.js';
import { pasapalabraEngine } from './pasapalabra/engine.js';

/**
 * Registro único de motores en backend.
 * Fases 1 y 2 activas (6 juegos).
 */
export const GAME_ENGINES: Partial<Record<GameType, GameEngine<any, any, any, any, any>>> = {
  impostor: impostorEngine,
  'quien-soy': quienSoyEngine,
  'wordle-race': wordleRaceEngine,
  'sudoku-race': sudokuRaceEngine,
  trivial: trivialEngine,
  pasapalabra: pasapalabraEngine,
};

export function getGameEngine(gameType: GameType): GameEngine<any, any, any, any, any> | null {
  return GAME_ENGINES[gameType] ?? null;
}
