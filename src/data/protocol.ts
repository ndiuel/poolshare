import { fixtureAddress } from '@/protocol/types';

/** Protocol parameters as the admin would set them in the on-chain Config. */
export interface ProtocolConfig {
  successFeeBps: number;
  creatorShareBps: number;
  creatorPassPrice: bigint;
  passPurchasesEnabled: boolean;
  creationPaused: boolean;
  treasury: string;
}

/**
 * Demo defaults matching the program's initialized Config:
 * 5% success fee on winnings, 50/50 creator/platform, 20 USDC lifetime pass.
 * The real values are read from the Config PDA once the program is deployed.
 */
export const DEMO_CONFIG: ProtocolConfig = {
  successFeeBps: 500,
  creatorShareBps: 5_000,
  creatorPassPrice: 20_000_000n,
  passPurchasesEnabled: true,
  creationPaused: false,
  treasury: fixtureAddress('poolshare-treasury'),
};
