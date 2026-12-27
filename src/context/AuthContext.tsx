import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  deleteUser,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import type { ActiveSession, LocalUser } from '../types/career';
import { auth, googleProvider } from '../firebase';
import {
  deleteAllUserCloudData,
  ensureUserAccountDoc,
  updateUserOnboardingStatus,
} from '../services/firestoreService';
import { clearGmailToken } from '../services/gmailService';

const DEMO_MODE_KEY = 'cc_os_demo_sandbox_active_v1';
const SESSIONS_KEY = 'cc_os_sessions_v1';
const ONBOARDED_KEY = 'cc_os_onboarded_v1';

interface AuthContextValue {
  user: LocalUser | null;
  firebaseUser: User | null;
  authReady: boolean;
  isDemoMode: boolean;
  isCloudConnected: boolean;
  authBusy: boolean;
  authError: string | null;
  sessions: ActiveSession[];
  hasCompletedOnboarding: boolean;
  completeOnboarding: () => void;
  resetOnboarding: () => void;
  signInWithGoogle: () => Promise<{ ok: boolean; error?: string }>;
  enterDemoSandbox: () => void;
  signOut: () => Promise<void>;
  revokeSession: (sessionId: string) => void;
  revokeOtherSessions: () => void;
  deleteAccount: (publishedSlug?: string | null) => Promise<{ ok: boolean; error?: string }>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function makeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return (parts[0]?.slice(0, 2) || 'CC').toUpperCase();
}

function detectDevice(): { device: string; browser: string } {
  if (typeof navigator === 'undefined') return { device: 'Desktop', browser: 'Browser' };
  const ua = navigator.userAgent;
  const device = /Mobile|Android|iPhone|iPad/i.test(ua)
    ? 'Mobile / Tablet'
    : /Mac OS/i.test(ua)
      ? 'macOS Desktop'
      : /Windows/i.test(ua)
        ? 'Windows Desktop'
        : 'Linux Desktop';
  const browser = /Edg/i.test(ua)
    ? 'Edge'
    : /Chrome/i.test(ua)
      ? 'Chrome'
      : /Safari/i.test(ua)
        ? 'Safari'
        : /Firefox/i.test(ua)
          ? 'Firefox'
          : 'Web Browser';
  return { device, browser };
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage limits
  }
}

