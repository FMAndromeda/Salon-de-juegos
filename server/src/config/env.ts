import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId: string;
  apiKey?: string;
  authDomain?: string;
  appId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
}

const currentDir = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(currentDir, '../../..');
const firebaseConfigPath = path.join(REPO_ROOT, 'firebase-applet-config.json');

function loadFirebaseAppletConfig(): FirebaseAppletConfig {
  if (!fs.existsSync(firebaseConfigPath)) {
    throw new Error(`No se encontró firebase-applet-config.json en ${firebaseConfigPath}`);
  }
  const raw = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf8')) as Partial<FirebaseAppletConfig>;
  if (!raw.projectId || !raw.firestoreDatabaseId) {
    throw new Error('firebase-applet-config.json debe incluir projectId y firestoreDatabaseId.');
  }
  return raw as FirebaseAppletConfig;
}

const firebaseCfg = loadFirebaseAppletConfig();

function parseEmailList(raw: string | undefined): Set<string> {
  if (!raw) return new Set();
  return new Set(
    raw
      .split(',')
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean)
  );
}

export const env = {
  port: Number(process.env.PORT) || 8080,
  isCloudRun: Boolean(process.env.K_SERVICE),
  projectId: process.env.GOOGLE_CLOUD_PROJECT || firebaseCfg.projectId,
  firestoreDatabaseId: process.env.FIRESTORE_DATABASE_ID || firebaseCfg.firestoreDatabaseId,
  adminEmails: parseEmailList(process.env.ADMIN_EMAILS),
  salonAccessCode: (process.env.SALON_ACCESS_CODE || '').trim(),
  discordWebhookUrl: (process.env.DISCORD_WEBHOOK_URL || '').trim(),
  publicAppUrl: (process.env.PUBLIC_APP_URL || '').trim().replace(/\/+$/, ''),
};
