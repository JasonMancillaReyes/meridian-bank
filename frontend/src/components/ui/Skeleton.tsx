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
        <Skeleton width="128px" height="12px" onDark />
        <Skeleton width="210px" height="44px" onDark />
        <div className="skeleton-row">
          <Skeleton width="165px" height="34px" variant="line" onDark />
          <Skeleton width="96px" height="28px" variant="pill" onDark />
        </div>
      </div>
      <div className="account-actions">
        <Skeleton width="108px" height="36px" onDark />
      </div>
    </section>
  );
}

export function TransactionListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="tx-list" aria-busy="true" aria-live="polite">
      <span className="sr-only">Cargando movimientos recientes…</span>
      {Array.from({ length: rows }, (_, idx) => (
        <div key={idx} className="tx-skeleton-item">
          <div className="tx-skeleton-left">
            <Skeleton width="38px" height="38px" variant="circle" />
            <div className="tx-skeleton-lines">
              <Skeleton width={idx % 2 === 0 ? '62%' : '48%'} height="14px" />
              <Skeleton width={idx % 2 === 0 ? '78%' : '65%'} height="12px" />
            </div>
          </div>
          <Skeleton width="84px" height="16px" />
        </div>
      ))}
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
            <Skeleton width="132px" height="28px" variant="pill" />
            <Skeleton width="110px" height="32px" />
          </div>
        </div>
      </header>

      <main id="main-content" className="dashboard-main">
        <AccountHeroSkeleton />

        <div className="dashboard-grid">
          <section className="card">
            <div className="skeleton-stack" style={{ marginBottom: '1.1rem' }}>
              <Skeleton width="145px" height="18px" />
              <Skeleton width="180px" height="12px" />
            </div>
            <div className="form">
              <div className="skeleton-stack">
                <Skeleton width="100px" height="12px" />
                <Skeleton width="100%" height="44px" />
              </div>
              <div className="skeleton-stack">
                <Skeleton width="90px" height="12px" />
                <Skeleton width="100%" height="44px" />
              </div>
              <div className="skeleton-stack">
                <Skeleton width="140px" height="12px" />
                <Skeleton width="100%" height="44px" />
              </div>
              <Skeleton width="100%" height="44px" />
            </div>
          </section>

          <section className="card">
            <div className="skeleton-stack" style={{ marginBottom: '1rem' }}>
              <Skeleton width="165px" height="18px" />
              <Skeleton width="110px" height="12px" />
            </div>
            <TransactionListSkeleton rows={4} />
          </section>
        </div>
      </main>
    </div>
  );
}
