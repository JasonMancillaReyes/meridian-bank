import { RefreshCw, WifiOff, CheckCircle2, Loader2 } from 'lucide-react';
import type { BackendHealthStatus } from '../hooks/useBackendHealth';

interface BackendStatusProps {
  status: BackendHealthStatus;
  elapsedSeconds: number;
  onRetry: () => void;
}

export function BackendStatusPill({ status }: { status: BackendHealthStatus }) {
  if (status === 'up') {
    return (
      <span className="status-pill status-up" role="status">
        <CheckCircle2 size={14} aria-hidden="true" />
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
      {status === 'waking' ? 'Despertando servidor…' : 'Verificando…'}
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
          <strong>No pudimos conectar con el servidor</strong>
          <p>
            Verifica que el backend esté encendido en Docker o que la variable{' '}
            <code>VITE_API_BASE_URL</code> apunte a la URL correcta.
          </p>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}>
          <RefreshCw size={14} aria-hidden="true" />
          Reintentar
        </button>
      </div>
    );
  }

  return (
    <div className="wakeup-banner wakeup-active" role="status" aria-live="polite">
      <div className="wakeup-icon">
        <Loader2 size={18} className="spin" aria-hidden="true" />
      </div>
      <div className="wakeup-content">
        <strong>Despertando el servidor ({elapsedSeconds}s)</strong>
        <p>
          En el plan gratuito de Render el backend se suspende por inactividad y puede tardar
          entre 30 y 60 segundos en responder. Estamos haciendo ping automático a{' '}
          <code>/actuator/health</code>.
        </p>
      </div>
    </div>
  );
}
