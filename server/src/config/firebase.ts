import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { env } from './env.js';

const adminApp = getApps()[0] ?? initializeApp({ projectId: env.projectId });

export const adminAuth = getAuth(adminApp);
export const db = getFirestore(adminApp, env.firestoreDatabaseId);
