import type { GameManifest } from '../../contracts/game.js';
import type { CoopHistoryConfig } from './types.js';

export const coopHistoryManifest: GameManifest<CoopHistoryConfig> = {
  id: 'coop-history',
  name: 'Cronología Cooperativa',
  tagline: 'Ordenad hitos históricos y fechas en equipo antes de agotar las vidas.',
  description:
    'Dos modos cooperativos: construid juntos una línea temporal desde la Antigüedad hasta hoy o emparejad hitos con sus años exactos, con opción de lotes privados por voz.',
  engineFamily: 3,
  scoringCategory: 'cooperative',
  phase: 3,
  enabled: true,
  minPlayers: 2,
  maxPlayers: 8,
  durationLabel: '8-15 min',
  supportsAsync: false,
  supportsTeams: false,
  supportsCustomPacks: false,
  recommendedVoice: true,
  defaultConfig: {
    pack: 'all',
    mode: 'timeline',
    itemCount: 10,
    lives: 5,
    timeLimitSec: 480,
    distributionMode: 'shared',
  },
};
