import type { GameManifest } from '../../contracts/game.js';
import type { DominoConfig } from './types.js';

export const dominoManifest: GameManifest<DominoConfig> = {
  id: 'domino',
  name: 'Dominó',
  tagline: 'Individual o por parejas (2v2) con cadena en serpiente y manos privadas.',
  description:
    'Clásico doble-6 para 2 a 4 jugadores. Tu mano está protegida en privado, con opción de robar del pozo, cierre por tranca y partidas a una mano o por puntos.',
  engineFamily: 4,
  scoringCategory: 'party_board',
  phase: 3,
  enabled: true,
  minPlayers: 2,
  maxPlayers: 4,
  durationLabel: '10-20 min',
  supportsAsync: true,
  supportsTeams: true,
  supportsCustomPacks: false,
  recommendedVoice: true,
  defaultConfig: {
    mode: 'individual',
    targetScore: 0,
  },
};
