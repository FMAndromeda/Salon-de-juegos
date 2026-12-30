import type { GameManifest } from '../../contracts/game.js';
import type { ConquistaHexConfig } from './types.js';

export const conquistaHexManifest: GameManifest<ConquistaHexConfig> = {
  id: 'conquista-hex',
  name: 'Conquista hexagonal',
  tagline: 'Estrategia ligera estilo Risk en mapas hexagonales dinámicos.',
  description:
    'Refuerza tus regiones, conquista hexágonos vecinos con dados y reagrupa tus tropas para controlar la mayoría del archipiélago.',
  engineFamily: 5,
  scoringCategory: 'party_board',
  phase: 4,
  enabled: true,
  minPlayers: 2,
  maxPlayers: 4,
  durationLabel: '12–25 min',
  supportsAsync: true,
  supportsTeams: false,
  supportsCustomPacks: false,
  recommendedVoice: false,
  defaultConfig: {
    mapSize: 'standard',
    winCondition: 'majority',
    turnLimit: 18,
  },
};
