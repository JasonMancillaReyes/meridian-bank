import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { AuthScreen } from './components/AuthScreen';
import { AuthScreenSkeleton, DashboardSkeleton } from './components/ui/Skeleton';
import { useBackendHealth } from './hooks/useBackendHealth';
import { useDelayedLoading } from './hooks/useDelayedLoading';
import { ApiError, getMe, logoutUser } from './lib/api';
import type { AccountSummaryResponse, AuthResponse, UserResponse } from './types/api';

const LEGACY_TOKEN_KEY = 'meridian_access_token';
const SESSION_HINT_KEY = 'meridian_session_hint';
const LazyDashboard = lazy(() => import('./components/Dashboard'));

function clearLegacyClientTokens() {
  try {
    localStorage.removeItem(LEGACY_TOKEN_KEY);
    sessionStorage.removeItem(LEGACY_TOKEN_KEY);
  } catch {
    // Ignore storage errors
  }
}

function hasSessionHint(): boolean {
  try {
    return localStorage.getItem(SESSION_HINT_KEY) === '1';
  } catch {
    return false;
  }
}

function setSessionHint(active: boolean) {
  try {
    if (active) {
      localStorage.setItem(SESSION_HINT_KEY, '1');
    } else {
      localStorage.removeItem(SESSION_HINT_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function App() {
  const health = useBackendHealth();
  const [user, setUser] = useState<UserResponse | null>(null);
  const [accounts, setAccounts] = useState<AccountSummaryResponse[]>([]);
  const [restoringSession, setRestoringSession] = useState(true);
  const [expectDashboard] = useState<boolean>(() => hasSessionHint());
  const showRestoreSkeleton = useDelayedLoading(restoringSession, 150);

  const clearSession = useCallback(() => {
    clearLegacyClientTokens();
    setSessionHint(false);
    setUser(null);
    setAccounts([]);
  }, []);

  const handleLogout = useCallback(async () => {
    try {
      await logoutUser();
    } catch {
      // Clear local session state regardless of network result
    } finally {
      clearSession();
    }
  }, [clearSession]);

  useEffect(() => {
    clearLegacyClientTokens();
    let cancelled = false;

    getMe()
      .then((me) => {
        if (cancelled) return;
        setSessionHint(true);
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
  }, [clearSession]);

  const handleAuthenticated = (auth: AuthResponse) => {
    clearLegacyClientTokens();
    setSessionHint(true);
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
          expectDashboard ? (
            <DashboardSkeleton
              healthStatus={health.status}
              elapsedSeconds={health.elapsedSeconds}
              onRetryHealth={health.retry}
            />
          ) : (
            <AuthScreenSkeleton
              healthStatus={health.status}
              elapsedSeconds={health.elapsedSeconds}
              onRetryHealth={health.retry}
            />
          )
        ) : (
          <main id="main-content" className="loading-screen" aria-busy="true">
            <span className="sr-only" role="status" aria-live="polite">
              Cargando tu cuenta de Meridian Bank…
            </span>
          </main>
        )
      ) : user ? (
        <Suspense fallback={<DashboardSkeleton />}>
          <LazyDashboard
            user={user}
            initialAccounts={accounts}
            healthStatus={health.status}
            elapsedSeconds={health.elapsedSeconds}
            onRetryHealth={health.retry}
            onLogout={() => void handleLogout()}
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
