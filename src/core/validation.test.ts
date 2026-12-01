import { describe, expect, it } from 'vitest';
import type { PoolDraft } from './validation';
import { issuesByField, validatePoolDraft } from './validation';

const now = 1_800_000_000;
const creator = 'CreatorWa11et111111111111111111111111111111';

const draft: PoolDraft = {
  name: 'Weekend macro parlay',
  description: 'Four markets, one perfect ticket takes it.',
  creator,
  entryFee: 5_000_000n,
  maxParticipants: 50,
  entryDeadline: now + 3_600,
  legs: [
    { marketId: '1', marketAddress: 'A', question: 'BTC above 100k?', endTs: now + 86_400, authority: 'AuthA' },
    { marketId: '2', marketAddress: 'B', question: 'SOL above 200?', endTs: now + 90_000, authority: 'AuthB' },
  ],
};

describe('pool draft validation', () => {
  it('accepts a well-formed pool', () => {
    expect(validatePoolDraft(draft, now)).toEqual([]);
  });

  it('requires a name and a sane description', () => {
    const issues = validatePoolDraft({ ...draft, name: 'ab', description: 'x'.repeat(281) }, now);
    const fields = issuesByField(issues);
    expect(fields.name).toMatch(/3–64/);
    expect(fields.description).toMatch(/280/);
  });

  it('rejects duplicate markets in one pool', () => {
    const issues = validatePoolDraft(
      { ...draft, legs: [draft.legs[0]!, { ...draft.legs[1]!, marketId: '1' }] },
      now,
    );
    expect(issuesByField(issues).legs).toMatch(/cannot appear twice/);
  });

  it('rejects entry closing after the earliest market ends', () => {
    const issues = validatePoolDraft({ ...draft, entryDeadline: now + 100_000 }, now);
    expect(issuesByField(issues).entryDeadline).toMatch(/earliest market ends/);
  });

  it('rejects markets that end too soon to be useful', () => {
    const issues = validatePoolDraft(
      { ...draft, legs: [draft.legs[0]!, { ...draft.legs[1]!, endTs: now + 60 }] },
      now,
    );
    expect(issuesByField(issues).legs).toMatch(/ends too soon/);
  });

  it('blocks a creator from using a market they resolve', () => {
    const issues = validatePoolDraft(
      { ...draft, legs: [draft.legs[0]!, { ...draft.legs[1]!, authority: creator }] },
      now,
    );
    expect(issuesByField(issues).legs).toMatch(/control the resolution/);
  });

  it('bounds the parlay width and participant count', () => {
    expect(
      issuesByField(validatePoolDraft({ ...draft, legs: [draft.legs[0]!] }, now)).legs,
    ).toMatch(/between 2 and 8/);
    expect(
      issuesByField(validatePoolDraft({ ...draft, maxParticipants: 500 }, now)).maxParticipants,
    ).toMatch(/between 2 and 100/);
  });

  it('rejects a zero entry fee', () => {
    expect(issuesByField(validatePoolDraft({ ...draft, entryFee: 0n }, now)).entryFee).toMatch(
      /greater than zero/,
    );
  });
});
