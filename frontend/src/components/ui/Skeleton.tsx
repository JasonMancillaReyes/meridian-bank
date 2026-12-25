interface SkeletonProps {
  width?: string;
  height?: string;
  variant?: 'line' | 'circle' | 'pill';
  onDark?: boolean;
  className?: string;
}

export function Skeleton({
  width = '100%',
  height = '14px',
  variant = 'line',
  onDark = false,
  className = '',
}: SkeletonProps) {
  const classes = [
    'skeleton',
    variant === 'circle' ? 'skeleton-circle' : '',
    variant === 'pill' ? 'skeleton-pill' : '',
    onDark ? 'skeleton-on-dark' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return <span className={classes} style={{ width, height }} aria-hidden="true" />;
}

export function AccountHeroSkeleton() {
  return (
    <section className="account-hero" aria-busy="true" aria-live="polite">
      <span className="sr-only">Cargando información de cuenta…</span>
      <div className="account-hero-info skeleton-stack">
        <Skeleton width="120px" height="14px" onDark />
        <Skeleton width="260px" height="58px" onDark />
        <div className="skeleton-row">
          <Skeleton width="185px" height="36px" onDark />
          <Skeleton width="142px" height="14px" onDark />
        </div>
      </div>
      <div className="account-actions">
        <Skeleton width="112px" height="36px" onDark />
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
              <Skeleton width="40px" height="40px" variant="circle" />
              <div className="tx-skeleton-lines">
                <Skeleton width={idx % 2 === 0 ? '62%' : '48%'} height="14px" />
                <Skeleton width={idx % 2 === 0 ? '74%' : '58%'} height="12px" />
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
            <Skeleton width="36px" height="36px" variant="circle" />
            <Skeleton width="124px" height="18px" />
          </div>
          <div className="topbar-right">
            <Skeleton width="112px" height="34px" />
            <Skeleton width="108px" height="36px" />
          </div>
        </div>
      </header>

      <main id="main-content" className="dashboard-main">
        <AccountHeroSkeleton />

        <div className="dashboard-grid">
          <section className="card">
            <div className="skeleton-stack" style={{ marginBottom: '1.25rem' }}>
              <Skeleton width="145px" height="18px" />
              <Skeleton width="180px" height="14px" />
            </div>
            <div className="form">
              <div className="skeleton-stack">
                <Skeleton width="100px" height="14px" />
                <Skeleton width="100%" height="44px" />
              </div>
              <div className="skeleton-stack">
                <Skeleton width="64px" height="14px" />
                <Skeleton width="100%" height="64px" />
                <Skeleton width="140px" height="12px" />
              </div>
              <div className="skeleton-stack">
                <Skeleton width="140px" height="14px" />
                <Skeleton width="100%" height="44px" />
              </div>
              <Skeleton width="100%" height="44px" />
            </div>
          </section>

          <section className="card">
            <div className="skeleton-stack" style={{ marginBottom: '1.25rem' }}>
              <Skeleton width="165px" height="18px" />
              <Skeleton width="110px" height="14px" />
            </div>
            <TransactionListSkeleton rows={4} />
          </section>
        </div>
      </main>
    </div>
  );
}
