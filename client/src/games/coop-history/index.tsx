import { coopHistoryManifest } from '@salon/shared';
import type { ClientGameModule } from '../types';
import { CoopHistoryConfigForm } from './CoopHistoryConfigForm';
import { CoopHistoryGameView } from './CoopHistoryGameView';

const moduleDef: ClientGameModule = {
  manifest: coopHistoryManifest,
  ConfigForm: CoopHistoryConfigForm,
  GameView: CoopHistoryGameView,
};

export default moduleDef;
