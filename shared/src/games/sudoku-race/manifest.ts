import type { GameManifest } from '../../contracts/game.js';
import type { SudokuRaceConfig } from './types.js';

export const sudokuRaceManifest: GameManifest<SudokuRaceConfig> = {
  id: 'sudoku-race',
  name: 'Sudoku en carrera',
  tagline: 'Mismo tablero, solución única y barra de avance rival en vivo.',
  description:
    'Competid resolviendo exactamente el mismo Sudoku 9×9 generado por semilla. Cada casilla completada actualiza tu porcentaje en directo.',
  engineFamily: 2,
  scoringCategory: 'puzzle_quiz',
  phase: 2,
  enabled: true,
  minPlayers: 1,
  maxPlayers: 8,
  durationLabel: '5-15 min',
  supportsAsync: false,
  supportsTeams: false,
  supportsCustomPacks: false,
  recommendedVoice: false,
  defaultConfig: {
    difficulty: 'easy',
    dailySeedMode: false,
    showConflicts: true,
  },
};
