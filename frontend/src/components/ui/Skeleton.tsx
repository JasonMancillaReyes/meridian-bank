import type { BackendHealthStatus } from '../../hooks/useBackendHealth';
import { BackendWakeupBanner } from '../BackendStatusBanner';

interface SkeletonProps {
  width?: string;
  height?: string;
  variant?: 'line' | 'circle' | 'pill';
  className?: string;
}

interface PageSkeletonProps {
  healthStatus?: BackendHealthStatus;
  elapsedSeconds?: number;
  onRetryHealth?: () => void;
}

export function Skeleton({
  width,
  height,
  variant = 'line',
  className = '',
}: SkeletonProps) {
  const classes = [
    'skeleton',
    variant === 'circle' ? 'skeleton-circle' : '',
    variant === 'pill' ? 'skeleton-pill' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const style = {
    ...(width !== undefined ? { width } : {}),
    ...(height !== undefined ? { height } : {}),
  };

  return <span className={classes} style={style} aria-hidden="true" />;
}

export function AuthScreenSkeleton({
  healthStatus,
  elapsedSeconds = 0,
  onRetryHealth,
}: PageSkeletonProps) {
  return (
    <div className="auth-page" aria-busy="true" aria-live="polite">
      <span className="sr-only">Cargando Meridian Bank…</span>

      <section className="auth-hero" aria-hidden="true">
        <div className="skeleton-row">
          <Skeleton width="20px" height="20px" variant="pill" />
          <Skeleton width="136px" height="14px" />
          <Skeleton width="6px" height="6px" variant="pill" />
        </div>

        <div className="auth-hero-copy">
          <div className="skeleton-stack">
            <Skeleton width="82%" height="40px" />
            <Skeleton width="58%" height="40px" />
          </div>
          <div className="auth-hero-lead">
            <Skeleton width="88%" height="16px" />
          </div>
          <div className="auth-features">
            <div className="auth-feature">
              <Skeleton width="18px" height="18px" />
              <Skeleton width="150px" height="14px" />
            </div>
            <div className="auth-feature">
              <Skeleton width="18px" height="18px" />
              <Skeleton width="220px" height="14px" />
            </div>
            <div className="auth-feature">
              <Skeleton width="18px" height="18px" />
              <Skeleton width="195px" height="14px" />
            </div>
          </div>
        </div>

        <div className="auth-preview-card">
          <div className="auth-preview-top">
            <Skeleton width="116px" height="11px" />
            <Skeleton width="62px" height="20px" />
          </div>
          <Skeleton width="200px" height="34px" />
          <Skeleton width="136px" height="12px" />
        </div>

        <div className="auth-hero-footer">
          <Skeleton width="230px" height="12px" />
        </div>
      </section>

      <main id="main-content" className="auth-panel">
        <div className="auth-card">
          <div className="auth-card-top">
            <Skeleton width="132px" height="24px" />
          </div>

          {healthStatus && onRetryHealth && (
            <BackendWakeupBanner
              status={healthStatus}
              elapsedSeconds={elapsedSeconds}
              onRetry={onRetryHealth}
            />
          )}

          <div className="auth-tabs-skeleton" aria-hidden="true">
            <div className="auth-tab-skeleton">
              <Skeleton width="96px" height="12px" />
            </div>
            <div className="auth-tab-skeleton">
              <Skeleton width="96px" height="12px" />
            </div>
          </div>

          <div className="form" aria-hidden="true">
            <div className="skeleton-stack">
              <Skeleton width="118px" height="12px" />
              <Skeleton width="100%" height="44px" />
            </div>
            <div className="skeleton-stack">
              <Skeleton width="88px" height="12px" />
              <Skeleton width="100%" height="44px" />
            </div>
            <Skeleton width="100%" height="44px" />
          </div>
        </div>
      </main>
    </div>
  );
}

export function AccountHeroSkeleton() {
  return (
    <section className="card balance-card" aria-busy="true" aria-live="polite">
      <span className="sr-only">Cargando información de cuenta…</span>
      <div className="balance-top">
        <div className="account-label">
          <Skeleton width="132px" height="12px" />
        </div>
        <Skeleton width="240px" height="54px" />
      </div>
      <div className="balance-bottom">
        <div className="account-meta">
          <Skeleton width="162px" height="16px" />
          <Skeleton width="120px" height="36px" />
        </div>
        <div className="balance-footer-row">
          <Skeleton width="144px" height="14px" />
          <Skeleton width="108px" height="36px" />
        </div>
      </div>
    </section>
  );
}

export function TransactionListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="tx-groups" aria-busy="true" aria-live="polite">
      <span className="sr-only">Cargando movimientos recientes…</span>
      <div className="tx-group">
        <div className="tx-group-heading">
          <Skeleton width="68px" height="12px" />
        </div>
        <div className="tx-list">
          {Array.from({ length: rows }, (_, idx) => (
            <div key={idx} className="tx-skeleton-item">
              <Skeleton className="tx-skeleton-icon" />
              <div className="tx-skeleton-lines">
                <Skeleton width={idx % 2 === 0 ? '48%' : '38%'} height="14px" />
                <Skeleton width={idx % 2 === 0 ? '60%' : '50%'} height="12px" />
              </div>
              <Skeleton width="84px" height="16px" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function DashboardSkeleton({
  healthStatus,
  elapsedSeconds = 0,
  onRetryHealth,
}: PageSkeletonProps) {
  return (
    <div className="dashboard-shell" aria-busy="true" aria-live="polite">
      <span className="sr-only">Cargando tu panel de Meridian Bank…</span>
      <header className="topbar">
        <div className="topbar-inner">
          <div className="skeleton-row">
            <Skeleton width="20px" height="20px" variant="pill" />
            <Skeleton width="136px" height="14px" />
            <Skeleton width="6px" height="6px" variant="pill" />
          </div>
          <div className="topbar-right">
            <div className="topbar-user">
              <Skeleton width="34px" height="34px" variant="pill" />
              <Skeleton width="124px" height="36px" />
            </div>
          </div>
        </div>
      </header>

      <main id="main-content" className="dashboard-main">
        {healthStatus && onRetryHealth && (
          <BackendWakeupBanner
            status={healthStatus}
            elapsedSeconds={elapsedSeconds}
            onRetry={onRetryHealth}
          />
        )}

        <div className="dashboard-top-grid">
          <AccountHeroSkeleton />

          <section className="card">
            <div className="card-header">
              <div className="card-header-stack">
                <Skeleton width="148px" height="13px" />
                <Skeleton width="168px" height="12px" />
              </div>
            </div>
            <div className="form">
              <div className="skeleton-stack">
                <Skeleton width="104px" height="12px" />
                <Skeleton width="100%" height="44px" />
                <Skeleton width="204px" height="12px" />
              </div>
              <div className="skeleton-stack">
                <Skeleton width="54px" height="12px" />
                <Skeleton width="100%" height="60px" />
                <Skeleton width="140px" height="12px" />
              </div>
              <div className="skeleton-stack">
                <Skeleton width="148px" height="12px" />
                <Skeleton width="100%" height="44px" />
              </div>
              <Skeleton width="100%" height="44px" />
            </div>
          </section>
        </div>

        <div className="dashboard-bottom">
          <section className="card">
            <div className="card-header">
              <Skeleton width="165px" height="13px" />
              <Skeleton width="88px" height="12px" />
            </div>
            <TransactionListSkeleton rows={4} />
          </section>
        </div>
      </main>
    </div>
  );
}
