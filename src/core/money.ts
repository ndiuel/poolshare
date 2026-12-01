/**
 * Money is always an integer count of token base units (bigint).
 * No floating point is ever used to hold or move value.
 */

export type BaseUnits = bigint;

export const USDC_DECIMALS = 6;
export const ONE_USDC: BaseUnits = 1_000_000n;

const DECIMAL_RE = /^\d*(?:\.\d*)?$/;

/**
 * Parse a human decimal string into base units, exactly.
 * Throws on malformed input, negatives, or excess precision instead of rounding.
 */
export function parseUnits(input: string, decimals = USDC_DECIMALS): BaseUnits {
  const raw = input.trim();
  if (raw === '' || raw === '.' || !DECIMAL_RE.test(raw)) {
    throw new Error('Enter a valid amount');
  }
  const [wholePart, fractionPart = ''] = raw.split('.');
  if (fractionPart.length > decimals) {
    throw new Error(`At most ${decimals} decimal places`);
  }
  const whole = wholePart === '' ? '0' : wholePart;
  const paddedFraction = fractionPart.padEnd(decimals, '0');
  return BigInt(`${whole}${paddedFraction}`);
}

export interface FormatOptions {
  /** Minimum fraction digits to show (default 2 for money). */
  minFractionDigits?: number;
  /** Maximum fraction digits to show (default 2 for money). */
  maxFractionDigits?: number;
  /** Insert thousands separators. */
  group?: boolean;
}

function groupThousands(value: string): string {
  return value.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** Format base units back into a human decimal string, truncating (never rounding up). */
export function formatUnits(
  value: BaseUnits,
  decimals = USDC_DECIMALS,
  options: FormatOptions = {},
): string {
  const { minFractionDigits = 0, maxFractionDigits = decimals, group = true } = options;
  if (maxFractionDigits < minFractionDigits) {
    throw new Error('maxFractionDigits cannot be below minFractionDigits');
  }

  const negative = value < 0n;
  const abs = negative ? -value : value;
  const divisor = 10n ** BigInt(decimals);
  const whole = abs / divisor;
  const fraction = abs % divisor;

  let fractionText = fraction.toString().padStart(decimals, '0').slice(0, maxFractionDigits);
  while (fractionText.length > minFractionDigits && fractionText.endsWith('0')) {
    fractionText = fractionText.slice(0, -1);
  }

  const wholeText = group ? groupThousands(whole.toString()) : whole.toString();
  const sign = negative ? '-' : '';
  return fractionText.length > 0 ? `${sign}${wholeText}.${fractionText}` : `${sign}${wholeText}`;
}

/** `$1,250.00` — the standard money display for pool balances and fees. */
export function formatUsdc(value: BaseUnits, options: FormatOptions = {}): string {
  const abs = value < 0n ? -value : value;
  // Sub-cent amounts keep six decimals rather than misleadingly showing $0.00.
  const maxFractionDigits = abs > 0n && abs < 10_000n ? USDC_DECIMALS : 2;
  return `$${formatUnits(value, USDC_DECIMALS, {
    minFractionDigits: 2,
    maxFractionDigits,
    ...options,
  })}`;
}

/** Compact display for large headline numbers: `$12.5K`, `$1.2M`. */
export function formatUsdcCompact(value: BaseUnits): string {
  const whole = Number(value / ONE_USDC);
  const abs = Math.abs(whole);
  if (abs >= 1_000_000) return `$${(whole / 1_000_000).toFixed(abs >= 10_000_000 ? 1 : 2)}M`;
  if (abs >= 10_000) return `$${(whole / 1_000).toFixed(1)}K`;
  return formatUsdc(value);
}

/** Multiply by basis points with floor division (display/estimates only). */
export function mulBps(value: BaseUnits, bps: number): BaseUnits {
  return (value * BigInt(bps)) / 10_000n;
}

/** Format an integer 0..10000 basis-point probability as `62.4%`. */
export function formatBps(bps: number): string {
  const whole = Math.trunc(bps / 100);
  const tenths = Math.trunc((bps % 100) / 10);
  return tenths === 0 ? `${whole}%` : `${whole}.${tenths}%`;
}
