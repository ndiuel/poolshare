export type Side = 'YES' | 'NO';

export type PoolStatus = 'OPEN' | 'LOCKED' | 'RESOLVING' | 'SETTLED' | 'CANCELLED';

/** Where pool funds actually live. Never let the UI blur these together. */
export type EscrowMode = 'onchain' | 'demo';

/** Minimal, chain-agnostic reference to one PREDICT binary market. */
export interface PoolLeg {
  /** PREDICT market id (u64, decimal string). */
  marketId: string;
  /** PREDICT Market account PDA. */
  marketAddress: string;
  /** Question text, mirrored from the market account at pool creation. */
  question: string;
  /** Unix seconds when the market stops trading. */
  endTs: number;
  /** Market authority that can resolve it. Used for the creator-conflict guard. */
  authority: string;
}

export interface Pool {
  id: string;
  creator: string;
  name: string;
  description: string;
  entryFee: bigint;
  maxParticipants: number;
  /** Unix seconds. Must be at or before the earliest leg's endTs. */
  entryDeadline: number;
  createdAt: number;
  legs: PoolLeg[];
  escrow: EscrowMode;
  escrowAddress?: string;
  cancelled: boolean;
  /** Editorial flag for the Discover hero. */
  featured?: boolean;
  /** On-chain PDA when escrow === 'onchain'. */
  address?: string;
  /** Fee terms snapshotted into the pool at creation. */
  successFeeBps?: number;
  creatorShareBps?: number;
  feeTreasury?: string;
}

export interface Ticket {
  id: string;
  poolId: string;
  wallet: string;
  entryAmount: bigint;
  /** One side per leg, in pool leg order. Immutable once submitted. */
  picks: Side[];
  createdAt: number;
  claimed: boolean;
  payout?: bigint;
  /** On-chain ticket PDA when the pool is on-chain. */
  address?: string;
  index?: number;
  finalized?: boolean;
  isWinner?: boolean;
}

export type LegOutcome = Side;

export interface MarketOutcomeRecord {
  marketId: string;
  outcome: LegOutcome;
  /** Where the outcome came from. `onchain` means verified against the PREDICT account. */
  source: 'onchain' | 'demo';
  resolvedAt: number;
}
