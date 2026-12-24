import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { AuthScreen } from './components/AuthScreen';
import { DashboardSkeleton } from './components/ui/Skeleton';
import { useBackendHealth } from './hooks/useBackendHealth';
import { useDelayedLoading } from './hooks/useDelayedLoading';
import { ApiError, getMe } from './lib/api';
import type { AccountSummaryResponse, AuthResponse, UserResponse } from './types/api';

const TOKEN_STORAGE_KEY = 'meridian_access_token';
const LazyDashboard = lazy(() => import('./components/Dashboard'));

function readStoredToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

function clearLegacyToken() {
  try {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function App() {
  const health = useBackendHealth();
  const [token, setToken] = useState<string | null>(() => readStoredToken());
  const [user, setUser] = useState<UserResponse | null>(null);
  const [accounts, setAccounts] = useState<AccountSummaryResponse[]>([]);
  const [restoringSession, setRestoringSession] = useState<boolean>(() => Boolean(readStoredToken()));
  const showRestoreSkeleton = useDelayedLoading(restoringSession, 150);

  const clearSession = useCallback(() => {
    try {
      sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    clearLegacyToken();
    setToken(null);
    setUser(null);
    setAccounts([]);
  }, []);

  useEffect(() => {
    clearLegacyToken();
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
    try {
      sessionStorage.setItem(TOKEN_STORAGE_KEY, auth.accessToken);
    } catch {
      // Ignore storage errors
    }
    clearLegacyToken();
    setToken(auth.accessToken);
    setUser(auth.user);
    setAccounts(auth.accounts);
  };

  return (
    <>
      <a className="skip-link" href="#main-content">
        Saltar al contenido principal
      </a>

      {restoringSession ? (
        showRestoreSkeleton ? (
          <DashboardSkeleton />
        ) : (
          <main id="main-content" className="loading-screen" aria-busy="true">
            <span className="sr-only" role="status" aria-live="polite">
              Cargando tu cuenta de Meridian Bank…
            </span>
          </main>
        )
      ) : token && user ? (
        <Suspense fallback={<DashboardSkeleton />}>
          <LazyDashboard
            token={token}
            user={user}
            initialAccounts={accounts}
            healthStatus={health.status}
            elapsedSeconds={health.elapsedSeconds}
            onRetryHealth={health.retry}
            onLogout={clearSession}
            onUnauthorized={clearSession}
          />
        </Suspense>
      ) : (
        <AuthScreen
          healthStatus={health.status}
          elapsedSeconds={health.elapsedSeconds}
          onRetryHealth={health.retry}
          onAuthenticated={handleAuthenticated}
        />
      )}
    </>
  );
}

export default App;
