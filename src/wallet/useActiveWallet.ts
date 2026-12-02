import { useWallet } from '@solana/wallet-adapter-react';
import { DEMO_WALLET } from '@/data/demoState';
import { useSettings } from '@/state/settings';

export interface ActiveWallet {
  address: string | null;
  connected: boolean;
  demo: boolean;
}

/**
 * The connected wallet when there is one; otherwise a stable local identity so
 * the flows (My Pools, tickets, claims) stay explorable. Escrow is simulated
 * until the on-chain program is configured, so the local identity is always
 * labelled as such in the UI.
 */
export function useActiveWallet(): ActiveWallet {
  const { publicKey, connected } = useWallet();
  const mode = useSettings((state) => state.mode);

  if (connected && publicKey) {
    return { address: publicKey.toBase58(), connected: true, demo: false };
  }
  // Live mode is on-chain: no invented identity for signed actions.
  if (mode === 'live') {
    return { address: null, connected: false, demo: false };
  }
  return { address: DEMO_WALLET, connected: false, demo: true };
}
