interface SkeletonProps {
  width?: string;
  height?: string;
  variant?: 'line' | 'circle' | 'pill';
  className?: string;
}

export function Skeleton({
  width = '100%',
  height = '14px',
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

  return <span className={classes} style={{ width, height }} aria-hidden="true" />;
}

export function AccountHeroSkeleton() {
  return (
    <section className="card balance-card" aria-busy="true" aria-live="polite">
      <span className="sr-only">Cargando información de cuenta…</span>
      <div className="balance-top">
        <div className="account-label">
          <Skeleton width="132px" height="12px" />
        </div>
        <Skeleton width="240px" height="58px" />
      </div>
      <div className="balance-bottom">
        <div className="account-meta">
          <Skeleton width="160px" height="16px" />
          <Skeleton width="120px" height="36px" />
        </div>
        <div className="balance-footer-row">
          <Skeleton width="136px" height="12px" />
          <Skeleton width="104px" height="36px" />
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
              <Skeleton width="38px" height="38px" variant="circle" />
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

export function DashboardSkeleton() {
  return (
    <div className="dashboard-shell" aria-busy="true" aria-live="polite">
      <span className="sr-only">Cargando tu panel de Meridian Bank…</span>
      <header className="topbar">
        <div className="topbar-inner">
          <div className="skeleton-row">
            <Skeleton width="20px" height="20px" variant="pill" />
            <Skeleton width="136px" height="14px" />
          </div>
          <div className="topbar-right">
            <Skeleton width="34px" height="34px" variant="pill" />
            <Skeleton width="112px" height="36px" />
          </div>
        </div>
      </header>

      <main id="main-content" className="dashboard-main">
        <div className="dashboard-top-grid">
          <AccountHeroSkeleton />

          <section className="card">
            <div className="card-header">
              <Skeleton width="145px" height="12px" />
              <Skeleton width="150px" height="12px" />
            </div>
            <div className="form">
              <div className="skeleton-stack">
                <Skeleton width="100px" height="12px" />
                <Skeleton width="100%" height="42px" />
              </div>
              <div className="skeleton-stack">
                <Skeleton width="64px" height="12px" />
                <Skeleton width="100%" height="60px" />
                <Skeleton width="140px" height="12px" />
              </div>
              <div className="skeleton-stack">
                <Skeleton width="120px" height="12px" />
                <Skeleton width="100%" height="42px" />
              </div>
              <Skeleton width="100%" height="44px" />
            </div>
          </section>
        </div>

        <div className="dashboard-bottom">
          <section className="card">
            <div className="card-header">
              <Skeleton width="165px" height="12px" />
              <Skeleton width="90px" height="12px" />
            </div>
            <TransactionListSkeleton rows={4} />
          </section>
        </div>
      </main>
    </div>
  );
}
