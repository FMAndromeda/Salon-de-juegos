import React from 'react';
import type { GameType } from '@salon/shared';
import type { ClientGameModule } from './types';

type ModuleLoader = () => Promise<{ default: ClientGameModule }>;

/**
 * Registro único de vistas lazy-loaded en frontend.
 * Añadir juegos de Fases 2, 3 y 4 = añadir su carpeta + una línea aquí.
 */
const GAME_LOADERS: Partial<Record<GameType, ModuleLoader>> = {
  impostor: () => import('./impostor'),
  'quien-soy': () => import('./quien-soy'),
  'wordle-race': () => import('./wordle-race'),
  'sudoku-race': () => import('./sudoku-race'),
  trivial: () => import('./trivial'),
  pasapalabra: () => import('./pasapalabra'),
  ajedrez: () => import('./ajedrez'),
  oca: () => import('./oca'),
  parchis: () => import('./parchis'),
  domino: () => import('./domino'),
  'coop-geo': () => import('./coop-geo'),
  'coop-history': () => import('./coop-history'),
  'coop-cinema': () => import('./coop-cinema'),
  'connections-race': () => import('./connections-race'),
  'hundir-flota': () => import('./hundir-flota'),
  'conquista-hex': () => import('./conquista-hex'),
};

const lazyCache = new Map<GameType, React.LazyExoticComponent<React.ComponentType<any>>>();

export function loadClientGameModule(gameType: GameType): Promise<ClientGameModule | null> {
  const loader = GAME_LOADERS[gameType];
  if (!loader) return Promise.resolve(null);
  return loader().then((m) => m.default);
}

export function getLazyGameView(gameType: GameType) {
  let comp = lazyCache.get(gameType);
  if (!comp) {
    const loader = GAME_LOADERS[gameType];
    if (!loader) return null;
    comp = React.lazy(() => loader().then((m) => ({ default: m.default.GameView })));
    lazyCache.set(gameType, comp);
  }
  return comp;
}
