import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, getAccounts, getAccountTransactions } from '../lib/api';
import type { AccountSummaryResponse, PagedResponse, TransactionResponse } from '../types/api';

const PAGE_SIZE = 10;

interface UseAccountDataOptions {
  token: string;
  initialAccounts: AccountSummaryResponse[];
  onUnauthorized: () => void;
}

export function useAccountData({
  token,
  initialAccounts,
  onUnauthorized,
}: UseAccountDataOptions) {
  const [accounts, setAccounts] = useState<AccountSummaryResponse[]>(initialAccounts);
  const [txPage, setTxPage] = useState<PagedResponse<TransactionResponse> | null>(null);
  const [currentPage, setCurrentPage] = useState(0);
  const [isLoadingInitial, setIsLoadingInitial] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoadingTransactions, setIsLoadingTransactions] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const hasLoadedOnceRef = useRef(false);

  const refreshData = useCallback(
    async (pageToLoad = currentPage) => {
      if (hasLoadedOnceRef.current) {
        setIsRefreshing(true);
      } else {
        setIsLoadingInitial(true);
      }
      setIsLoadingTransactions(true);
      setLoadError(null);

      try {
        const freshAccounts = await getAccounts(token);
        setAccounts(freshAccounts);
        const primary = freshAccounts[0];
        if (primary) {
          const history = await getAccountTransactions(token, primary.id, pageToLoad, PAGE_SIZE);
          setTxPage(history);
        } else {
          setTxPage(null);
        }
        hasLoadedOnceRef.current = true;
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          onUnauthorized();
          return;
        }
        if (err instanceof ApiError) {
          setLoadError(err.message);
        } else {
          setLoadError(
            'No pudimos cargar tus movimientos. Revisa tu conexión e inténtalo nuevamente.',
          );
        }
      } finally {
        setIsLoadingInitial(false);
        setIsRefreshing(false);
        setIsLoadingTransactions(false);
      }
    },
    [currentPage, onUnauthorized, token],
  );

  useEffect(() => {
    void refreshData(currentPage);
  }, [currentPage, refreshData]);

  return {
    accounts,
    txPage,
    currentPage,
    setCurrentPage,
    isLoadingInitial,
    isRefreshing,
    isLoadingTransactions,
    loadError,
    refreshData,
  };
}
