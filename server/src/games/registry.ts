import type { GameType } from '@salon/shared';
import type { GameEngine } from './engine.js';
import { impostorEngine } from './impostor/engine.js';
import { quienSoyEngine } from './quien-soy/engine.js';
import { wordleRaceEngine } from './wordle-race/engine.js';
import { sudokuRaceEngine } from './sudoku-race/engine.js';
import { trivialEngine } from './trivial/engine.js';
import { pasapalabraEngine } from './pasapalabra/engine.js';
import { ajedrezEngine } from './ajedrez/engine.js';
import { ocaEngine } from './oca/engine.js';
import { parchisEngine } from './parchis/engine.js';
import { dominoEngine } from './domino/engine.js';
import { coopGeoEngine } from './coop-geo/engine.js';
import { coopHistoryEngine } from './coop-history/engine.js';
import { coopCinemaEngine } from './coop-cinema/engine.js';
import { connectionsRaceEngine } from './connections-race/engine.js';
import { hundirFlotaEngine } from './hundir-flota/engine.js';
import { conquistaHexEngine } from './conquista-hex/engine.js';

/**
 * Registro único de motores en backend.
 * Fases 1, 2, 3 y 4 activas (16 juegos).
 */
export const GAME_ENGINES: Partial<Record<GameType, GameEngine<any, any, any, any, any>>> = {
  impostor: impostorEngine,
  'quien-soy': quienSoyEngine,
  'wordle-race': wordleRaceEngine,
  'sudoku-race': sudokuRaceEngine,
  'connections-race': connectionsRaceEngine,
  trivial: trivialEngine,
  pasapalabra: pasapalabraEngine,
  ajedrez: ajedrezEngine,
  oca: ocaEngine,
  parchis: parchisEngine,
  domino: dominoEngine,
  'hundir-flota': hundirFlotaEngine,
  'conquista-hex': conquistaHexEngine,
  'coop-geo': coopGeoEngine,
  'coop-history': coopHistoryEngine,
  'coop-cinema': coopCinemaEngine,
};

export function getGameEngine(gameType: GameType): GameEngine<any, any, any, any, any> | null {
  return GAME_ENGINES[gameType] ?? null;
}
