import { connectionsRaceManifest } from '@salon/shared';
import type { ClientGameModule } from '../types';
import { ConnectionsConfigForm } from './ConnectionsConfigForm';
import { ConnectionsGameView } from './ConnectionsGameView';

const connectionsRaceModule: ClientGameModule = {
  manifest: connectionsRaceManifest,
  ConfigForm: ConnectionsConfigForm,
  GameView: ConnectionsGameView,
};

export default connectionsRaceModule;
