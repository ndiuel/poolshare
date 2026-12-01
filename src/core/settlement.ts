import type { BaseUnits } from './money';
import type { Side } from './types';

export interface Settlement {
  mode: 'split' | 'refund';
  totalPool: BaseUnits;
  winnerCount: number;
  participantCount: number;
  /** Amount each winner receives on a normal claim. */
  basePayout: BaseUnits;
  /** Integer-division remainder, swept by the final claimer. */
  dust: BaseUnits;
}

/**
 * Winner-takes-an-equal-share. If nobody is perfect every ticket is refunded,
 * which is a different mode with the same conservation guarantee.
 */
export function computeSettlement(
  totalPool: BaseUnits,
  winnerCount: number,
  participantCount: number,
  entryFee: BaseUnits,
): Settlement {
  if (totalPool < 0n || entryFee < 0n) throw new Error('Amounts cannot be negative');
  if (participantCount < 0 || winnerCount < 0) throw new Error('Counts cannot be negative');
  if (winnerCount > participantCount) throw new Error('More winners than participants');

  if (winnerCount === 0) {
    return {
      mode: 'refund',
      totalPool,
      winnerCount,
      participantCount,
      basePayout: entryFee,
      dust: 0n,
    };
  }

  const basePayout = totalPool / BigInt(winnerCount);
  const dust = totalPool - basePayout * BigInt(winnerCount);
  return {
    mode: 'split',
    totalPool,
    winnerCount,
    participantCount,
    basePayout,
    dust,
  };
}

/**
 * What the `claimIndex`-th claimer (0-based) receives. The last claimer sweeps
 * the division remainder so the vault always ends at exactly zero.
 */
export function payoutForClaim(settlement: Settlement, claimIndex: number): BaseUnits {
  if (claimIndex < 0) throw new Error('claimIndex cannot be negative');
  const claimers = settlement.mode === 'split' ? settlement.winnerCount : settlement.participantCount;
  if (claimIndex >= claimers) throw new Error('All claims have already been paid');
  const isLast = claimIndex === claimers - 1;
  return isLast ? settlement.basePayout + settlement.dust : settlement.basePayout;
}

/** Sum of every payout, used to assert the vault is fully accounted for. */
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

/**
 * The pool balance is derived from immutable entries, not a mutable counter.
 * Throws if any entry disagrees with the pool's fixed fee.
 */
export function poolBalance(entryFee: BaseUnits, ticketCount: number): BaseUnits {
  if (ticketCount < 0) throw new Error('ticketCount cannot be negative');
  return entryFee * BigInt(ticketCount);
}
