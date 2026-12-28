import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import { REPO_ROOT } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import { healthRouter } from './routes/health.js';
import { configRouter } from './routes/config.js';
import { authRouter } from './routes/auth.js';
import { gamesRouter } from './routes/games.js';
import { discordRouter } from './routes/discord.js';
import { roomsRouter } from './routes/rooms.js';
import { packsRouter } from './routes/packs.js';
import { rankingsRouter } from './routes/rankings.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      // Desactivamos CSP estricta por compatibilidad con Firebase Auth popups y fuentes
      contentSecurityPolicy: false,
      crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    })
  );

  app.use(express.json({ limit: '256kb' }));

  app.use('/api', healthRouter);
  app.use('/api', configRouter);
  app.use('/api', authRouter);
  app.use('/api', gamesRouter);
  app.use('/api', discordRouter);
  app.use('/api', roomsRouter);
  app.use('/api', packsRouter);
  app.use('/api', rankingsRouter);

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Ruta no encontrada.' } });
  });

  const clientDist = path.join(REPO_ROOT, 'client', 'dist');
  const indexHtml = path.join(clientDist, 'index.html');

  if (fs.existsSync(clientDist)) {
    app.use(
      express.static(clientDist, {
        index: false,
        setHeaders(res, filePath) {
          if (filePath.endsWith('sw.js') || filePath.endsWith('manifest.json') || filePath.endsWith('index.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );

    app.use((req, res, next) => {
      if (req.method !== 'GET' || !fs.existsSync(indexHtml)) {
        next();
        return;
      }
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(indexHtml);
    });
  }

  app.use(errorHandler);
  return app;
}
