import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { apiFetch, auth, signInWithGooglePopup, signOutFirebase } from '../lib/firebase.ts';
import type { User } from '../types/index.ts';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  refreshUser: () => Promise<void>;
  loginWithGoogle: () => Promise<User>;
  logout: () => Promise<void>;
  setUserDirect: (user: User | null) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const res = await apiFetch('/api/auth/me');
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = (await res.json()) as { user: User | null };
        setUser(data.user);
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    const unsub = auth
      ? onAuthStateChanged(auth, () => {
          if (mounted) {
            void refreshUser();
          }
        })
      : () => {};
    void refreshUser();
    return () => {
      mounted = false;
      unsub();
    };
  }, [refreshUser]);

  const loginWithGoogle = useCallback(async (): Promise<User> => {
    const credential = await signInWithGooglePopup();
    const idToken = await credential.user.getIdToken();
    const res = await fetch('/api/auth/google', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'IslamScriptClient',
      },
      body: JSON.stringify({ idToken, rememberMe: true }),
    });
    const data = (await res.json()) as { user?: User; error?: string };
    if (!res.ok || !data.user) {
      throw new Error(data.error || 'Google sign-in failed.');
    }
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
      await signOutFirebase();
    } catch {
      // ignore sign-out errors
    } finally {
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        refreshUser,
        loginWithGoogle,
        logout,
        setUserDirect: setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider.');
  }
  return ctx;
}
