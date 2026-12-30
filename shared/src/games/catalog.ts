import type { GameManifest, GameType } from '../contracts/game.js';
import { impostorManifest } from './impostor/manifest.js';
import { quienSoyManifest } from './quien-soy/manifest.js';
import { wordleRaceManifest } from './wordle-race/manifest.js';
import { sudokuRaceManifest } from './sudoku-race/manifest.js';
import { trivialManifest } from './trivial/manifest.js';
import { pasapalabraManifest } from './pasapalabra/manifest.js';
import { ajedrezManifest } from './ajedrez/manifest.js';
import { ocaManifest } from './oca/manifest.js';
import { parchisManifest } from './parchis/manifest.js';
import { dominoManifest } from './domino/manifest.js';
import { coopGeoManifest } from './coop-geo/manifest.js';
import { coopHistoryManifest } from './coop-history/manifest.js';
import { coopCinemaManifest } from './coop-cinema/manifest.js';
import { connectionsRaceManifest } from './connections-race/manifest.js';
import { hundirFlotaManifest } from './hundir-flota/manifest.js';
import { conquistaHexManifest } from './conquista-hex/manifest.js';

export const GAME_CATALOG: GameManifest<any>[] = [
  impostorManifest,
  quienSoyManifest,
  wordleRaceManifest,
  sudokuRaceManifest,
  connectionsRaceManifest,
  trivialManifest,
  pasapalabraManifest,
  ajedrezManifest,
  ocaManifest,
  parchisManifest,
  dominoManifest,
  hundirFlotaManifest,
  conquistaHexManifest,
  coopGeoManifest,
  coopHistoryManifest,
  coopCinemaManifest,
];

export const GAME_MANIFEST_MAP: Partial<Record<GameType, GameManifest<any>>> = {
  impostor: impostorManifest,
  'quien-soy': quienSoyManifest,
  'wordle-race': wordleRaceManifest,
  'sudoku-race': sudokuRaceManifest,
  'connections-race': connectionsRaceManifest,
  trivial: trivialManifest,
  pasapalabra: pasapalabraManifest,
  ajedrez: ajedrezManifest,
  oca: ocaManifest,
  parchis: parchisManifest,
  domino: dominoManifest,
  'hundir-flota': hundirFlotaManifest,
  'conquista-hex': conquistaHexManifest,
  'coop-geo': coopGeoManifest,
  'coop-history': coopHistoryManifest,
  'coop-cinema': coopCinemaManifest,
};

export function getGameManifest(gameType: GameType): GameManifest<any> | undefined {
  return GAME_MANIFEST_MAP[gameType];
}
