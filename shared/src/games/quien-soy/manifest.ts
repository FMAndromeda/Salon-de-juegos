import type { GameManifest } from '../../contracts/game.js';
import type { QuienSoyConfig } from './types.js';

export const quienSoyManifest: GameManifest<QuienSoyConfig> = {
  id: 'quien-soy',
  name: 'Quién soy',
  tagline: 'Todos ven lo que tienes en la frente menos tú.',
  description:
    'Adivina tu personaje, objeto o cifra con preguntas de sí o no por voz. Juega con mazos automáticos o en modo Post-it escribiendo la tarjeta secreta de un amigo.',
  engineFamily: 1,
  scoringCategory: 'party_board',
  phase: 1,
  enabled: true,
  minPlayers: 2,
  maxPlayers: 10,
  durationLabel: '10-15 min',
  supportsAsync: false,
  supportsTeams: false,
  supportsCustomPacks: true,
  recommendedVoice: true,
  defaultConfig: {
    assignmentMode: 'deck',
    category: 'random',
    packSource: 'builtin',
    customPackId: null,
    finishMode: 'full_podium',
    allowTextGuess: true,
  },
};
