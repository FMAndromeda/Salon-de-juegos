import { conquistaHexManifest } from '@salon/shared';
import type { ClientGameModule } from '../types';
import { ConquistaHexConfigForm } from './ConquistaHexConfigForm';
import { ConquistaHexGameView } from './ConquistaHexGameView';

const conquistaHexModule: ClientGameModule = {
  manifest: conquistaHexManifest,
  ConfigForm: ConquistaHexConfigForm,
  GameView: ConquistaHexGameView,
};

export default conquistaHexModule;
