import type { GameManifest } from '../../contracts/game.js';
import type { ConnectionsRaceConfig } from './types.js';

export const connectionsRaceManifest: GameManifest<ConnectionsRaceConfig> = {
  id: 'connections-race',
  name: 'Connections en carrera',
  tagline: 'Agrupa 16 palabras en 4 categorías ocultas antes que tus rivales.',
  description:
    'Mismo tablero de 16 palabras para toda la sala con pistas sutiles, dobles sentidos y barra de bloques de colores en vivo.',
  engineFamily: 2,
  scoringCategory: 'puzzle_quiz',
  phase: 4,
  enabled: true,
  minPlayers: 1,
  maxPlayers: 8,
  durationLabel: '5–10 min',
  supportsAsync: false,
  supportsTeams: false,
  supportsCustomPacks: false,
  recommendedVoice: false,
  defaultConfig: {
    dailySeedMode: false,
    maxMistakes: 4,
    timeLimitSec: 300,
  },
};
