import { trivialManifest } from '@salon/shared';
import type { ClientGameModule } from '../types';
import { TrivialConfigForm } from './TrivialConfigForm';
import { TrivialGameView } from './TrivialGameView';

const trivialModule: ClientGameModule = {
  manifest: trivialManifest,
  ConfigForm: TrivialConfigForm,
  GameView: TrivialGameView,
};

export default trivialModule;
