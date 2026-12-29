import { ocaManifest } from '@salon/shared';
import type { ClientGameModule } from '../types';
import { OcaConfigForm } from './OcaConfigForm';
import { OcaGameView } from './OcaGameView';

const moduleDef: ClientGameModule = {
  manifest: ocaManifest,
  ConfigForm: OcaConfigForm,
  GameView: OcaGameView,
};

export default moduleDef;
