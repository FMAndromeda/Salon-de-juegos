import { coopGeoManifest } from '@salon/shared';
import type { ClientGameModule } from '../types';
import { CoopGeoConfigForm } from './CoopGeoConfigForm';
import { CoopGeoGameView } from './CoopGeoGameView';

const moduleDef: ClientGameModule = {
  manifest: coopGeoManifest,
  ConfigForm: CoopGeoConfigForm,
  GameView: CoopGeoGameView,
};

export default moduleDef;
