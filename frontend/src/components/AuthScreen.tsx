import { useState, type FormEvent } from 'react';
import { Landmark, ShieldCheck, Zap, ArrowLeftRight, AlertCircle, Loader2 } from 'lucide-react';
import type { BackendHealthStatus } from '../hooks/useBackendHealth';
import { ApiError, loginUser, registerUser } from '../lib/api';
import type { AuthResponse } from '../types/api';
import { BackendStatusPill, BackendWakeupBanner } from './BackendStatusBanner';

interface AuthScreenProps {
  healthStatus: BackendHealthStatus;
  elapsedSeconds: number;
  onRetryHealth: () => void;
  onAuthenticated: (auth: AuthResponse) => void;
}

type AuthMode = 'login' | 'register';

export function AuthScreen({
  healthStatus,
  elapsedSeconds,
  onRetryHealth,
  onAuthenticated,
}: AuthScreenProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setErrorMessage(null);
    setFieldErrors({});
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setErrorMessage(null);
    setFieldErrors({});

    try {
      const response =
        mode === 'register'
          ? await registerUser({ fullName, email, password })
          : await loginUser({ email, password });
      onAuthenticated(response);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
        setFieldErrors(err.fieldErrors);
      } else {
        setErrorMessage('No fue posible conectar con el servidor. Inténtalo nuevamente.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <section className="auth-hero">
        <div className="brand brand-light">
          <span className="brand-mark brand-mark-gold">
            <Landmark size={20} aria-hidden="true" />
          </span>
          Meridian Bank
        </div>

        <div className="auth-hero-copy">
          <h1>Banca digital moderna, clara y segura.</h1>
          <p>
            Administra tu saldo en USD, envía transferencias instantáneas protegidas con
            idempotencia y revisa cada movimiento en tiempo real.
          </p>
          <div className="auth-features">
            <div className="auth-feature">
              <ShieldCheck size={18} aria-hidden="true" />
              <span>Autenticación JWT y contraseñas cifradas con BCrypt</span>
            </div>
            <div className="auth-feature">
              <ArrowLeftRight size={18} aria-hidden="true" />
              <span>Transferencias atómicas con bloqueo optimista e idempotencia</span>
            </div>
            <div className="auth-feature">
              <Zap size={18} aria-hidden="true" />
              <span>Precalentamiento automático del servidor en la nube</span>
            </div>
          </div>
        </div>

        <p className="auth-hero-footer">
          Entorno de demostración · Java 21 · Spring Boot · PostgreSQL · React
        </p>
      </section>

      <main className="auth-panel">
        <div className="auth-card">
          <div className="auth-card-top">
            <h2>{mode === 'login' ? 'Bienvenido de vuelta' : 'Crea tu cuenta'}</h2>
            <BackendStatusPill status={healthStatus} />
          </div>

          <BackendWakeupBanner
            status={healthStatus}
            elapsedSeconds={elapsedSeconds}
            onRetry={onRetryHealth}
          />

          <div className="auth-tabs" role="tablist" aria-label="Opciones de acceso">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              className={`auth-tab ${mode === 'login' ? 'active' : ''}`}
              onClick={() => switchMode('login')}
            >
              Iniciar sesión
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              className={`auth-tab ${mode === 'register' ? 'active' : ''}`}
              onClick={() => switchMode('register')}
            >
              Crear cuenta
            </button>
          </div>

          <form className="form" onSubmit={handleSubmit} noValidate>
            {errorMessage && (
              <div className="alert alert-error" role="alert">
                <AlertCircle size={17} aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
            )}

            {mode === 'register' && (
              <div className="field">
                <label htmlFor="fullName">Nombre completo</label>
                <input
                  id="fullName"
                  name="fullName"
                  type="text"
                  autoComplete="name"
                  placeholder="Ej. Ada Lovelace"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className={fieldErrors.fullName ? 'input-error' : ''}
                  required
                />
                {fieldErrors.fullName && <span className="field-error">{fieldErrors.fullName}</span>}
              </div>
            )}

            <div className="field">
              <label htmlFor="email">Correo electrónico</label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="tu@correo.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={fieldErrors.email ? 'input-error' : ''}
                required
              />
              {fieldErrors.email && <span className="field-error">{fieldErrors.email}</span>}
            </div>

            <div className="field">
              <label htmlFor="password">Contraseña</label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                placeholder={mode === 'login' ? 'Tu contraseña' : 'Mínimo 8 caracteres'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={fieldErrors.password ? 'input-error' : ''}
                required
              />
              {fieldErrors.password && <span className="field-error">{fieldErrors.password}</span>}
            </div>

            <button type="submit" className="btn btn-primary btn-full" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 size={16} className="spin" aria-hidden="true" />
                  Procesando…
                </>
              ) : mode === 'login' ? (
                'Ingresar'
              ) : (
                'Registrarme'
              )}
            </button>
          </form>

          {mode === 'register' && (
            <div className="demo-note">
              Al crear tu cuenta recibirás automáticamente una cuenta en USD con{' '}
              <strong>$1,000.00</strong> de saldo inicial para probar transferencias.
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