function createCurrentSession(isCloud: boolean): ActiveSession {
  const info = detectDevice();
  const now = new Date().toISOString();
  return {
    id: `sess-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    device: info.device,
    browser: info.browser,
    locationLabel: isCloud
      ? 'Google Auth · Cloud Synced Session'
      : 'Demo Sandbox (This Browser Only)',
    startedAt: now,
    lastActiveAt: now,
    isCurrent: true,
  };
}

function makeDemoUser(): LocalUser {
  return {
    id: 'demo-local-user',
    email: 'demo@careerchoice.local',
    displayName: 'Alex Mercer (Demo)',
    avatarInitials: 'AM',
    photoURL: null,
    emailVerified: false,
    mode: 'demo-sandbox',
    createdAt: new Date().toISOString(),
    plan: 'Starter (Demo)',
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<LocalUser | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [sessions, setSessions] = useState<ActiveSession[]>([]);
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState<boolean>(() =>
    readJson<boolean>(ONBOARDED_KEY, true)
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        setFirebaseUser(fbUser);
        const displayName =
          fbUser.displayName?.trim() || fbUser.email?.split('@')[0] || 'Candidate';
        const nextUser: LocalUser = {
          id: fbUser.uid,
          email: fbUser.email || '',
          displayName,
          avatarInitials: makeInitials(displayName),
          photoURL: fbUser.photoURL,
          emailVerified: fbUser.emailVerified,
          mode: 'firebase-google',
          createdAt: fbUser.metadata.creationTime || new Date().toISOString(),
          plan: 'Starter',
        };
        setUser(nextUser);
        writeJson(DEMO_MODE_KEY, false);
        const initSession = createCurrentSession(true);
        setSessions((prev) => {
          const older = prev.filter((s) => !s.isCurrent).slice(0, 3);
          const updated = [initSession, ...older];
          writeJson(SESSIONS_KEY, updated);
          return updated;
        });

        setAuthReady(true);

        void ensureUserAccountDoc(fbUser)
          .then(({ onboardingCompleted }) => {
            setHasCompletedOnboarding(onboardingCompleted);
            writeJson(ONBOARDED_KEY, onboardingCompleted);
          })
          .catch((err) => {
            console.error('Failed ensuring Firebase user account document:', err);
          });
      } else {
        setFirebaseUser(null);
        const explicitDemo = readJson<boolean | null>(DEMO_MODE_KEY, null);
        if (explicitDemo === true) {
          // User explicitly chose Demo Sandbox preview
          const demo = makeDemoUser();
          setUser(demo);
          const storedSessions = readJson<ActiveSession[]>(SESSIONS_KEY, []);
          setSessions(
            storedSessions.length > 0 ? storedSessions : [createCurrentSession(false)]
          );
        } else {
          // Clean product entry: always start with the Sign-In screen first
          setUser(null);
          setSessions([]);
        }
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    setAuthBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
      return { ok: true };
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err && 'code' in err
          ? String((err as { code: unknown }).code)
          : '';
      let msg = 'Could not sign in with Google. Please try again.';
      if (code === 'auth/popup-closed-by-user') {
        msg = 'Google sign-in popup was closed before completing.';
      } else if (code === 'auth/popup-blocked') {
        msg = 'Browser blocked the Google sign-in popup. Allow popups for this site and try again.';
      } else if (code === 'auth/unauthorized-domain') {
        msg = 'This domain needs to be authorized in Firebase Console → Authentication → Settings.';
      } else if (err instanceof Error && err.message) {
        msg = err.message;
      }
      setAuthError(msg);
      return { ok: false, error: msg };
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const enterDemoSandbox = useCallback(() => {
    setAuthError(null);
    const demo = makeDemoUser();
    setUser(demo);
    const s = createCurrentSession(false);
    setSessions([s]);
    writeJson(SESSIONS_KEY, [s]);
    writeJson(DEMO_MODE_KEY, true);
  }, []);

  const signOut = useCallback(async () => {
    setAuthError(null);
    clearGmailToken();
    writeJson(DEMO_MODE_KEY, false);
    if (auth.currentUser) {
      try {
        await firebaseSignOut(auth);
      } catch (err) {
        console.error('Sign out error:', err);
      }
    }
    setFirebaseUser(null);
    setUser(null);
    setSessions([]);
  }, []);

  const revokeSession = useCallback((sessionId: string) => {
    setSessions((prev) => {
      const next = prev.filter((s) => s.id !== sessionId);
      writeJson(SESSIONS_KEY, next);
      return next;
    });
  }, []);

  const revokeOtherSessions = useCallback(() => {
    setSessions((prev) => {
      const current = prev.filter((s) => s.isCurrent);
      writeJson(SESSIONS_KEY, current);
      return current;
    });
  }, []);

  const completeOnboarding = useCallback(() => {
    setHasCompletedOnboarding(true);
    writeJson(ONBOARDED_KEY, true);
    if (auth.currentUser) {
      void updateUserOnboardingStatus(auth.currentUser.uid, true).catch((err) =>
        console.error('Failed persisting onboarding status:', err)
      );
    }
  }, []);

  const resetOnboarding = useCallback(() => {
    setHasCompletedOnboarding(false);
    writeJson(ONBOARDED_KEY, false);
    if (auth.currentUser) {
      void updateUserOnboardingStatus(auth.currentUser.uid, false).catch((err) =>
        console.error('Failed resetting onboarding status:', err)
      );
    }
  }, []);

  const deleteAccount = useCallback(
    async (publishedSlug?: string | null) => {
      setAuthBusy(true);
      try {
        const currentFb = auth.currentUser;
        if (currentFb) {
          await deleteAllUserCloudData(currentFb.uid, publishedSlug);
          try {
            await deleteUser(currentFb);
          } catch {
            // If Firebase demands recent login, user data is already purged; sign out cleanly
            await firebaseSignOut(auth);
          }
        }
        clearGmailToken();
        writeJson(DEMO_MODE_KEY, false);
        window.localStorage.removeItem(SESSIONS_KEY);
        setSessions([]);
        setFirebaseUser(null);
        setUser(null);
        return { ok: true };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to delete account.';
        return { ok: false, error: msg };
      } finally {
        setAuthBusy(false);
      }
    },
    []
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        firebaseUser,
        authReady,
        isDemoMode: user?.mode === 'demo-sandbox',
        isCloudConnected: user?.mode === 'firebase-google',
        authBusy,
        authError,
        sessions,
        hasCompletedOnboarding,
        completeOnboarding,
        resetOnboarding,
        signInWithGoogle,
        enterDemoSandbox,
        signOut,
        revokeSession,
        revokeOtherSessions,
        deleteAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
