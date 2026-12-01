import type { PoolStatus } from './types';

const LEGAL_TRANSITIONS: Record<PoolStatus, readonly PoolStatus[]> = {
  OPEN: ['LOCKED', 'CANCELLED'],
  LOCKED: ['RESOLVING', 'CANCELLED'],
  RESOLVING: ['SETTLED', 'CANCELLED'],
  SETTLED: [],
  CANCELLED: [],
};

export const TERMINAL_STATUSES: readonly PoolStatus[] = ['SETTLED', 'CANCELLED'];

export function canTransition(from: PoolStatus, to: PoolStatus): boolean {
  return LEGAL_TRANSITIONS[from].includes(to);
}

/** Throws rather than silently accepting an illegal lifecycle move. */
export function assertTransition(from: PoolStatus, to: PoolStatus): void {
  if (!canTransition(from, to)) {
    throw new Error(`Illegal pool transition ${from} -> ${to}`);
  }
}

export interface LifecycleInput {
  now: number;
  entryDeadline: number;
  maxParticipants: number;
  ticketCount: number;
  legEndTimestamps: readonly number[];
  /** Legs with a final outcome already recorded. */
  resolvedLegCount: number;
  cancelled: boolean;
}

/**
 * The status is derived, never trusted from storage. This makes a stuck or
 * manipulated status field impossible: the same inputs always produce the same
 * state, and terminal states cannot reopen.
 */
export function derivePoolStatus(input: LifecycleInput): PoolStatus {
  const {
    now,
    entryDeadline,
    maxParticipants,
    ticketCount,
    legEndTimestamps,
    resolvedLegCount,
    cancelled,
  } = input;

  if (cancelled) return 'CANCELLED';
  if (legEndTimestamps.length === 0) return 'OPEN';

  const allResolved = resolvedLegCount >= legEndTimestamps.length;
  if (allResolved) return 'SETTLED';

  const full = ticketCount >= maxParticipants;
  const entryClosed = now >= entryDeadline;
  const earliestEnd = Math.min(...legEndTimestamps);
  const resolutionStarted = resolvedLegCount > 0 || now >= earliestEnd;

  if (!entryClosed && !full && !resolutionStarted) return 'OPEN';

  return resolutionStarted ? 'RESOLVING' : 'LOCKED';
}

/** Whether a participant may still join or edit a ticket. */
export function acceptsEntries(status: PoolStatus): boolean {
  return status === 'OPEN';
}

/** Whether payouts or refunds can be claimed. */
export function isClaimable(status: PoolStatus): boolean {
  return status === 'SETTLED' || status === 'CANCELLED';
}
