import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { useNavigate } from 'react-router-dom';
import {
  onIdTokenChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { firebaseAuth, googleProvider } from '@/config/firebase';
import { authService } from '@/services/auth.service';
import type { User } from '@/types';

interface AuthContextType {
  user: User | null;
  token: string | null;
  loading: boolean;
  isAuthenticated: boolean;
  authProvider: 'firebase' | 'local' | null;
  login: (email: string, password: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  hasRole: (role: string) => boolean;
  hasAnyRole: (roles: string[]) => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const FIREBASE_FALLBACK_CODES = new Set([
  'auth/operation-not-allowed',
  'auth/configuration-not-found',
  'auth/user-not-found',
  'auth/invalid-credential',
]);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('o2a_token'));
  const [authProvider, setAuthProvider] = useState<'firebase' | 'local' | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;

    const unsubscribe = onIdTokenChanged(firebaseAuth, async (fbUser) => {
      if (fbUser) {
        try {
          const idToken = await fbUser.getIdToken();
          localStorage.setItem('o2a_token', idToken);
          const currentUser = await authService.getMe();
          if (active) {
            setToken(idToken);
            setUser(currentUser);
            setAuthProvider('firebase');
            setLoading(false);
          }
          return;
        } catch {
          // If backend rejects an unprovisioned/inactive Firebase user, sign out locally
          await signOut(firebaseAuth).catch(() => {});
          localStorage.removeItem('o2a_token');
          if (active) {
            setToken(null);
            setUser(null);
            setAuthProvider(null);
            setLoading(false);
          }
          return;
        }
      }

      // Check local JWT session if no Firebase session exists
      const storedToken = localStorage.getItem('o2a_token');
      if (!storedToken) {
        if (active) {
          setUser(null);
          setToken(null);
          setAuthProvider(null);
          setLoading(false);
        }
        return;
      }

      try {
        const currentUser = await authService.getMe();
        if (active) {
          setUser(currentUser);
          setToken(storedToken);
          setAuthProvider('local');
        }
      } catch {
        localStorage.removeItem('o2a_token');
        if (active) {
          setUser(null);
          setToken(null);
          setAuthProvider(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    try {
      const credential = await signInWithEmailAndPassword(firebaseAuth, email, password);
      const idToken = await credential.user.getIdToken();
      const response = await authService.loginWithFirebase(idToken);
      localStorage.setItem('o2a_token', response.access_token);
      setToken(response.access_token);
      setUser(response.user);
      setAuthProvider('firebase');
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: string }).code)
          : '';
      // If Firebase user hasn't been provisioned in Console yet, allow verified local O2A DB login
      if (FIREBASE_FALLBACK_CODES.has(code)) {
        const response = await authService.login({ email, password });
        localStorage.setItem('o2a_token', response.access_token);
        setToken(response.access_token);
        setUser(response.user);
        setAuthProvider('local');
        return;
      }
      // If backend rejected the Firebase user (e.g. 403 unprovisioned), sign out Firebase client
      if (firebaseAuth.currentUser) {
        await signOut(firebaseAuth).catch(() => {});
      }
      throw err;
    }
  }, []);

  const loginWithGoogle = useCallback(async () => {
    const credential = await signInWithPopup(firebaseAuth, googleProvider);
    try {
      const idToken = await credential.user.getIdToken();
      const response = await authService.loginWithFirebase(idToken);
      localStorage.setItem('o2a_token', response.access_token);
      setToken(response.access_token);
      setUser(response.user);
      setAuthProvider('firebase');
    } catch (err) {
      await signOut(firebaseAuth).catch(() => {});
      localStorage.removeItem('o2a_token');
      throw err;
    }
  }, []);

  const sendPasswordReset = useCallback(async (email: string) => {
    await sendPasswordResetEmail(firebaseAuth, email);
  }, []);

  const logout = useCallback(async () => {
    try {
      if (localStorage.getItem('o2a_token')) {
        await authService.logout();
      }
    } catch {
      // Ignore logout audit network errors so local sign-out always succeeds
    } finally {
      await signOut(firebaseAuth).catch(() => {});
      localStorage.removeItem('o2a_token');
      setToken(null);
      setUser(null);
      setAuthProvider(null);
      navigate('/login', { replace: true });
    }
  }, [navigate]);

  const hasRole = useCallback(
    (role: string) => {
      if (!user) return false;
      const target = role.toUpperCase();
      return user.roles.some((r) => r.toUpperCase() === target);
    },
    [user]
  );

  const hasAnyRole = useCallback(
    (roles: string[]) => {
      if (!user) return false;
      const allowed = new Set(roles.map((r) => r.toUpperCase()));
      return user.roles.some((r) => allowed.has(r.toUpperCase()));
    },
    [user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(user && token),
        authProvider,
        login,
        loginWithGoogle,
        sendPasswordReset,
        logout,
        hasRole,
        hasAnyRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
