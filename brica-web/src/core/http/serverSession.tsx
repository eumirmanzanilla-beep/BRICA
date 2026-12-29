import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  fetchCsrfToken,
  fetchCurrentSession,
  loginWithCredentials,
  logoutSession,
} from '../../auth/api/authApi';
import { clearCsrfToken, getCsrfToken, setCsrfToken, setUnauthorizedHandler } from './apiClient';
import { ApiProblemError } from './apiProblem';
import { queryClient } from './queryClient';
import type { AccountAccess } from '../navigation/permissions';

export type SessionStatus = 'loading' | 'authenticated' | 'unauthenticated';

export interface AuthSessionContextValue {
  status: SessionStatus;
  account: AccountAccess | null;
  login: (username: string, password: string) => Promise<AccountAccess>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<AccountAccess | null>;
}

const AuthSessionContext = createContext<AuthSessionContextValue | null>(null);

export function AuthSessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<SessionStatus>('loading');
  const [account, setAccount] = useState<AccountAccess | null>(null);

  const invalidateLocalSession = useCallback(() => {
    clearCsrfToken();
    queryClient.clear();
    setAccount(null);
    setStatus('unauthenticated');
  }, []);

  const refreshSession = useCallback(async (): Promise<AccountAccess | null> => {
    try {
      const current = await fetchCurrentSession();
      const csrf = await fetchCsrfToken();
      setCsrfToken(csrf);
      setAccount(current);
      setStatus('authenticated');
      return current;
    } catch (error) {
      if (error instanceof ApiProblemError && error.status === 401) {
        invalidateLocalSession();
        return null;
      }
      // Transient backend error without 401 should not fabricate an authenticated session
      clearCsrfToken();
      setAccount(null);
      setStatus('unauthenticated');
      return null;
    }
  }, [invalidateLocalSession]);

  useEffect(() => {
    setUnauthorizedHandler(invalidateLocalSession);
    return () => setUnauthorizedHandler(null);
  }, [invalidateLocalSession]);

  useEffect(() => {
    let cancelled = false;
    const bootstrap = async () => {
      try {
        const current = await fetchCurrentSession();
        const csrf = await fetchCsrfToken();
        if (!cancelled) {
          setCsrfToken(csrf);
          setAccount(current);
          setStatus('authenticated');
        }
      } catch {
        if (!cancelled) {
          clearCsrfToken();
          setAccount(null);
          setStatus('unauthenticated');
        }
      }
    };
    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (username: string, password: string): Promise<AccountAccess> => {
    const initialCsrf = await fetchCsrfToken();
    setCsrfToken(initialCsrf);
    const signedIn = await loginWithCredentials(username, password);
    const rotatedCsrf = await fetchCsrfToken();
    setCsrfToken(rotatedCsrf);
    queryClient.clear();
    setAccount(signedIn);
    setStatus('authenticated');
    return signedIn;
  }, []);

  const logout = useCallback(async (): Promise<void> => {
    try {
      if (!getCsrfToken()) {
        const hydrated = await fetchCsrfToken();
        setCsrfToken(hydrated);
      }
      await logoutSession();
    } catch {
      // Session cleanup must still happen locally even if server already expired session
    } finally {
      invalidateLocalSession();
    }
  }, [invalidateLocalSession]);

  return (
    <AuthSessionContext.Provider value={{ status, account, login, logout, refreshSession }}>
      {children}
    </AuthSessionContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuthSession(): AuthSessionContextValue {
  const ctx = useContext(AuthSessionContext);
  if (!ctx) {
    throw new Error('useAuthSession must be used within AuthSessionProvider');
  }
  return ctx;
}
