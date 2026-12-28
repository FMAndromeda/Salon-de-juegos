import type { GameManifest } from '../../contracts/game.js';
import type { TrivialConfig } from './types.js';

export const trivialManifest: GameManifest<TrivialConfig> = {
  id: 'trivial',
  name: 'Trivial',
  tagline: 'Preguntas simultáneas con reloj, racha y bancos propios del grupo.',
  description:
    'Respondéis todos a la vez antes de que se agote la cuenta atrás. Más velocidad y racha dan más puntos, y podéis crear vuestros propios cuestionarios.',
  engineFamily: 3,
  scoringCategory: 'puzzle_quiz',
  phase: 2,
  enabled: true,
  minPlayers: 1,
  maxPlayers: 8,
  durationLabel: '5-10 min',
  supportsAsync: false,
  supportsTeams: false,
  supportsCustomPacks: true,
  recommendedVoice: false,
  defaultConfig: {
    packSource: 'builtin',
    builtinCategory: 'mixed',
    customPackId: null,
    questionCount: 10,
    secondsPerQuestion: 20,
  },
};
