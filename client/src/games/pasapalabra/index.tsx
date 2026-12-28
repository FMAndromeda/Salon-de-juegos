import { pasapalabraManifest } from '@salon/shared';
import type { ClientGameModule } from '../types';
import { PasapalabraConfigForm } from './PasapalabraConfigForm';
import { PasapalabraGameView } from './PasapalabraGameView';

const pasapalabraModule: ClientGameModule = {
  manifest: pasapalabraManifest,
  ConfigForm: PasapalabraConfigForm,
  GameView: PasapalabraGameView,
};

export default pasapalabraModule;
