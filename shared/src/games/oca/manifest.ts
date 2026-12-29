import type { GameManifest } from '../../contracts/game.js';
import type { OcaConfig } from './types.js';

export const ocaManifest: GameManifest<OcaConfig> = {
  id: 'oca',
  name: 'La Oca',
  tagline: 'De oca a oca y tiro porque me toca hasta el Jardín (63).',
  description:
    'El clásico tablero español de 63 casillas con ocas, puentes, posada, dados, pozo, laberinto, cárcel y calavera. Todas las tiradas se resuelven en el servidor.',
  engineFamily: 4,
  scoringCategory: 'party_board',
  phase: 3,
  enabled: true,
  minPlayers: 2,
  maxPlayers: 6,
  durationLabel: '10-15 min',
  supportsAsync: true,
  supportsTeams: false,
  supportsCustomPacks: false,
  recommendedVoice: true,
  defaultConfig: {
    wellMaxTurns: 2,
  },
};
