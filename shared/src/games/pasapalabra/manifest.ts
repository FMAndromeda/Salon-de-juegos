import type { GameManifest } from '../../contracts/game.js';
import type { PasapalabraConfig } from './types.js';

export const pasapalabraManifest: GameManifest<PasapalabraConfig> = {
  id: 'pasapalabra',
  name: 'Pasapalabra',
  tagline: 'El rosco clásico en modo automático o con presentador en directo.',
  description:
    'Completa las 25 letras contra reloj. Juega en automático con validación tolerante a tildes o activa el Modo Presentador para dirigir la llamada.',
  engineFamily: 1,
  scoringCategory: 'puzzle_quiz',
  phase: 2,
  enabled: true,
  minPlayers: 1,
  maxPlayers: 8,
  durationLabel: '5-12 min',
  supportsAsync: false,
  supportsTeams: false,
  supportsCustomPacks: true,
  recommendedVoice: true,
  defaultConfig: {
    controlMode: 'auto',
    packSource: 'builtin',
    builtinRoscoId: 'random',
    customPackId: null,
    secondsPerPlayer: 150,
  },
};
