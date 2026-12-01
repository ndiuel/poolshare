import type { MarketSummary } from '@/protocol/types';
import { fixtureAddress } from '@/protocol/types';

interface FixtureRow {
  id: string;
  question: string;
  category: MarketSummary['category'];
  hours: number;
  probabilityBps: number;
}

const ROWS: FixtureRow[] = [
  {
    id: 'm-btc-100k',
    question: 'Will BTC close above $100,000 on Dec 31?',
    category: 'Crypto',
    hours: 9 * 24,
    probabilityBps: 5800,
  },
  {
    id: 'm-sol-200',
    question: 'Will SOL close above $200 this week?',
    category: 'Crypto',
    hours: 5 * 24,
    probabilityBps: 4300,
  },
  {
    id: 'm-eth-btc',
    question: 'Will ETH outperform BTC in December?',
    category: 'Crypto',
    hours: 12 * 24,
    probabilityBps: 4700,
  },
  {
    id: 'm-fed-cut',
    question: 'Will the Fed cut rates at the December meeting?',
    category: 'Macro',
    hours: 8 * 24,
    probabilityBps: 6200,
  },
  {
    id: 'm-cpi-3',
    question: 'Will US CPI come in below 3.0%?',
    category: 'Macro',
    hours: 6 * 24,
    probabilityBps: 5500,
  },
  {
    id: 'm-spx-dec',
    question: 'Will the S&P 500 finish December positive?',
    category: 'Macro',
    hours: 15 * 24,
    probabilityBps: 6000,
  },
  {
    id: 'm-lakers',
    question: 'Will the Lakers beat the Celtics on Friday?',
    category: 'Sports',
    hours: 4 * 24,
    probabilityBps: 5100,
  },
  {
    id: 'm-argentina',
    question: 'Will Argentina win the Copa final?',
    category: 'Sports',
    hours: 10 * 24,
    probabilityBps: 6900,
  },
  {
    id: 'm-openai',
    question: 'Will OpenAI ship a new flagship model before 2027?',
    category: 'Tech',
    hours: 20 * 24,
    probabilityBps: 7300,
  },
  {
    id: 'm-eth-upgrade',
    question: "Will Ethereum's next upgrade ship in Q1?",
    category: 'Tech',
    hours: 25 * 24,
    probabilityBps: 6400,
  },
  {
    id: 'm-shutdown',
    question: 'Will there be a US government shutdown in December?',
    category: 'Politics',
    hours: 7 * 24,
    probabilityBps: 2400,
  },
  {
    id: 'm-starship',
    question: 'Will SpaceX launch Starship again this month?',
    category: 'Science',
    hours: 11 * 24,
    probabilityBps: 7600,
  },
];

export function buildFixtureMarkets(now: number): MarketSummary[] {
  return ROWS.map((row, index) => ({
    id: row.id,
    address: fixtureAddress(`market-${row.id}`),
    question: row.question,
    category: row.category,
    endTs: now + row.hours * 3_600,
    authority: fixtureAddress(`authority-${index}-${row.id}`),
    probabilityBps: row.probabilityBps,
    resolved: false,
    winningSide: 0 as const,
    group: null,
  }));
}

export const FIXTURE_MARKET_COUNT = ROWS.length;

interface HistoricRow {
  id: string;
  question: string;
  category: MarketSummary['category'];
  daysAgo: number;
  winningSide: 1 | 2;
}

const HISTORIC: HistoricRow[] = [
  {
    id: 'h-btc-90k',
    question: 'Did BTC close above $90,000 last week?',
    category: 'Crypto',
    daysAgo: 2,
    winningSide: 1,
  },
  {
    id: 'h-sol-180',
    question: 'Did SOL close above $180 last month?',
    category: 'Crypto',
    daysAgo: 3,
    winningSide: 2,
  },
  {
    id: 'h-fed-hold',
    question: 'Did the Fed hold rates in November?',
    category: 'Macro',
    daysAgo: 5,
    winningSide: 1,
  },
  {
    id: 'h-cpi-32',
    question: 'Did November CPI come in below 3.2%?',
    category: 'Macro',
    daysAgo: 4,
    winningSide: 2,
  },
  {
    id: 'h-lakers',
    question: 'Did the Lakers beat the Celtics last week?',
    category: 'Sports',
    daysAgo: 6,
    winningSide: 1,
  },
  {
    id: 'h-eth-btc',
    question: 'Did ETH outperform BTC last month?',
    category: 'Tech',
    daysAgo: 7,
    winningSide: 2,
  },
];

/** Already-resolved fixtures, used by the settled and resolving demo scenarios. */
export function buildHistoricMarkets(now: number): MarketSummary[] {
  return HISTORIC.map((row) => ({
    id: row.id,
    address: fixtureAddress(`market-${row.id}`),
    question: row.question,
    category: row.category,
    endTs: now - row.daysAgo * 86_400,
    authority: fixtureAddress(`authority-${row.id}`),
    probabilityBps: row.winningSide === 1 ? 10_000 : 0,
    resolved: true,
    winningSide: row.winningSide,
    group: null,
  }));
}
