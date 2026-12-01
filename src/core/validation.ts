import type { BaseUnits } from './money';
import type { PoolLeg } from './types';

export const MIN_LEGS = 2;
export const MAX_LEGS = 8;
export const MIN_ENTRY_DEADLINE_SECONDS = 60;
export const MIN_MARKET_LIFETIME_SECONDS = 300;

export interface PoolDraft {
  name: string;
  description: string;
  creator: string;
  entryFee: BaseUnits;
  maxParticipants: number;
  entryDeadline: number;
  legs: readonly PoolLeg[];
}

export interface ValidationIssue {
  field: string;
  message: string;
}

/**
 * Every rule here is also enforced by the on-chain program. The frontend check
 * exists so people get a clear message, not so the rules are optional.
 */
export function validatePoolDraft(draft: PoolDraft, now: number): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const name = draft.name.trim();
  const description = draft.description.trim();

  if (name.length < 3 || name.length > 64) {
    issues.push({ field: 'name', message: 'Name must be 3–64 characters' });
  }
  if (description.length > 280) {
    issues.push({ field: 'description', message: 'Description must be 280 characters or fewer' });
  }
  if (draft.entryFee <= 0n) {
    issues.push({ field: 'entryFee', message: 'Entry fee must be greater than zero' });
  }
  if (draft.maxParticipants < 2 || draft.maxParticipants > 100) {
    issues.push({ field: 'maxParticipants', message: 'Participants must be between 2 and 100' });
  }
  if (draft.legs.length < MIN_LEGS || draft.legs.length > MAX_LEGS) {
    issues.push({ field: 'legs', message: `Pick between ${MIN_LEGS} and ${MAX_LEGS} markets` });
  }

  const seen = new Set<string>();
  for (const leg of draft.legs) {
    if (seen.has(leg.marketId)) {
      issues.push({ field: 'legs', message: 'The same market cannot appear twice' });
    }
    seen.add(leg.marketId);

    if (leg.endTs <= now + MIN_MARKET_LIFETIME_SECONDS) {
      issues.push({ field: 'legs', message: `"${leg.question}" ends too soon to join` });
    }
    // A creator who controls a leg's resolution could rig their own pool.
    if (draft.creator && leg.authority === draft.creator) {
      issues.push({
        field: 'legs',
        message: `You control the resolution of "${leg.question}" — pick a market you do not resolve`,
      });
    }
  }

  if (draft.legs.length > 0) {
    const earliestEnd = Math.min(...draft.legs.map((leg) => leg.endTs));
    if (draft.entryDeadline <= now + MIN_ENTRY_DEADLINE_SECONDS) {
      issues.push({ field: 'entryDeadline', message: 'Entry must stay open for at least a minute' });
    }
    if (draft.entryDeadline > earliestEnd) {
      issues.push({
        field: 'entryDeadline',
        message: 'Entry must close before the earliest market ends',
      });
    }
  }

  return issues;
}

export function issuesByField(issues: readonly ValidationIssue[]): Record<string, string> {
  const map: Record<string, string> = {};
  for (const issue of issues) {
    if (!map[issue.field]) map[issue.field] = issue.message;
  }
  return map;
}
