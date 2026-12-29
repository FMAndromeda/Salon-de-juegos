import type { GameManifest } from '../../contracts/game.js';
import type { TrivialConfig } from './types.js';

export const trivialManifest: GameManifest<TrivialConfig> = {
  id: 'trivial',
  name: 'Trivial',
  tagline: 'Tablero con 6 quesitos por equipos o Quiz rápido con reloj.',
  description:
    'Forma de 2 a 4 equipos (1 a 3 jugadores), tira el dado por la rueda clásica para ganar los 6 quesitos y acierta la pregunta final en el centro. También incluye modo Quiz rápido.',
  engineFamily: 3,
  scoringCategory: 'puzzle_quiz',
  phase: 2,
  enabled: true,
  minPlayers: 1,
  maxPlayers: 12,
  durationLabel: '10-25 min',
  supportsAsync: false,
  supportsTeams: true,
  supportsCustomPacks: true,
  recommendedVoice: true,
  defaultConfig: {
    gameMode: 'board',
    teamCount: 2,
    packSource: 'builtin',
    builtinCategory: 'mixed',
    customPackId: null,
    questionCount: 10,
    secondsPerQuestion: 25,
  },
};
