import { describe, expect, it } from 'vitest';
import { formatBps, formatUnits, formatUsdc, formatUsdcCompact, parseUnits, mulBps } from './money';

describe('parseUnits', () => {
  it('parses whole and fractional amounts exactly', () => {
    expect(parseUnits('5')).toBe(5_000_000n);
    expect(parseUnits('0.1')).toBe(100_000n);
    expect(parseUnits('0.000001')).toBe(1n);
    expect(parseUnits('.5')).toBe(500_000n);
    expect(parseUnits('1.')).toBe(1_000_000n);
    expect(parseUnits('1234.567890')).toBe(1_234_567_890n);
  });

  it('rejects excess precision instead of rounding', () => {
    expect(() => parseUnits('1.0000001')).toThrow(/decimal places/);
  });

  it('rejects malformed input', () => {
    for (const bad of ['', '.', 'abc', '-1', '1,000', '1.2.3', ' 1 2 ']) {
      expect(() => parseUnits(bad)).toThrow();
    }
  });

  it('never loses a base unit through float arithmetic', () => {
    // 0.1 + 0.2 in floats is famously not 0.3; bigint sums are exact.
    const sum = parseUnits('0.1') + parseUnits('0.2');
    expect(sum).toBe(parseUnits('0.3'));
    expect(sum).toBe(300_000n);
  });
});

describe('formatUnits', () => {
  it('truncates rather than rounding up', () => {
    expect(formatUnits(1_239_999n, 6, { maxFractionDigits: 2 })).toBe('1.23');
    expect(formatUnits(1_999_999n, 6, { maxFractionDigits: 2 })).toBe('1.99');
  });

  it('trims trailing zeros down to the minimum', () => {
    expect(formatUnits(5_000_000n, 6, { minFractionDigits: 2 })).toBe('5.00');
    expect(formatUnits(1_250_000n, 6, { minFractionDigits: 2 })).toBe('1.25');
  });

  it('groups thousands', () => {
    expect(formatUnits(1_234_567_000_000n, 6, { maxFractionDigits: 0 })).toBe('1,234,567');
  });

  it('handles negative display values', () => {
    expect(formatUnits(-2_500_000n, 6, { maxFractionDigits: 2 })).toBe('-2.5');
  });
});

describe('formatUsdc', () => {
  it('uses cents for normal amounts', () => {
    expect(formatUsdc(5_000_000n)).toBe('$5.00');
    expect(formatUsdc(1_250_000n)).toBe('$1.25');
    expect(formatUsdc(500_000_000n)).toBe('$500.00');
  });

  it('keeps precision for sub-cent amounts instead of showing $0.00', () => {
    expect(formatUsdc(1n)).toBe('$0.000001');
    expect(formatUsdc(9_999n)).toBe('$0.009999');
  });

  it('compacts headline numbers', () => {
    expect(formatUsdcCompact(12_500_000_000n)).toBe('$12.5K');
    expect(formatUsdcCompact(2_000_000_000_000n)).toBe('$2.00M');
    expect(formatUsdcCompact(5_000_000n)).toBe('$5.00');
  });
});

describe('display helpers', () => {
  it('formats basis points as a percentage', () => {
    expect(formatBps(6240)).toBe('62.4%');
    expect(formatBps(5000)).toBe('50%');
    expect(formatBps(1)).toBe('0%');
    expect(formatBps(10_000)).toBe('100%');
  });

  it('floors bps multiplication', () => {
    expect(mulBps(1_000_000n, 5000)).toBe(500_000n);
    expect(mulBps(1n, 5000)).toBe(0n);
  });
});
