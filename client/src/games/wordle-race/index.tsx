import { wordleRaceManifest } from '@salon/shared';
import type { ClientGameModule } from '../types';
import { WordleConfigForm } from './WordleConfigForm';
import { WordleGameView } from './WordleGameView';

const wordleModule: ClientGameModule = {
  manifest: wordleRaceManifest,
  ConfigForm: WordleConfigForm,
  GameView: WordleGameView,
};

export default wordleModule;
