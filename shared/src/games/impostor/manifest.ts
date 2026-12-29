import type { GameManifest } from '../../contracts/game.js';
import type { ImpostorConfig } from './types.js';

export const impostorManifest: GameManifest<ImpostorConfig> = {
  id: 'impostor',
  name: 'El Impostor',
  tagline: 'Una palabra secreta, un infiltrado sin pista y votación al límite.',
  description:
    'Todos conocen la palabra secreta menos el impostor. Dad pistas sutiles por voz o por texto, descubrid quién disimula y evitad que robe la victoria en su última oportunidad.',
  engineFamily: 1,
  scoringCategory: 'party_board',
  phase: 1,
  enabled: true,
  minPlayers: 3,
  maxPlayers: 12,
  durationLabel: '5-10 min',
  supportsAsync: false,
  supportsTeams: false,
  supportsCustomPacks: true,
  recommendedVoice: true,
  defaultConfig: {
    category: 'random',
    packSource: 'builtin',
    customPackId: null,
    clueMode: 'voice',
    impostorCount: 1,
    showCategoryToImpostor: true,
    allowLastChanceGuess: true,
    eliminationMode: 'multi_round',
  },
};
