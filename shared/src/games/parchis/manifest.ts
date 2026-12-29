import type { GameManifest } from '../../contracts/game.js';
import type { ParchisConfig } from './types.js';

export const parchisManifest: GameManifest<ParchisConfig> = {
  id: 'parchis',
  name: 'Parchís',
  tagline: 'Barreras, contar 20, contar 10 y tres seises al estilo español.',
  description:
    'El Parchís clásico de 68 casillas para 2 a 4 jugadores. El servidor gestiona automáticamente salidas con 5, barreras, capturas, bonificaciones de 20 y 10 y la regla de los tres seises.',
  engineFamily: 4,
  scoringCategory: 'party_board',
  phase: 3,
  enabled: true,
  minPlayers: 2,
  maxPlayers: 4,
  durationLabel: '15-25 min',
  supportsAsync: true,
  supportsTeams: false,
  supportsCustomPacks: false,
  recommendedVoice: true,
  defaultConfig: {
    startWithOneOut: true,
    sixCountsSevenWhenAllOut: true,
  },
};
