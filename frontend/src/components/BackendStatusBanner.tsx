import { Loader2, RefreshCw, WifiOff } from 'lucide-react';
import type { BackendHealthStatus } from '../hooks/useBackendHealth';
import { Button } from './ui/Button';

interface BackendStatusProps {
  status: BackendHealthStatus;
  elapsedSeconds: number;
  onRetry: () => void;
}

export function BackendStatusPill({ status }: { status: BackendHealthStatus }) {
  if (status === 'up') {
    return (
      <span className="sr-only" role="status">
        Sistema operativo
      </span>
    );
  }
  if (status === 'offline') {
    return (
      <span className="status-pill status-offline" role="status">
        <WifiOff size={14} aria-hidden="true" />
        Sin conexión
      </span>
    );
  }
  return (
    <span className="status-pill status-waking" role="status">
      <Loader2 size={14} className="spin" aria-hidden="true" />
      {status === 'waking' ? 'Conectando…' : 'Verificando…'}
    </span>
  );
}

export function BackendWakeupBanner({ status, elapsedSeconds, onRetry }: BackendStatusProps) {
  if (status === 'up' || status === 'checking') {
    return null;
  }

  if (status === 'offline') {
    return (
      <div className="wakeup-banner wakeup-offline" role="alert">
        <div className="wakeup-icon">
          <WifiOff size={18} aria-hidden="true" />
        </div>
        <div className="wakeup-content">
          <strong>Sin conexión</strong>
          <p>No pudimos conectar. Revisa tu internet y reintenta.</p>
        </div>
        <Button variant="secondary" size="sm" onClick={onRetry}>
          <RefreshCw size={14} aria-hidden="true" />
          Reintentar
        </Button>
      </div>
    );
  }

  return (
    <div className="wakeup-banner wakeup-active" role="status" aria-live="polite">
      <div className="wakeup-icon">
        <Loader2 size={18} className="spin" aria-hidden="true" />
      </div>
      <div className="wakeup-content">
        <strong>Conectando ({elapsedSeconds}s)</strong>
        <p>Estamos conectando. Puede tardar hasta un minuto.</p>
      </div>
    </div>
  );
}
