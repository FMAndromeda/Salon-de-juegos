import { parchisManifest } from '@salon/shared';
import type { ClientGameModule } from '../types';
import { ParchisConfigForm } from './ParchisConfigForm';
import { ParchisGameView } from './ParchisGameView';

const moduleDef: ClientGameModule = {
  manifest: parchisManifest,
  ConfigForm: ParchisConfigForm,
  GameView: ParchisGameView,
};

export default moduleDef;
