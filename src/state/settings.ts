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
  return direct || 'https://api.devnet.solana.com';
})();

export const HAS_CUSTOM_RPC =
  Boolean((import.meta.env.VITE_RPC_URL as string | undefined)?.trim()) ||
  (import.meta.env.VITE_RPC_PROXY as string | undefined) === '1';

export const PREDICT_PROGRAM_ID = 'GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y';
export const DEVNET_USDC_MINT = '3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ';
/** Set once the escrow program is deployed; empty enables explicit demo escrow. */
export const POOLSHARE_PROGRAM_ID = (import.meta.env.VITE_POOLSHARE_PROGRAM_ID as string | undefined)?.trim() || '';
