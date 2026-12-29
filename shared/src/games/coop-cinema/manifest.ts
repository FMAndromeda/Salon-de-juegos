import type { GameManifest } from '../../contracts/game.js';
import type { CoopCinemaConfig } from './types.js';

export const coopCinemaManifest: GameManifest<CoopCinemaConfig> = {
  id: 'coop-cinema',
  name: 'Cine Cooperativo',
  tagline: 'Emparejad películas con sus directores y bandas sonoras en equipo.',
  description:
    'Clásicos, ciencia ficción, cine español/europeo y compositores míticos en lotes sin ambigüedad. Jugad juntos o repartid carteleras secretas para comentarlas por voz.',
  engineFamily: 3,
  scoringCategory: 'cooperative',
  phase: 3,
  enabled: true,
  minPlayers: 2,
  maxPlayers: 8,
  durationLabel: '8-15 min',
  supportsAsync: false,
  supportsTeams: false,
  supportsCustomPacks: false,
  recommendedVoice: true,
  defaultConfig: {
    pack: 'all',
    challengeType: 'mixed',
    itemCount: 10,
    lives: 5,
    timeLimitSec: 480,
    distributionMode: 'shared',
  },
};
