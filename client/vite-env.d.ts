/// <reference types="vite/client" />

declare module '@firebase-config' {
  export interface FirebaseAppletConfig {
    projectId: string;
    firestoreDatabaseId: string;
    apiKey?: string;
    authDomain?: string;
    appId?: string;
    storageBucket?: string;
    messagingSenderId?: string;
  }
  const config: FirebaseAppletConfig;
  export default config;
}
