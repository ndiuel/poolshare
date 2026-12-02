import type { BaseUnits } from './money';
import type { Side } from './types';

export interface Settlement {
  mode: 'split' | 'refund';
  /** The whole pot before the success fee. */
  grossPool: BaseUnits;
  /** Success fee, charged only when at least one ticket is perfect. */
  fee: BaseUnits;
  creatorFee: BaseUnits;
  platformFee: BaseUnits;
  /** What winners actually split (gross minus fee). */
  netPool: BaseUnits;
  /** Alias of grossPool, kept for existing callers. */
  totalPool: BaseUnits;
  winnerCount: number;
  participantCount: number;
  /** Net amount each winner receives on a normal claim. */
  basePayout: BaseUnits;
  /** Net integer-division remainder, swept by the final claimer. */
  dust: BaseUnits;
}

export const MAX_SUCCESS_FEE_BPS = 1_000;

/**
 * Winner-takes-an-equal-share, after the success fee.
 *
 * The fee is only charged in split mode. If nobody is perfect every ticket is
 * refunded in full and no fee is taken. Money stays integer base units.
 */
export function computeSettlement(
  totalPool: BaseUnits,
  winnerCount: number,
  participantCount: number,
  entryFee: BaseUnits,
  successFeeBps = 0,
  creatorShareBps = 0,
): Settlement {
  if (totalPool < 0n || entryFee < 0n) throw new Error('Amounts cannot be negative');
  if (participantCount < 0 || winnerCount < 0) throw new Error('Counts cannot be negative');
  if (winnerCount > participantCount) throw new Error('More winners than participants');
  if (successFeeBps < 0 || successFeeBps > MAX_SUCCESS_FEE_BPS) {
    throw new Error('Success fee must be between 0 and 1000 bps');
  }
  if (creatorShareBps < 0 || creatorShareBps > 10_000) {
    throw new Error('Creator share must be between 0 and 10000 bps');
  }

  if (winnerCount === 0) {
    return {
      mode: 'refund',
      grossPool: totalPool,
      fee: 0n,
      creatorFee: 0n,
      platformFee: 0n,
      netPool: totalPool,
      totalPool,
      winnerCount,
      participantCount,
      basePayout: entryFee,
      dust: 0n,
    };
  }

  const fee = (totalPool * BigInt(successFeeBps)) / 10_000n;
  const netPool = totalPool - fee;
  const basePayout = netPool / BigInt(winnerCount);
  const dust = netPool - basePayout * BigInt(winnerCount);
  const creatorFee = (fee * BigInt(creatorShareBps)) / 10_000n;
  const platformFee = fee - creatorFee;

  return {
    mode: 'split',
    grossPool: totalPool,
    fee,
    creatorFee,
    platformFee,
    netPool,
    totalPool,
    winnerCount,
    participantCount,
    basePayout,
    dust,
  };
}

/** What the `claimIndex`-th claimer (0-based) receives. */
export function payoutForClaim(settlement: Settlement, claimIndex: number): BaseUnits {
  if (claimIndex < 0) throw new Error('claimIndex cannot be negative');
  const claimers = settlement.mode === 'split' ? settlement.winnerCount : settlement.participantCount;
  if (claimIndex >= claimers) throw new Error('All claims have already been paid');
  const isLast = claimIndex === claimers - 1;
  return isLast ? settlement.basePayout + settlement.dust : settlement.basePayout;
}

/** Sum of every payout (net of the fee). */
export function totalPayouts(settlement: Settlement): BaseUnits {
  const claimers = settlement.mode === 'split' ? settlement.winnerCount : settlement.participantCount;
  return settlement.basePayout * BigInt(claimers) + settlement.dust;
}

export function isTicketPerfect(picks: readonly Side[], outcomes: readonly (Side | null)[]): boolean {
  if (picks.length !== outcomes.length) {
    throw new Error('Ticket and outcome lengths differ');
  }
  return outcomes.every((outcome, index) => outcome !== null && outcome === picks[index]);
}

export function countPerfectTickets(
  tickets: readonly { picks: readonly Side[] }[],
  outcomes: readonly (Side | null)[],
): number {
  return tickets.filter((ticket) => isTicketPerfect(ticket.picks, outcomes)).length;
}

/** The pool balance is derived from immutable entries, never a mutable counter. */
export function poolBalance(entryFee: BaseUnits, ticketCount: number): BaseUnits {
  if (ticketCount < 0) throw new Error('ticketCount cannot be negative');
  return entryFee * BigInt(ticketCount);
}

/** Gross minus the success fee, for UI estimates before settlement. */
export function netAfterFee(gross: BaseUnits, successFeeBps = 0): BaseUnits {
  if (gross < 0n) throw new Error('Amounts cannot be negative');
  if (successFeeBps < 0 || successFeeBps > MAX_SUCCESS_FEE_BPS) {
    throw new Error('Success fee must be between 0 and 1000 bps');
  }
  return gross - (gross * BigInt(successFeeBps)) / 10_000n;
}
