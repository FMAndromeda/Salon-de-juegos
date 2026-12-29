import type { GameManifest } from '../../contracts/game.js';
import type { PasapalabraConfig } from './types.js';

export const pasapalabraManifest: GameManifest<PasapalabraConfig> = {
  id: 'pasapalabra',
  name: 'Pasapalabra',
  tagline: 'Dos equipos, pruebas previas para sumar segundos y dos roscos independientes.',
  description:
    'Forma el Equipo Azul y el Equipo Naranja (1 a 3 personas cada uno), elige entre 1 y 4 pruebas de TV (Una de Cuatro, La Pista, ¿Dónde Están? y Palabras Cruzadas) y pasa los segundos ganados a los capitanes para El Rosco Final con pausa entre turnos.',
  engineFamily: 1,
  scoringCategory: 'puzzle_quiz',
  phase: 2,
  enabled: true,
  minPlayers: 1,
  maxPlayers: 7,
  durationLabel: '10-20 min',
  supportsAsync: false,
  supportsTeams: true,
  supportsCustomPacks: true,
  recommendedVoice: true,
  defaultConfig: {
    controlMode: 'auto',
    packSource: 'builtin',
    builtinRoscoId: 'random',
    customPackId: null,
    minigameCount: 4,
    selectedMinigames: ['una_de_cuatro', 'la_pista', 'donde_estan', 'palabras_cruzadas'],
    baseSeconds: 85,
    turnTransitionSeconds: 5,
    captains: { blue: null, orange: null },
  },
};
