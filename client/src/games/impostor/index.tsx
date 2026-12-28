import { impostorManifest } from '@salon/shared';
import type { ClientGameModule } from '../types';
import { ImpostorConfigForm } from './ImpostorConfigForm';
import { ImpostorGameView } from './ImpostorGameView';

const impostorModule: ClientGameModule = {
  manifest: impostorManifest,
  ConfigForm: ImpostorConfigForm,
  GameView: ImpostorGameView,
};

export default impostorModule;
