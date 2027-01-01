'use client';

import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, signInWithCustomToken } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';

/**
 * Config pública de Firebase. No son secretos: quién puede leer qué lo deciden
 * las security rules (ver firestore.rules), que dejan leer solo `pulse`.
 */
function clientApp(): FirebaseApp | null {
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const appId = process.env.NEXT_PUBLIC_FIREBASE_APP_ID;

  // Sin config el juego igual anda: cae al polling de respaldo.
  if (!apiKey || !projectId || !appId) return null;

  return getApps().length
    ? getApp()
    : initializeApp({
        apiKey,
        projectId,
        appId,
        authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ?? `${projectId}.firebaseapp.com`,
      });
}

export function clientDb(): Firestore | null {
  const app = clientApp();
  return app && getFirestore(app);
}

/** Inicia sesión con el pase de voz que firmó el servidor. */
export async function signInForVoice(voiceToken: string) {
  const app = clientApp();
  if (app) await signInWithCustomToken(getAuth(app), voiceToken);
}
