import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useDemoStore } from '@/data/demoState';
import { allPoolViews, findPoolView, type PoolView } from '@/data/selectors';
import { useChainPools, useOnChain } from '@/data/chainHooks';
import { fetchChainPool, mapChainView } from '@/chain/poolshare';
import { useSettings } from '@/state/settings';
import { useNow } from '@/lib/time';
import { useActiveWallet } from '@/wallet/useActiveWallet';

export function useDemoState() {
  return useDemoStore((state) => state.state);
}

/** Live PREDICT devnet markets, fetched once and refreshed on a slow interval. */
export function useLiveMarkets() {
  const mode = useSettings((state) => state.mode);
  const query = useQuery({
    queryKey: ['predict-markets'],
    // Load the pm-AMM SDK only when live mode is actually used.
    queryFn: async () => {
      const module = await import('@/protocol/predict');
      return module.fetchPredictMarkets();
    },
    enabled: mode === 'live',
    staleTime: 60_000,
    retry: 1,
  });
  return {
    markets: query.data ?? [],
    isLoading: query.isLoading,
    error: query.error
      ? new Error(query.error instanceof Error ? query.error.message : String(query.error))
      : null,
    refetch: query.refetch,
  };
}

export function usePoolViews(): {
  views: PoolView[];
  now: number;
  wallet: string | null;
  loading: boolean;
} {
  const state = useDemoState();
  const { address } = useActiveWallet();
  const now = useNow(1000);
  const onChain = useOnChain();
  const chain = useChainPools(onChain);
  const demoViews = useMemo(
    () => allPoolViews(state, address, now),
    [state, address, now],
  );
  return {
    views: onChain ? chain.views : demoViews,
    now,
    wallet: address,
    loading: onChain ? chain.isLoading : false,
  };
}

export function usePoolView(poolId: string | undefined): {
  view: PoolView | null;
  now: number;
  wallet: string | null;
  loading: boolean;
} {
  const state = useDemoState();
  const { address } = useActiveWallet();
  const now = useNow(1000);
  const onChain = useOnChain();
  const chain = useChainPools(onChain);

  const snapshotView = useMemo(() => {
    if (!poolId || !onChain) return null;
    return chain.views.find((entry) => entry.pool.id === poolId) ?? null;
  }, [poolId, onChain, chain.views]);

  // A pool created a moment ago is not in the cached snapshot yet. Read that
  // one pool directly so the page lands on it instead of waiting for a scan.
  const single = useQuery({
    queryKey: ['chain', 'pool', poolId],
    queryFn: () => fetchChainPool(poolId!),
    enabled: onChain && Boolean(poolId) && !snapshotView,
    staleTime: 15_000,
    retry: 1,
  });

  const view = useMemo(() => {
    if (!poolId) return null;
    if (!onChain) return findPoolView(state, poolId, address, now);
    if (snapshotView) return snapshotView;
    if (single.data) {
      return mapChainView(
        single.data.pool,
        single.data.tickets,
        single.data.markets,
        address,
        now,
      );
    }
    return null;
  }, [state, poolId, address, now, onChain, snapshotView, single.data]);

  const loading = onChain
    ? chain.isLoading ||
      chain.isFetching ||
      (!snapshotView && (single.isLoading || single.isFetching))
    : false;

  return {
    view,
    now,
    wallet: address,
    loading,
  };
}

/** Fixture markets plus live venue markets, keyed by id. */
export function useMarketMap() {
  const state = useDemoState();
  const { markets: live } = useLiveMarkets();
  return useMemo(
    () => new Map([...state.markets, ...live].map((market) => [market.id, market])),
    [state.markets, live],
  );
}
