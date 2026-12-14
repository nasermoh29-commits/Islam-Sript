import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, type Auth } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

let authInstance: Auth | null = null;
let googleProviderInstance: GoogleAuthProvider | null = null;

try {
  const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
  authInstance = getAuth(app);
  googleProviderInstance = new GoogleAuthProvider();
  googleProviderInstance.addScope('openid');
  googleProviderInstance.addScope('email');
  googleProviderInstance.addScope('profile');
} catch (err) {
  console.warn('Firebase client auth unavailable in this environment:', err);
}

export const auth = authInstance;
export const googleAuthProvider = googleProviderInstance;

export const signInWithGooglePopup = () => {
  if (!authInstance || !googleProviderInstance) {
    throw new Error('Google sign-in is unavailable in this environment.');
  }
  return signInWithPopup(authInstance, googleProviderInstance);
};

export const signOutFirebase = () => {
  if (!authInstance) return Promise.resolve();
  return signOut(authInstance);
};

export async function apiFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set('X-Requested-With', 'IslamScriptClient');
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  try {
    if (authInstance) {
      await authInstance.authStateReady();
      if (authInstance.currentUser) {
        const idToken = await authInstance.currentUser.getIdToken();
        if (idToken && !headers.has('Authorization')) {
          headers.set('Authorization', `Bearer ${idToken}`);
        }
      }
    }
  } catch {
    // Fall back to HTTP-only session cookie
  }

  return fetch(input, {
    ...init,
    credentials: 'include',
    headers,
  });
}
