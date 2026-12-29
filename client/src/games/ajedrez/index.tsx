import { ajedrezManifest } from '@salon/shared';
import type { ClientGameModule } from '../types';
import { AjedrezConfigForm } from './AjedrezConfigForm';
import { AjedrezGameView } from './AjedrezGameView';

const moduleDef: ClientGameModule = {
  manifest: ajedrezManifest,
  ConfigForm: AjedrezConfigForm,
  GameView: AjedrezGameView,
};

export default moduleDef;
