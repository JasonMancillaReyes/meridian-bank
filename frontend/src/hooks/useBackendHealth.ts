import { useCallback, useEffect, useRef, useState } from 'react';
import { checkHealth } from '../lib/api';

export type BackendHealthStatus = 'checking' | 'waking' | 'up' | 'offline';

const WAKING_THRESHOLD_MS = 1200;
const RETRY_INTERVAL_MS = 4000;
const MAX_WAIT_MS = 90000;

export function useBackendHealth() {
  const [status, setStatus] = useState<BackendHealthStatus>('checking');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [attemptCount, setAttemptCount] = useState(0);

  const startedAtRef = useRef<number>(Date.now());
  const activeRunRef = useRef<number>(0);

  const startHealthMonitor = useCallback(() => {
    const runId = activeRunRef.current + 1;
    activeRunRef.current = runId;
    startedAtRef.current = Date.now();
    setStatus('checking');
    setElapsedSeconds(0);
    setAttemptCount(0);

    let disposed = false;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let wakingTimer: ReturnType<typeof setTimeout> | undefined;
    let tickTimer: ReturnType<typeof setInterval> | undefined;
    let currentController: AbortController | undefined;

    const clearTimers = () => {
      if (retryTimer) clearTimeout(retryTimer);
      if (wakingTimer) clearTimeout(wakingTimer);
      if (tickTimer) clearInterval(tickTimer);
      if (currentController) currentController.abort();
    };

    tickTimer = setInterval(() => {
      if (disposed || activeRunRef.current !== runId) return;
      setElapsedSeconds(Math.floor((Date.now() - startedAtRef.current) / 1000));
    }, 1000);

    wakingTimer = setTimeout(() => {
      if (disposed || activeRunRef.current !== runId) return;
      setStatus((prev) => (prev === 'checking' ? 'waking' : prev));
    }, WAKING_THRESHOLD_MS);

    const ping = async () => {
      if (disposed || activeRunRef.current !== runId) return;
      setAttemptCount((prev) => prev + 1);
      currentController = new AbortController();

      try {
        const ok = await checkHealth(currentController.signal);
        if (disposed || activeRunRef.current !== runId) return;
        if (ok) {
          clearTimers();
          setStatus('up');
          return;
        }
      } catch {
        if (disposed || activeRunRef.current !== runId) return;
      }

      const elapsed = Date.now() - startedAtRef.current;
      if (elapsed >= MAX_WAIT_MS) {
        clearTimers();
        setStatus('offline');
        return;
      }

      setStatus('waking');
      retryTimer = setTimeout(() => {
        void ping();
      }, RETRY_INTERVAL_MS);
    };

    void ping();

    return () => {
      disposed = true;
      clearTimers();
    };
  }, []);

  useEffect(() => {
    const cleanup = startHealthMonitor();
    return cleanup;
  }, [startHealthMonitor]);

  const retry = useCallback(() => {
    startHealthMonitor();
  }, [startHealthMonitor]);

  return { status, elapsedSeconds, attemptCount, retry };
}
