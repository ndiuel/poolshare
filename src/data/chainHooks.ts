import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchChainConfig, fetchChainSnapshot, fetchCreatorPass, mapChainView } from '@/chain/poolshare';
import { POOLSHARE_PROGRAM_ID } from '@/state/settings';
import { useSettings } from '@/state/settings';
import { useActiveWallet } from '@/wallet/useActiveWallet';
import { useNow } from '@/lib/time';
import type { PoolView } from '@/data/selectors';
import { DEMO_CONFIG, type ProtocolConfig } from '@/data/protocol';

export function useOnChain(): boolean {
  const mode = useSettings((state) => state.mode);
  return mode === 'live' && Boolean(POOLSHARE_PROGRAM_ID);
}

export function useChainPools(enabled: boolean) {
  const wallet = useActiveWallet();
  const now = useNow(2000);
  const query = useQuery({
    queryKey: ['chain', 'snapshot'],
    queryFn: fetchChainSnapshot,
    enabled,
    staleTime: 15_000,
    refetchInterval: enabled ? 20_000 : false,
    retry: 1,
  });

  const views = useMemo<PoolView[]>(() => {
    if (!query.data) return [];
    const mapped = query.data.pools.map((entry) =>
      mapChainView(entry, query.data!.tickets, query.data!.markets, wallet.address, now),
    );
    const rank: Record<PoolView['status'], number> = {
      OPEN: 0,
      LOCKED: 1,
      RESOLVING: 2,
      SETTLED: 3,
      CANCELLED: 4,
    };
    return mapped.sort((a, b) => {
      if (rank[a.status] !== rank[b.status]) return rank[a.status] - rank[b.status];
      if (a.status === 'OPEN') return a.pool.entryDeadline - b.pool.entryDeadline;
      return b.pool.createdAt - a.pool.createdAt;
    });
  }, [query.data, wallet.address, now]);

  return { ...query, views };
}

export function useChainConfig(enabled: boolean) {
  const query = useQuery({
    queryKey: ['chain', 'config'],
    queryFn: fetchChainConfig,
    enabled,
    staleTime: 60_000,
    retry: 1,
  });
  return { config: (query.data ?? null) as Record<string, any> | null, ...query };
}

export function useCreatorPass(address: string | null, enabled: boolean) {
  const query = useQuery({
    queryKey: ['chain', 'pass', address],
    queryFn: () => fetchCreatorPass(address!),
    enabled: enabled && Boolean(address),
    staleTime: 30_000,
    retry: 0,
  });
  return { pass: (query.data ?? null) as Record<string, any> | null, ...query };
}

/** Chain config when live, demo defaults otherwise. */
export function useProtocolConfig(enabled: boolean): ProtocolConfig {
  const { config } = useChainConfig(enabled);
  if (!config) return DEMO_CONFIG;
  return {
    successFeeBps: Number(config.successFeeBps),
    creatorShareBps: Number(config.creatorShareBps),
    creatorPassPrice: BigInt(String(config.creatorPassPrice)),
    passPurchasesEnabled: Boolean(config.passPurchasesEnabled),
    creationPaused: Boolean(config.creationPaused),
    treasury: config.treasury.toBase58(),
  };
}
