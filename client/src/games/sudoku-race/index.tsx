import { sudokuRaceManifest } from '@salon/shared';
import type { ClientGameModule } from '../types';
import { SudokuConfigForm } from './SudokuConfigForm';
import { SudokuGameView } from './SudokuGameView';

const sudokuModule: ClientGameModule = {
  manifest: sudokuRaceManifest,
  ConfigForm: SudokuConfigForm,
  GameView: SudokuGameView,
};

export default sudokuModule;
