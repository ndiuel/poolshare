import { describe, expect, it } from 'vitest';
import {
  computeSettlement,
  countPerfectTickets,
  isTicketPerfect,
  netAfterFee,
  payoutForClaim,
  poolBalance,
  totalPayouts,
} from './settlement';
import type { Side } from './types';

const outcomes: Side[] = ['YES', 'NO', 'YES', 'NO'];

describe('ticket evaluation', () => {
  it('requires every leg to match', () => {
    expect(isTicketPerfect(['YES', 'NO', 'YES', 'NO'], outcomes)).toBe(true);
    expect(isTicketPerfect(['YES', 'NO', 'YES', 'YES'], outcomes)).toBe(false);
    expect(isTicketPerfect(['NO', 'NO', 'YES', 'NO'], outcomes)).toBe(false);
  });

  it('treats an unresolved leg as not perfect', () => {
    expect(isTicketPerfect(['YES', 'NO', 'YES', 'NO'], ['YES', 'NO', null, 'NO'])).toBe(false);
  });

  it('counts only fully correct tickets', () => {
    const tickets = [
      { picks: ['YES', 'NO', 'YES', 'NO'] },
      { picks: ['YES', 'NO', 'YES', 'YES'] },
      { picks: ['YES', 'NO', 'YES', 'NO'] },
    ] as const;
    expect(countPerfectTickets(tickets, outcomes)).toBe(2);
  });
});

describe('equal split', () => {
  it('splits a five-hundred dollar pool between five perfect tickets', () => {
    const settlement = computeSettlement(500_000_000n, 5, 100, 5_000_000n);
    expect(settlement.mode).toBe('split');
    expect(settlement.basePayout).toBe(100_000_000n);
    expect(settlement.dust).toBe(0n);
    expect(totalPayouts(settlement)).toBe(500_000_000n);
  });

  it('never lets division dust strand funds', () => {
    const total = 100_000_000n;
    const settlement = computeSettlement(total, 3, 20, 5_000_000n);
    const payouts = [0, 1, 2].map((index) => payoutForClaim(settlement, index));
    expect(payouts[0]).toBe(33_333_333n);
    expect(payouts[1]).toBe(33_333_333n);
    expect(payouts[2]).toBe(33_333_334n);
    expect(payouts.reduce((a, b) => a + b, 0n)).toBe(total);
    expect(settlement.dust).toBe(1n);
  });

  it('conserves value across many totals and winner counts', () => {
    for (let total = 1; total <= 50; total += 1) {
      for (let winners = 1; winners <= 7; winners += 1) {
        const settlement = computeSettlement(BigInt(total), winners, 10, 1n);
        const payouts = Array.from({ length: winners }, (_, index) =>
          payoutForClaim(settlement, index),
        );
        expect(payouts.reduce((a, b) => a + b, 0n)).toBe(BigInt(total));
        expect(totalPayouts(settlement)).toBe(BigInt(total));
      }
    }
  });

  it('refuses to pay more claims than there are winners', () => {
    const settlement = computeSettlement(300n, 2, 5, 60n);
    expect(() => payoutForClaim(settlement, 2)).toThrow(/already been paid/);
  });
});

describe('no-winner refunds', () => {
  it('refunds every ticket when nobody is perfect', () => {
    const settlement = computeSettlement(500_000_000n, 0, 100, 5_000_000n);
    expect(settlement.mode).toBe('refund');
    expect(settlement.basePayout).toBe(5_000_000n);
    expect(settlement.dust).toBe(0n);
    expect(totalPayouts(settlement)).toBe(500_000_000n);

    const refunds = Array.from({ length: 100 }, (_, index) =>
      payoutForClaim(settlement, index),
    );
    expect(refunds.reduce((a, b) => a + b, 0n)).toBe(500_000_000n);
  });

  it('rejects impossible counts', () => {
    expect(() => computeSettlement(100n, 3, 2, 50n)).toThrow(/More winners/);
    expect(() => computeSettlement(-1n, 1, 2, 50n)).toThrow(/negative/);
  });
});

describe('success fee', () => {
  it('charges 5% only when winners exist and splits it', () => {
    const settlement = computeSettlement(500_000_000n, 5, 100, 5_000_000n, 500, 5_000);
    expect(settlement.fee).toBe(25_000_000n);
    expect(settlement.netPool).toBe(475_000_000n);
    expect(settlement.basePayout).toBe(95_000_000n);
    expect(settlement.creatorFee).toBe(12_500_000n);
    expect(settlement.platformFee).toBe(12_500_000n);
    expect(settlement.creatorFee + settlement.platformFee).toBe(settlement.fee);
    expect(totalPayouts(settlement)).toBe(settlement.netPool);
  });

  it('takes no fee when nobody is perfect', () => {
    const settlement = computeSettlement(500_000_000n, 0, 100, 5_000_000n, 500, 5_000);
    expect(settlement.mode).toBe('refund');
    expect(settlement.fee).toBe(0n);
    expect(settlement.creatorFee).toBe(0n);
    expect(settlement.platformFee).toBe(0n);
    expect(totalPayouts(settlement)).toBe(500_000_000n);
  });

  it('applies the fee to a real split without losing dust', () => {
    const settlement = computeSettlement(400_000_000n, 3, 40, 10_000_000n, 500, 5_000);
    expect(settlement.fee).toBe(20_000_000n);
    expect(settlement.netPool).toBe(380_000_000n);
    expect(settlement.basePayout).toBe(126_666_666n);
    expect(settlement.dust).toBe(2n);
    const payouts = [0, 1, 2].map((index) => payoutForClaim(settlement, index));
    expect(payouts.reduce((a, b) => a + b, 0n)).toBe(380_000_000n);
  });

  it('rejects a fee outside the on-chain bound', () => {
    expect(() => computeSettlement(100n, 1, 2, 50n, 1_001)).toThrow(/1000 bps/);
    expect(() => computeSettlement(100n, 1, 2, 50n, 500, 10_001)).toThrow(/10000 bps/);
  });

  it('nets an estimate for the UI', () => {
    expect(netAfterFee(100_000_000n, 500)).toBe(95_000_000n);
    expect(netAfterFee(100_000_000n, 0)).toBe(100_000_000n);
  });
});

describe('pool balance', () => {
  it('derives the balance from entries, never a mutable counter', () => {
    expect(poolBalance(5_000_000n, 37)).toBe(185_000_000n);
    expect(poolBalance(5_000_000n, 0)).toBe(0n);
  });
});
