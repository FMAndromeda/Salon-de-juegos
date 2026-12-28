import type { GameManifest, GameType } from '../contracts/game.js';
import { impostorManifest } from './impostor/manifest.js';
import { quienSoyManifest } from './quien-soy/manifest.js';
import { wordleRaceManifest } from './wordle-race/manifest.js';
import { sudokuRaceManifest } from './sudoku-race/manifest.js';
import { trivialManifest } from './trivial/manifest.js';
import { pasapalabraManifest } from './pasapalabra/manifest.js';

export const GAME_CATALOG: GameManifest<any>[] = [
  impostorManifest,
  quienSoyManifest,
  wordleRaceManifest,
  sudokuRaceManifest,
  trivialManifest,
  pasapalabraManifest,
];

export const GAME_MANIFEST_MAP: Partial<Record<GameType, GameManifest<any>>> = {
  impostor: impostorManifest,
  'quien-soy': quienSoyManifest,
  'wordle-race': wordleRaceManifest,
  'sudoku-race': sudokuRaceManifest,
  trivial: trivialManifest,
  pasapalabra: pasapalabraManifest,
};

export function getGameManifest(gameType: GameType): GameManifest<any> | undefined {
  return GAME_MANIFEST_MAP[gameType];
}
