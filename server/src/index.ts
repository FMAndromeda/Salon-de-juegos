import { createApp } from './app.js';
import { env } from './config/env.js';

const app = createApp();
const host = env.isCloudRun ? '0.0.0.0' : '127.0.0.1';

const server = app.listen(env.port, host, () => {
  console.log(`Salón de Juegos escuchando en http://localhost:${env.port}`);
});

function shutdown(signal: string) {
  console.log(`Recibida señal ${signal}, cerrando servidor...`);
  server.close(() => process.exit(0));
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
