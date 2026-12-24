import { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { AuthScreen } from './components/AuthScreen';
import { Dashboard } from './components/Dashboard';
import { useBackendHealth } from './hooks/useBackendHealth';
import { ApiError, getMe } from './lib/api';
import type { AccountSummaryResponse, AuthResponse, UserResponse } from './types/api';

const TOKEN_STORAGE_KEY = 'meridian_access_token';

export function App() {
  const health = useBackendHealth();
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_STORAGE_KEY));
  const [user, setUser] = useState<UserResponse | null>(null);
  const [accounts, setAccounts] = useState<AccountSummaryResponse[]>([]);
  const [restoringSession, setRestoringSession] = useState<boolean>(() => Boolean(localStorage.getItem(TOKEN_STORAGE_KEY)));

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setUser(null);
    setAccounts([]);
  }, []);

  useEffect(() => {
    if (!token || user) {
      setRestoringSession(false);
      return;
    }

    let cancelled = false;
    setRestoringSession(true);

    getMe(token)
      .then((me) => {
        if (cancelled) return;
        setUser(me.user);
        setAccounts(me.accounts);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 401) {
          clearSession();
        }
      })
      .finally(() => {
        if (!cancelled) {
          setRestoringSession(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [clearSession, token, user]);

  const handleAuthenticated = (auth: AuthResponse) => {
    localStorage.setItem(TOKEN_STORAGE_KEY, auth.accessToken);
    setToken(auth.accessToken);
    setUser(auth.user);
    setAccounts(auth.accounts);
  };

  if (restoringSession) {
    return (
      <div className="loading-screen">
        <Loader2 size={28} className="spin" aria-hidden="true" />
        <p>Cargando tu cuenta de Meridian Bank…</p>
      </div>
    );
  }

  if (token && user) {
    return (
      <Dashboard
        token={token}
        user={user}
        initialAccounts={accounts}
        healthStatus={health.status}
        elapsedSeconds={health.elapsedSeconds}
        onRetryHealth={health.retry}
        onLogout={clearSession}
        onUnauthorized={clearSession}
      />
    );
  }

  return (
    <AuthScreen
      healthStatus={health.status}
      elapsedSeconds={health.elapsedSeconds}
      onRetryHealth={health.retry}
      onAuthenticated={handleAuthenticated}
    />
  );
}

export default App;
