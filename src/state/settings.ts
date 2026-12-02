import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type DataMode = 'demo' | 'live';

interface SettingsStore {
  mode: DataMode;
  setMode: (mode: DataMode) => void;
}

/**
 * `demo` = fixture markets + local escrow simulation.
 * `live` = real venue reads; escrow is on-chain when the program is configured.
 * Defaulting to demo means the product is always explorable.
 */
export const useSettings = create<SettingsStore>()(
  persist(
    (set) => ({
      mode: 'demo',
      setMode: (mode) => set({ mode }),
    }),
    { name: 'poolshare.settings.v1' },
  ),
);

export type Cluster = 'devnet' | 'mainnet-beta';

function readCluster(): Cluster {
  const explicit = (import.meta.env.VITE_CLUSTER as string | undefined)?.trim().toLowerCase();
  if (explicit === 'mainnet' || explicit === 'mainnet-beta') return 'mainnet-beta';
  if (explicit === 'devnet') return 'devnet';
  // No explicit cluster: infer from the RPC host so the wallet, reads and
  // sends cannot silently target different networks.
  const rpc = (import.meta.env.VITE_RPC_URL as string | undefined) ?? '';
  if (/devnet/i.test(rpc)) return 'devnet';
  if (/mainnet/i.test(rpc)) return 'mainnet-beta';
  return 'devnet';
}

export const CLUSTER: Cluster = readCluster();
export const NETWORK_LABEL = CLUSTER === 'mainnet-beta' ? 'Mainnet' : 'Devnet';
export const EXPLORER_CLUSTER = CLUSTER === 'mainnet-beta' ? '' : '?cluster=devnet';

export function explorerAddress(address: string): string {
  return `https://explorer.solana.com/address/${address}${EXPLORER_CLUSTER}`;
}

export const RPC_URL: string = (() => {
  const direct = (import.meta.env.VITE_RPC_URL as string | undefined)?.trim();
  const forceProxy = (import.meta.env.VITE_RPC_PROXY as string | undefined) === '1';
  // OrbitFlare has no CORS headers, so route it through our same-origin proxy.
  const needsProxy = forceProxy || Boolean(direct && /orbitflare/i.test(direct));
  if (needsProxy) {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173';
    return `${origin}/api/rpc`;
  }
  return direct || (CLUSTER === 'mainnet-beta'
    ? 'https://api.mainnet-beta.solana.com'
    : 'https://api.devnet.solana.com');
})();

export const HAS_CUSTOM_RPC =
  Boolean((import.meta.env.VITE_RPC_URL as string | undefined)?.trim()) ||
  (import.meta.env.VITE_RPC_PROXY as string | undefined) === '1';

/** `getProgramAccounts` scans use a separate endpoint (OrbitFlare's free plan caps scans). */
export const DISCOVERY_RPC: string =
  (import.meta.env.VITE_DISCOVERY_RPC as string | undefined)?.trim() ||
  (CLUSTER === 'mainnet-beta'
    ? 'https://api.mainnet-beta.solana.com'
    : 'https://api.devnet.solana.com');

const MAINNET_USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const DEVNET_USDC = '3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ';

export const USDC_MINT: string =
  (import.meta.env.VITE_USDC_MINT as string | undefined)?.trim() ||
  (CLUSTER === 'mainnet-beta' ? MAINNET_USDC : DEVNET_USDC);

export const PREDICT_PROGRAM_ID = 'GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y';
/** Set once the escrow program is deployed on the selected cluster. */
export const POOLSHARE_PROGRAM_ID =
  (import.meta.env.VITE_POOLSHARE_PROGRAM_ID as string | undefined)?.trim() || '';

