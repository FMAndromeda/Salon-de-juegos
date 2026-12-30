import type { GameManifest } from '../../contracts/game.js';
import type { HundirFlotaConfig } from './types.js';

export const hundirFlotaManifest: GameManifest<HundirFlotaConfig> = {
  id: 'hundir-flota',
  name: 'Hundir la flota',
  tagline: 'Duelo naval táctico con Sonar, Salva en cruz y Reparación.',
  description:
    'Despliega tu flota en secreto y hunde la del rival usando energía táctica para escanear zonas, lanzar salvas múltiples o reparar impactos.',
  engineFamily: 5,
  scoringCategory: 'duel',
  phase: 4,
  enabled: true,
  minPlayers: 2,
  maxPlayers: 2,
  durationLabel: '10–20 min',
  supportsAsync: true,
  supportsTeams: false,
  supportsCustomPacks: false,
  recommendedVoice: false,
  defaultConfig: {
    boardSize: 10,
    abilitiesEnabled: true,
    bonusTurnOnHit: true,
    noAdjacentShips: false,
  },
};
