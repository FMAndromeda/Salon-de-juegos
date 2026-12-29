import { coopCinemaManifest } from '@salon/shared';
import type { ClientGameModule } from '../types';
import { CoopCinemaConfigForm } from './CoopCinemaConfigForm';
import { CoopCinemaGameView } from './CoopCinemaGameView';

const moduleDef: ClientGameModule = {
  manifest: coopCinemaManifest,
  ConfigForm: CoopCinemaConfigForm,
  GameView: CoopCinemaGameView,
};

export default moduleDef;
