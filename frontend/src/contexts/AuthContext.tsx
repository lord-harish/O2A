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
  createUserWithEmailAndPassword,
  onIdTokenChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { firebaseAuth, googleProvider } from '@/config/firebase';
import { authService, type RegisterRequest } from '@/services/auth.service';
import type { User } from '@/types';

interface AuthContextType {
  user: User | null;
  token: string | null;
  loading: boolean;
  isAuthenticated: boolean;
  authProvider: 'firebase' | 'local' | null;
  login: (email: string, password: string) => Promise<void>;
  registerAccount: (data: RegisterRequest) => Promise<void>;
  loginWithGoogle: (allowSignup?: boolean) => Promise<void>;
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

const FIREBASE_PROVIDER_DISABLED_CODES = new Set([
  'auth/operation-not-allowed',
  'auth/configuration-not-found',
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
          // If backend rejects (e.g. during registration before /firebase/register completes or unprovisioned),
          // avoid disrupting an active signup call by only clearing if not already authenticated
          const existingLocal = localStorage.getItem('o2a_token');
          if (active && !existingLocal) {
            setToken(null);
            setUser(null);
            setAuthProvider(null);
          }
          if (active) setLoading(false);
          return;
        }
      }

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
      if (FIREBASE_FALLBACK_CODES.has(code)) {
        const response = await authService.login({ email, password });
        localStorage.setItem('o2a_token', response.access_token);
        setToken(response.access_token);
        setUser(response.user);
        setAuthProvider('local');
        return;
      }
      if (firebaseAuth.currentUser) {
        await signOut(firebaseAuth).catch(() => {});
      }
      throw err;
    }
  }, []);

  const registerAccount = useCallback(async (data: RegisterRequest) => {
    try {
      const credential = await createUserWithEmailAndPassword(
        firebaseAuth,
        data.email,
        data.password
      );
      await updateProfile(credential.user, { displayName: data.name });
      const idToken = await credential.user.getIdToken(true);
      const response = await authService.registerWithFirebase({
        idToken,
        name: data.name,
        phone: data.phone || undefined,
      });
      localStorage.setItem('o2a_token', response.access_token);
      setToken(response.access_token);
      setUser(response.user);
      setAuthProvider('firebase');
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: string }).code)
          : '';
      if (FIREBASE_PROVIDER_DISABLED_CODES.has(code)) {
        const response = await authService.register(data);
        localStorage.setItem('o2a_token', response.access_token);
        setToken(response.access_token);
        setUser(response.user);
        setAuthProvider('local');
        return;
      }
      if (firebaseAuth.currentUser) {
        await signOut(firebaseAuth).catch(() => {});
      }
      throw err;
    }
  }, []);

  const loginWithGoogle = useCallback(async (allowSignup = false) => {
    const credential = await signInWithPopup(firebaseAuth, googleProvider);
    try {
      const idToken = await credential.user.getIdToken();
      let response;
      if (allowSignup) {
        try {
          response = await authService.registerWithFirebase({
            idToken,
            name: credential.user.displayName || undefined,
          });
        } catch (regErr) {
          const status = (regErr as { response?: { status?: number } })?.response?.status;
          if (status === 409) {
            response = await authService.loginWithFirebase(idToken);
          } else {
            throw regErr;
          }
        }
      } else {
        response = await authService.loginWithFirebase(idToken);
      }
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
        registerAccount,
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
