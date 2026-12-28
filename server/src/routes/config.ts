import { Router } from 'express';
import { env } from '../config/env.js';

export const configRouter = Router();

/** Flags públicos sin secretos para ajustar la UI (p. ej. toggle de aviso a Discord) */
configRouter.get('/config/public', (_req, res) => {
  res.json({
    discordWebhookConfigured: env.discordWebhookUrl.length > 0,
    accessCodeRequired: env.salonAccessCode.length > 0,
  });
});
