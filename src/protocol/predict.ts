import { Connection, PublicKey } from '@solana/web3.js';
import { PmAmmClient, decodeName } from '@pm-amm/sdk';
import type { MarketCategory, MarketSummary } from './types';
import { predictMarketState } from './marketState';
import { DEVNET_USDC_MINT, PREDICT_PROGRAM_ID, RPC_URL } from '@/state/settings';

const PROGRAM = new PublicKey(PREDICT_PROGRAM_ID);
const COLLATERAL = new PublicKey(DEVNET_USDC_MINT);
const DEFAULT_GROUP = '11111111111111111111111111111111';

/**
 * Market discovery scans ~2k accounts. The OrbitFlare free plan aborts large
 * getProgramAccounts scans, so discovery uses a dedicated endpoint (public
 * devnet by default) while everything else — balances, account reads, sends —
 * goes through the configured RPC (OrbitFlare).
 */
const DISCOVERY_RPC_URL =
  (import.meta.env.VITE_DISCOVERY_RPC as string | undefined)?.trim() ||
  'https://api.devnet.solana.com';

let connection: Connection | null = null;
let client: PmAmmClient | null = null;
let discoveryConnection: Connection | null = null;
let discoveryClient: PmAmmClient | null = null;

function getClient(): PmAmmClient {
  if (!connection) connection = new Connection(RPC_URL, 'confirmed');
  if (!client) client = PmAmmClient.readOnly(connection, PROGRAM, COLLATERAL);
  return client;
}

function getDiscoveryClient(): PmAmmClient {
  if (!discoveryConnection) discoveryConnection = new Connection(DISCOVERY_RPC_URL, 'confirmed');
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
  const market = await getClient().fetchMarket(new PublicKey(address));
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
