import type { GameManifest } from '../../contracts/game.js';
import type { AjedrezConfig } from './types.js';

export const ajedrezManifest: GameManifest<AjedrezConfig> = {
  id: 'ajedrez',
  name: 'Ajedrez',
  tagline: 'Duelo clásico 1v1 con reloj sellado, Elo y modo asíncrono.',
  description:
    'Enfréntate mano a mano con todas las reglas oficiales (enroque, al paso, coronación, triple repetición y tablas). Juega en directo o por turnos a tu ritmo.',
  engineFamily: 4,
  scoringCategory: 'duel',
  phase: 3,
  enabled: true,
  minPlayers: 2,
  maxPlayers: 2,
  durationLabel: '10-30 min',
  supportsAsync: true,
  supportsTeams: false,
  supportsCustomPacks: false,
  recommendedVoice: false,
  defaultConfig: {
    timeControl: '10+5',
    whiteAssignment: 'random',
  },
};
