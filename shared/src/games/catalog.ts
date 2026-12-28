import type { GameManifest, GameType } from '../contracts/game.js';
import { impostorManifest } from './impostor/manifest.js';
import { quienSoyManifest } from './quien-soy/manifest.js';

export const GAME_CATALOG: GameManifest<any>[] = [
  impostorManifest,
  quienSoyManifest,
];

export const GAME_MANIFEST_MAP: Partial<Record<GameType, GameManifest<any>>> = {
  impostor: impostorManifest,
  'quien-soy': quienSoyManifest,
};

export function getGameManifest(gameType: GameType): GameManifest<any> | undefined {
  return GAME_MANIFEST_MAP[gameType];
}
