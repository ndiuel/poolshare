export type MarketCategory =
  | 'Crypto'
  | 'Macro'
  | 'Sports'
  | 'Tech'
  | 'Politics'
  | 'Science'
  | 'Culture';

/** A market as the rest of the app sees it, whatever venue it came from. */
export interface MarketSummary {
  /** Venue-native id (PREDICT market id as a decimal string in live mode). */
  id: string;
  /** On-chain account address. */
  address: string;
  question: string;
  category: MarketCategory;
  /** Unix seconds when trading stops. */
  endTs: number;
  /** Key allowed to resolve it at the venue. */
  authority: string;
  /** Implied YES probability in basis points (0..10000). Informational only. */
  probabilityBps: number;
  resolved: boolean;
  /** 0 unresolved, 1 YES, 2 NO. */
  winningSide: 0 | 1 | 2;
  group: string | null;
}

export interface MarketVenue {
  kind: 'demo' | 'predict';
  label: string;
  supportsLiquidity: boolean;
  supportsTrading: boolean;
}

export const CATEGORY_TONE: Record<MarketCategory, string> = {
  Crypto: '#59d2ff',
  Macro: '#ffb443',
  Sports: '#c9f95a',
  Tech: '#6b8fff',
  Politics: '#ff6b57',
  Science: '#7fe0c3',
  Culture: '#ff9ac1',
};

const BASE58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

/** Deterministic, realistic-looking base58 address for fixtures. */
export function fixtureAddress(label: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < label.length; index += 1) {
    hash ^= label.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  let out = '';
  for (let index = 0; index < 44; index += 1) {
    hash ^= (index + 1) * 0x9e3779b1;
    hash = Math.imul(hash, 0x01000193) >>> 0;
    out += BASE58[hash % BASE58.length];
  }
  return out;
}
