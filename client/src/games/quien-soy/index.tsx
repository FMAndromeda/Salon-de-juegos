import { quienSoyManifest } from '@salon/shared';
import type { ClientGameModule } from '../types';
import { QuienSoyConfigForm } from './QuienSoyConfigForm';
import { QuienSoyGameView } from './QuienSoyGameView';

const quienSoyModule: ClientGameModule = {
  manifest: quienSoyManifest,
  ConfigForm: QuienSoyConfigForm,
  GameView: QuienSoyGameView,
};

export default quienSoyModule;
