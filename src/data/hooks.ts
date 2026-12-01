import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useDemoStore } from '@/data/demoState';
import { allPoolViews, findPoolView, type PoolView } from '@/data/selectors';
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

export function usePoolViews(): { views: PoolView[]; now: number; wallet: string | null } {
  const state = useDemoState();
  const { address } = useActiveWallet();
  const now = useNow(1000);
  const views = useMemo(() => allPoolViews(state, address, now), [state, address, now]);
  return { views, now, wallet: address };
}

export function usePoolView(poolId: string | undefined): {
  view: PoolView | null;
  now: number;
  wallet: string | null;
} {
  const state = useDemoState();
  const { address } = useActiveWallet();
  const now = useNow(1000);
  const view = useMemo(
    () => (poolId ? findPoolView(state, poolId, address, now) : null),
    [state, poolId, address, now],
  );
  return { view, now, wallet: address };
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
