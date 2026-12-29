import type { GameManifest } from '../../contracts/game.js';
import type { CoopGeoConfig } from './types.js';

export const coopGeoManifest: GameManifest<CoopGeoConfig> = {
  id: 'coop-geo',
  name: 'Atlas Cooperativo',
  tagline: 'Localizad países, capitales y banderas en equipo sobre el mapa mundial.',
  description:
    'Mapa interactivo SVG en equipo con vidas y reloj compartidos. Jugad todos al mismo objetivo o repartid lotes secretos para coordinaros por voz en Discord.',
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
    region: 'world',
    mode: 'countries',
    itemCount: 12,
    lives: 5,
    timeLimitSec: 480,
    distributionMode: 'shared',
  },
};
