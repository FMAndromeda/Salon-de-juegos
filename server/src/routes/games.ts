import { Router } from 'express';
import {
  GAME_CATALOG,
  IMPOSTOR_CATEGORIES,
  IMPOSTOR_CATEGORY_LABELS,
  QUIEN_SOY_CATEGORIES,
  QUIEN_SOY_CATEGORY_LABELS,
} from '@salon/shared';

export const gamesRouter = Router();

gamesRouter.get('/games', (_req, res) => {
  res.json({
    games: GAME_CATALOG.map((manifest) => ({
      ...manifest,
      categories:
        manifest.id === 'impostor'
          ? IMPOSTOR_CATEGORIES.map((id) => ({ id, label: IMPOSTOR_CATEGORY_LABELS[id] }))
          : manifest.id === 'quien-soy'
            ? QUIEN_SOY_CATEGORIES.map((id) => ({ id, label: QUIEN_SOY_CATEGORY_LABELS[id] }))
            : [],
    })),
  });
});
