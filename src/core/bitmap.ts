import type { Side } from './types';

/**
 * Picks are stored on-chain as a bitmap (bit i = leg i, 1 = YES) so a ticket's
 * entire prediction set is a single immutable u32 instead of a vector.
 */
export function picksToBitmap(picks: readonly Side[]): number {
  if (picks.length > 32) throw new Error('A pool can have at most 32 legs');
  let bitmap = 0;
  picks.forEach((pick, index) => {
    if (pick === 'YES') bitmap |= 1 << index;
  });
  return bitmap >>> 0;
}

export function bitmapToPicks(bitmap: number, legCount: number): Side[] {
  if (legCount > 32) throw new Error('A pool can have at most 32 legs');
  const picks: Side[] = [];
  for (let index = 0; index < legCount; index += 1) {
    picks.push(((bitmap >>> index) & 1) === 1 ? 'YES' : 'NO');
  }
  return picks;
}

/** Bit index of the first leg the ticket got wrong, or -1 when perfect. */
export function firstWrongLeg(picks: readonly Side[], outcomes: readonly Side[]): number {
  if (picks.length !== outcomes.length) {
    throw new Error('Ticket and outcome lengths differ');
  }
  return picks.findIndex((pick, index) => pick !== outcomes[index]);
}
