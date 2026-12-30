import { hundirFlotaManifest } from '@salon/shared';
import type { ClientGameModule } from '../types';
import { HundirFlotaConfigForm } from './HundirFlotaConfigForm';
import { HundirFlotaGameView } from './HundirFlotaGameView';

const hundirFlotaModule: ClientGameModule = {
  manifest: hundirFlotaManifest,
  ConfigForm: HundirFlotaConfigForm,
  GameView: HundirFlotaGameView,
};

export default hundirFlotaModule;
