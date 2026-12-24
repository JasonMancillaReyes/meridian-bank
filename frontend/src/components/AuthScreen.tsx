import { useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { ArrowLeftRight, Landmark, ShieldCheck, Zap } from 'lucide-react';
import type { BackendHealthStatus } from '../hooks/useBackendHealth';
import { ApiError, loginUser, registerUser } from '../lib/api';
import type { AuthResponse } from '../types/api';
import { BackendStatusPill, BackendWakeupBanner } from './BackendStatusBanner';
import { Alert } from './ui/Alert';
import { Button } from './ui/Button';
import { TextField } from './ui/TextField';

interface AuthScreenProps {
  healthStatus: BackendHealthStatus;
  elapsedSeconds: number;
  onRetryHealth: () => void;
  onAuthenticated: (auth: AuthResponse) => void;
}

type AuthMode = 'login' | 'register';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

  const submittingRef = useRef(false);
  const loginTabRef = useRef<HTMLButtonElement>(null);
  const registerTabRef = useRef<HTMLButtonElement>(null);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setErrorMessage(null);
    setFieldErrors({});
  };

  const handleTabKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      const nextMode: AuthMode = mode === 'login' ? 'register' : 'login';
      switchMode(nextMode);
      if (nextMode === 'login') {
        loginTabRef.current?.focus();
      } else {
        registerTabRef.current?.focus();
      }
    } else if (event.key === 'Home') {
      event.preventDefault();
      switchMode('login');
      loginTabRef.current?.focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      switchMode('register');
      registerTabRef.current?.focus();
    }
  };

  const validate = (): Record<string, string> => {
    const errors: Record<string, string> = {};
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();

    if (mode === 'register') {
      if (!trimmedName) {
        errors.fullName = 'El nombre completo es obligatorio.';
      } else if (trimmedName.length > 150) {
        errors.fullName = 'El nombre debe tener máximo 150 caracteres.';
      }
    }

    if (!trimmedEmail) {
      errors.email = 'El correo electrónico es obligatorio.';
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      errors.email = 'Ingresa un correo electrónico válido.';
    }

    if (!password) {
      errors.password = 'La contraseña es obligatoria.';
    } else if (mode === 'register' && (password.length < 8 || password.length > 72)) {
      errors.password = 'La contraseña debe tener entre 8 y 72 caracteres.';
    }

    return errors;
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (submittingRef.current) return;

    setErrorMessage(null);
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      return;
    }

    setFieldErrors({});
    submittingRef.current = true;
    setSubmitting(true);

    try {
      const response =
        mode === 'register'
          ? await registerUser({ fullName: fullName.trim(), email: email.trim(), password })
          : await loginUser({ email: email.trim(), password });
      onAuthenticated(response);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
        setFieldErrors(err.fieldErrors);
      } else {
        setErrorMessage('No fue posible conectar con el servidor. Inténtalo nuevamente.');
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <section className="auth-hero" aria-label="Presentación de Meridian Bank">
        <div className="brand brand-light">
          <span className="brand-mark brand-mark-gold">
            <Landmark size={20} aria-hidden="true" />
          </span>
          <span>Meridian Bank</span>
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
              <span>Cookies HttpOnly, refresh token rotativo y contraseñas BCrypt</span>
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

      <main id="main-content" className="auth-panel">
        <div className="auth-card">
          <div className="auth-card-top">
            <h2>{mode === 'login' ? 'Bienvenido' : 'Crea tu cuenta'}</h2>
            <BackendStatusPill status={healthStatus} />
          </div>

          <BackendWakeupBanner
            status={healthStatus}
            elapsedSeconds={elapsedSeconds}
            onRetry={onRetryHealth}
          />

          <div
            className="auth-tabs"
            role="tablist"
            aria-label="Opciones de acceso"
            tabIndex={-1}
            onKeyDown={handleTabKeyDown}
          >
            <button
              ref={loginTabRef}
              id="tab-login"
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              aria-controls="auth-tabpanel"
              tabIndex={mode === 'login' ? 0 : -1}
              className={`auth-tab ${mode === 'login' ? 'active' : ''}`}
              onClick={() => switchMode('login')}
            >
              Iniciar sesión
            </button>
            <button
              ref={registerTabRef}
              id="tab-register"
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              aria-controls="auth-tabpanel"
              tabIndex={mode === 'register' ? 0 : -1}
              className={`auth-tab ${mode === 'register' ? 'active' : ''}`}
              onClick={() => switchMode('register')}
            >
              Crear cuenta
            </button>
          </div>

          <div
            id="auth-tabpanel"
            role="tabpanel"
            aria-labelledby={mode === 'login' ? 'tab-login' : 'tab-register'}
          >
            <form className="form" onSubmit={(e) => void handleSubmit(e)} noValidate>
              {errorMessage && <Alert variant="error">{errorMessage}</Alert>}

              {mode === 'register' && (
                <TextField
                  label="Nombre completo"
                  name="fullName"
                  type="text"
                  autoComplete="name"
                  placeholder="Ej. Ada Lovelace"
                  value={fullName}
                  error={fieldErrors.fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    if (fieldErrors.fullName) {
                      setFieldErrors((prev) => ({ ...prev, fullName: '' }));
                    }
                  }}
                  required
                />
              )}

              <TextField
                label="Correo electrónico"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="tu@correo.com"
                value={email}
                error={fieldErrors.email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (fieldErrors.email) {
                    setFieldErrors((prev) => ({ ...prev, email: '' }));
                  }
                }}
                required
              />

              <TextField
                label="Contraseña"
                name="password"
                type="password"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                placeholder={mode === 'login' ? 'Tu contraseña' : 'Mínimo 8 caracteres'}
                value={password}
                error={fieldErrors.password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (fieldErrors.password) {
                    setFieldErrors((prev) => ({ ...prev, password: '' }));
                  }
                }}
                required
              />

              <Button
                type="submit"
                variant="primary"
                fullWidth
                loading={submitting}
                loadingText="Procesando…"
              >
                {mode === 'login' ? 'Ingresar' : 'Registrarme'}
              </Button>
            </form>

            {mode === 'register' && (
              <div className="demo-note">
                Al crear tu cuenta recibirás automáticamente una cuenta en USD con{' '}
                <strong>$1,000.00</strong> de saldo inicial para probar transferencias.
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
