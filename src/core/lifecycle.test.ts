import { describe, expect, it } from 'vitest';
import { assertTransition, canTransition, derivePoolStatus, isClaimable } from './lifecycle';

const base = {
  now: 1_000,
  entryDeadline: 2_000,
  maxParticipants: 10,
  ticketCount: 3,
  legEndTimestamps: [5_000, 6_000],
  resolvedLegCount: 0,
  cancelled: false,
};

describe('derived status', () => {
  it('is OPEN while entries are accepted', () => {
    expect(derivePoolStatus(base)).toBe('OPEN');
  });

  it('locks at the deadline without waiting for resolution', () => {
    expect(derivePoolStatus({ ...base, now: 2_000 })).toBe('LOCKED');
  });

  it('locks early when the participant cap is filled', () => {
    expect(derivePoolStatus({ ...base, ticketCount: 10 })).toBe('LOCKED');
  });

  it('enters RESOLVING once the first market ends', () => {
    expect(derivePoolStatus({ ...base, now: 5_000 })).toBe('RESOLVING');
  });

  it('enters RESOLVING as soon as one leg resolves, even before time', () => {
    expect(derivePoolStatus({ ...base, resolvedLegCount: 1 })).toBe('RESOLVING');
  });

  it('settles only when every leg has a final outcome', () => {
    expect(derivePoolStatus({ ...base, resolvedLegCount: 1 })).toBe('RESOLVING');
    expect(derivePoolStatus({ ...base, resolvedLegCount: 2 })).toBe('SETTLED');
  });

  it('cancellation wins over every other signal', () => {
    expect(derivePoolStatus({ ...base, cancelled: true, resolvedLegCount: 2 })).toBe('CANCELLED');
  });

  it('never reopens a terminal pool', () => {
    expect(derivePoolStatus({ ...base, resolvedLegCount: 2, now: 0 })).toBe('SETTLED');
  });
});

describe('transition guard', () => {
  it('allows the documented path only', () => {
    expect(canTransition('OPEN', 'LOCKED')).toBe(true);
    expect(canTransition('LOCKED', 'RESOLVING')).toBe(true);
    expect(canTransition('RESOLVING', 'SETTLED')).toBe(true);
    expect(canTransition('OPEN', 'SETTLED')).toBe(false);
    expect(canTransition('SETTLED', 'OPEN')).toBe(false);
    expect(canTransition('CANCELLED', 'RESOLVING')).toBe(false);
    expect(() => assertTransition('SETTLED', 'OPEN')).toThrow(/Illegal/);
  });

  it('exposes claimability only for settled or cancelled pools', () => {
    expect(isClaimable('SETTLED')).toBe(true);
    expect(isClaimable('CANCELLED')).toBe(true);
    expect(isClaimable('RESOLVING')).toBe(false);
    expect(isClaimable('OPEN')).toBe(false);
  });
});
