import { dominoManifest } from '@salon/shared';
import type { ClientGameModule } from '../types';
import { DominoConfigForm } from './DominoConfigForm';
import { DominoGameView } from './DominoGameView';

const moduleDef: ClientGameModule = {
  manifest: dominoManifest,
  ConfigForm: DominoConfigForm,
  GameView: DominoGameView,
};

export default moduleDef;
