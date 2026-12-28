import type { GameManifest } from '../../contracts/game.js';
import type { WordleRaceConfig } from './types.js';

export const wordleRaceManifest: GameManifest<WordleRaceConfig> = {
  id: 'wordle-race',
  name: 'Wordle en carrera',
  tagline: 'Misma palabra de 5 letras, tablero privado y pique en directo.',
  description:
    'Descifrad la misma palabra secreta en español al mismo tiempo. Ves el progreso en colores de tus rivales sin que nadie revele las letras.',
  engineFamily: 2,
  scoringCategory: 'puzzle_quiz',
  phase: 2,
  enabled: true,
  minPlayers: 1,
  maxPlayers: 8,
  durationLabel: '3-6 min',
  supportsAsync: false,
  supportsTeams: false,
  supportsCustomPacks: false,
  recommendedVoice: false,
  defaultConfig: {
    maxAttempts: 6,
    strictDictionary: true,
    dailySeedMode: false,
  },
};
