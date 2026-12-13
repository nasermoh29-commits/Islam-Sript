import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();
googleAuthProvider.addScope('openid');
googleAuthProvider.addScope('email');
googleAuthProvider.addScope('profile');

export const signInWithGooglePopup = () => signInWithPopup(auth, googleAuthProvider);
export const signOutFirebase = () => signOut(auth);

export async function apiFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set('X-Requested-With', 'IslamScriptClient');
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  try {
    await auth.authStateReady();
    if (auth.currentUser) {
      const idToken = await auth.currentUser.getIdToken();
      if (idToken && !headers.has('Authorization')) {
        headers.set('Authorization', `Bearer ${idToken}`);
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
