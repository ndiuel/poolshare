import { Connection, PublicKey } from '@solana/web3.js';
import { PmAmmClient, decodeName } from '@pm-amm/sdk';
import type { MarketCategory, MarketSummary } from './types';
import { predictMarketState } from './marketState';
import { CLUSTER, DISCOVERY_RPC, PREDICT_PROGRAM_ID, USDC_MINT } from '@/state/settings';

const PROGRAM = new PublicKey(PREDICT_PROGRAM_ID);
const COLLATERAL = new PublicKey(USDC_MINT);
const DEFAULT_GROUP = '11111111111111111111111111111111';

/**
 * Market reads use the public discovery endpoint. The OrbitFlare free plan
 * rate-limits whole-account scans, so the escrow reads and market discovery
 * stay here while wallet balance and signed sends go through OrbitFlare.
 */
let discoveryConnection: Connection | null = null;
let discoveryClient: PmAmmClient | null = null;

function getDiscoveryClient(): PmAmmClient {
  if (!discoveryConnection) discoveryConnection = new Connection(DISCOVERY_RPC, 'confirmed');
  if (!discoveryClient) {
    discoveryClient = PmAmmClient.readOnly(discoveryConnection, PROGRAM, COLLATERAL);
  }
  return discoveryClient;
}

const CATEGORY_RULES: { category: MarketCategory; pattern: RegExp }[] = [
  { category: 'Sports', pattern: /\b(nba|nfl|mlb|nhl|ucl|fifa|copa|lakers|celtics|arsenal|real madrid|match|game \d|vs\.?)\b/i },
  { category: 'Crypto', pattern: /\b(btc|eth|sol|bitcoin|ethereum|solana|token|memecoin|crypto|onchain)\b/i },
  { category: 'Macro', pattern: /\b(fed|cpi|rate|inflation|gdp|s&p|nasdaq|treasury|recession|jobs|payroll)\b/i },
  { category: 'Politics', pattern: /\b(election|president|senate|congress|shutdown|trump|biden|vote|governor|parliament)\b/i },
  { category: 'Tech', pattern: /\b(openai|apple|google|meta|nvidia|model|iphone|software|release|ai)\b/i },
  { category: 'Science', pattern: /\b(spacex|nasa|starship|launch|climate|weather|hurricane|temperature|rain)\b/i },
];

function inferCategory(question: string): MarketCategory {
  for (const rule of CATEGORY_RULES) {
    if (rule.pattern.test(question)) return rule.category;
  }
  return 'Culture';
}

/**
 * Read every live binary market from the PREDICT devnet program in one call.
 * Returns only markets that can still be selected into a new pool.
 */
export async function fetchPredictMarkets(): Promise<MarketSummary[]> {
  let lastError: unknown = null;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const rows = await withTimeout(loadMarketRows(), 12_000);
      if (rows.length === 0) throw new Error('PREDICT returned no open markets');
      writeCachedMarkets(rows);
      return rows;
    } catch (error) {
      lastError = error;
      if (attempt < 1) {
        await new Promise((resolve) => setTimeout(resolve, 1_500));
      }
    }
  }

  const cached = readCachedMarkets();
  if (cached?.length) return cached;

  if (CLUSTER === 'devnet') {
    try {
      const rows = await loadSnapshotMarkets();
      if (rows.length) return rows.sort((a, b) => a.endTs - b.endTs);
    } catch {
      /* fall through to the real error */
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Could not load PREDICT markets');
}

const MARKET_CACHE_KEY = 'poolshare.predict-markets.v1';
const MARKET_CACHE_TTL_MS = 30 * 60_000;

function readCachedMarkets(): MarketSummary[] | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(MARKET_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { at: number; rows: MarketSummary[] };
    if (!Array.isArray(parsed.rows) || Date.now() - parsed.at > MARKET_CACHE_TTL_MS) {
      return null;
    }
    return parsed.rows;
  } catch {
    return null;
  }
}

function writeCachedMarkets(rows: MarketSummary[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      MARKET_CACHE_KEY,
      JSON.stringify({ at: Date.now(), rows }),
    );
  } catch {
    /* storage may be full or disabled */
  }
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error('PREDICT market discovery timed out')),
      timeoutMs,
    );
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

async function loadSnapshotMarkets(): Promise<MarketSummary[]> {
  const response = await fetch('/markets.json', { cache: 'no-store' });
  if (!response.ok) throw new Error(`Market snapshot ${response.status}`);
  const rows = (await response.json()) as MarketSummary[];
  return Array.isArray(rows) ? rows : [];
}

async function loadMarketRows(): Promise<MarketSummary[]> {
  const markets = await getDiscoveryClient().fetchAllMarkets(443);
  const now = Math.floor(Date.now() / 1000);
  const rows: MarketSummary[] = [];

  for (const { publicKey, account } of markets) {
    if (account.resolved) continue;
    const endTs = account.endTs.toNumber();
    if (endTs <= now + 300) continue;

    const question = decodeName(account.name).trim();
    if (!question) continue;

    let probabilityBps = 5000;
    try {
      probabilityBps = Math.round(predictMarketState(account, now).price * 10_000);
    } catch {
      /* keep 50/50 when the curve cannot be read */
    }

    rows.push({
      id: account.marketId.toString(),
      address: publicKey.toBase58(),
      question,
      category: inferCategory(question),
      endTs,
      authority: account.authority.toBase58(),
      probabilityBps: Math.max(0, Math.min(10_000, probabilityBps)),
      resolved: false,
      winningSide: 0,
      group: account.group.toBase58() === DEFAULT_GROUP ? null : account.group.toBase58(),
    });
  }

  return rows.sort((a, b) => a.endTs - b.endTs);
}

export async function fetchPredictMarket(address: string): Promise<MarketSummary | null> {
  const market = await getDiscoveryClient().fetchMarket(new PublicKey(address));
  if (!market) return null;
  const now = Math.floor(Date.now() / 1000);
  const question = decodeName(market.name).trim();
  return {
    id: market.marketId.toString(),
    address,
    question,
    category: inferCategory(question),
    endTs: market.endTs.toNumber(),
    authority: market.authority.toBase58(),
    probabilityBps: Math.round(predictMarketState(market, now).price * 10_000),
    resolved: market.resolved,
    winningSide: (market.winningSide as 0 | 1 | 2) ?? 0,
    group: market.group.toBase58() === DEFAULT_GROUP ? null : market.group.toBase58(),
  };
}
