import { useAccountData } from '../hooks/useAccountData';
import type { BackendHealthStatus } from '../hooks/useBackendHealth';
import { useDelayedLoading } from '../hooks/useDelayedLoading';
import type { AccountSummaryResponse, UserResponse } from '../types/api';
import { BackendWakeupBanner } from './BackendStatusBanner';
import { AccountHero } from './dashboard/AccountHero';
import { Topbar } from './dashboard/Topbar';
import { TransactionHistory } from './dashboard/TransactionHistory';
import { TransferForm } from './dashboard/TransferForm';
import { AccountHeroSkeleton } from './ui/Skeleton';
import { StateCard } from './ui/StateCard';

interface DashboardProps {
  user: UserResponse;
  initialAccounts: AccountSummaryResponse[];
  healthStatus: BackendHealthStatus;
  elapsedSeconds: number;
  onRetryHealth: () => void;
  onLogout: () => void;
  onUnauthorized: () => void;
}

export function Dashboard({
  user,
  initialAccounts,
  healthStatus,
  elapsedSeconds,
  onRetryHealth,
  onLogout,
  onUnauthorized,
}: DashboardProps) {
  const {
    accounts,
    txPage,
    currentPage,
    setCurrentPage,
    isLoadingInitial,
    isRefreshing,
    isLoadingTransactions,
    loadError,
    refreshData,
  } = useAccountData({ initialAccounts, onUnauthorized });

  const activeAccount = accounts[0] ?? null;
  const showHeroSkeleton = useDelayedLoading(isLoadingInitial && !activeAccount, 150);

  const handleTransferComplete = async () => {
    setCurrentPage(0);
    await refreshData(0);
  };

  return (
    <div className="dashboard-shell">
      <Topbar user={user} healthStatus={healthStatus} onLogout={onLogout} />

      <main id="main-content" className="dashboard-main">
        <BackendWakeupBanner
          status={healthStatus}
          elapsedSeconds={elapsedSeconds}
          onRetry={onRetryHealth}
        />

        <div className="dashboard-top-grid">
          {activeAccount ? (
            <AccountHero
              account={activeAccount}
              isRefreshing={isRefreshing}
              onRefresh={() => void refreshData(currentPage)}
            />
          ) : showHeroSkeleton ? (
            <AccountHeroSkeleton />
          ) : loadError ? (
            <section id="resumen" className="card">
              <StateCard
                variant="error"
                title="No pudimos cargar tu cuenta"
                description={loadError}
                onRetry={() => void refreshData(currentPage)}
              />
            </section>
          ) : null}

          <TransferForm
            activeAccount={activeAccount}
            onTransferComplete={handleTransferComplete}
            onUnauthorized={onUnauthorized}
          />
        </div>

        <div className="dashboard-bottom">
          <TransactionHistory
            txPage={txPage}
            currentPage={currentPage}
            isLoading={isLoadingTransactions}
            loadError={loadError}
            onPageChange={setCurrentPage}
            onRetry={() => void refreshData(currentPage)}
          />
        </div>
      </main>
    </div>
  );
}

export default Dashboard;
