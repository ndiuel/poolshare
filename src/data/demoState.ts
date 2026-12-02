import { create } from 'zustand';
import { derivePoolStatus } from '@/core/lifecycle';
import type { Pool, PoolLeg, Side, Ticket } from '@/core/types';
import { fixtureAddress, type MarketSummary } from '@/protocol/types';
import { buildFixtureMarkets, buildHistoricMarkets } from './markets';

export const DEMO_WALLET = '7Yq3mN3tKxP9sW2vC8bR4hL6jF1dA5uZ9eG2kM7nQ4pX';
const STORAGE_KEY = 'poolshare.demo.v7';
const STATE_VERSION = 7;

const usd = (value: number): bigint => BigInt(Math.round(value)) * 1_000_000n;

export interface DemoState {
  version: number;
  seededAt: number;
  markets: MarketSummary[];
  pools: Pool[];
  tickets: Ticket[];
  /** poolId -> leg index -> final side */
  outcomes: Record<string, Record<string, Side>>;
}

/* ---------------------------------------------------------------- seeding */

function mulberry32(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) >>> 0;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function seedFrom(text: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

interface TicketPlan {
  count: number;
  perfect?: number;
  demoAlive?: boolean;
  demoPerfect?: boolean;
  /** Set false to leave the demo identity out, so the join flow stays explorable. */
  demoTicket?: boolean;
  outcomes: (Side | null)[];
}

function makeTickets(pool: Pool, now: number, plan: TicketPlan): Ticket[] {
  const random = mulberry32(seedFrom(pool.id));
  const known = plan.outcomes.map((outcome) => outcome ?? 'YES');
  const tickets: Ticket[] = [];

  for (let index = 0; index < plan.count; index += 1) {
    let picks: Side[] = pool.legs.map(() => (random() < 0.5 ? 'YES' : 'NO'));

    if (plan.perfect !== undefined) {
      if (index < plan.perfect) {
        picks = [...known];
      } else if (picks.length > 0) {
        // Guarantee every other ticket is imperfect by disagreeing with the
        // resolved outcome, not merely flipping a random value.
        picks[0] = known[0] === 'YES' ? 'NO' : 'YES';
      }
    }

    const isDemoTicket = index === 0 && plan.demoTicket !== false;

    tickets.push({
      id: `${pool.id}-t${index}`,
      poolId: pool.id,
      wallet: isDemoTicket ? DEMO_WALLET : fixtureAddress(`ticket-${pool.id}-${index}`),
      entryAmount: pool.entryFee,
      picks,
      createdAt: now - (plan.count - index) * 640,
      claimed: false,
    });
  }

  const demo = plan.demoTicket === false ? undefined : tickets[0];
  if (demo && plan.demoPerfect) {
    demo.picks = [...known];
  } else if (demo && plan.demoAlive) {
    demo.picks = plan.outcomes.map((outcome, legIndex) =>
      outcome ?? (random() < 0.5 ? 'YES' : 'NO'),
    );
    const allKnown = plan.outcomes.every((outcome) => outcome !== null);
    if (allKnown && plan.perfect === 0) {
      const lastIndex = demo.picks.length - 1;
      if (lastIndex >= 0) demo.picks[lastIndex] = known[lastIndex] === 'YES' ? 'NO' : 'YES';
    }
  }

  return tickets;
}

interface Scenario {
  pool: Omit<Pool, 'legs' | 'escrow' | 'cancelled'> & { cancelled?: boolean };
  legIds: string[];
  plan: Omit<TicketPlan, 'outcomes'> & { outcomes?: Record<number, Side> };
}

function buildScenarios(now: number): { pools: Pool[]; tickets: Ticket[]; outcomes: DemoState['outcomes'] } {
  const markets = [...buildFixtureMarkets(now), ...buildHistoricMarkets(now)];
  const byId = new Map(markets.map((market) => [market.id, market]));

  const scenarios: Scenario[] = [
    {
      pool: {
        id: 'christmas-crash',
        creator: fixtureAddress('creator-christmas'),
        name: 'The Christmas Crash',
        description:
          'Four calls that decide whether December ends with a bang: crypto, rates, and one very expensive dinner bet.',
        entryFee: usd(10),
        maxParticipants: 50,
        entryDeadline: now + 5 * 3_600,
        createdAt: now - 26 * 3_600,
        featured: true,
      },
      legIds: ['m-btc-100k', 'm-sol-200', 'm-eth-btc', 'm-fed-cut'],
      plan: { count: 24, demoAlive: true, demoTicket: false },
    },
    {
      pool: {
        id: 'solana-speedrun',
        creator: DEMO_WALLET,
        name: 'Solana Speedrun',
        description:
          'Three Solana-native calls for people who read the changelog. Short deadline, no room for vibes.',
        entryFee: usd(5),
        maxParticipants: 20,
        entryDeadline: now + 28 * 3_600,
        createdAt: now - 52 * 3_600,
      },
      legIds: ['m-sol-200', 'm-eth-upgrade', 'm-btc-100k'],
      plan: { count: 12, demoAlive: true, demoTicket: false },
    },
    {
      pool: {
        id: 'macro-monday',
        creator: fixtureAddress('creator-macro'),
        name: 'Macro Monday',
        description:
          'Rates, inflation and the index. The three numbers that move everything else on the screen.',
        entryFee: usd(25),
        maxParticipants: 25,
        entryDeadline: now + 2 * 86_400,
        createdAt: now - 3 * 86_400,
      },
      legIds: ['m-fed-cut', 'm-cpi-3', 'm-spx-dec'],
      plan: { count: 18, demoAlive: true, demoTicket: false },
    },
    {
      pool: {
        id: 'full-house',
        creator: fixtureAddress('creator-full'),
        name: 'Full House',
        description:
          'Closed at the cap. Thirty tickets, one perfect one takes the lot, and the door is already shut.',
        entryFee: usd(10),
        maxParticipants: 30,
        entryDeadline: now + 86_400,
        createdAt: now - 2 * 86_400,
      },
      legIds: ['m-lakers', 'm-argentina', 'm-btc-100k', 'm-fed-cut'],
      plan: { count: 30, demoAlive: true },
    },
    {
      pool: {
        id: 'long-resolution',
        creator: fixtureAddress('creator-resolution'),
        name: 'The Long Resolution',
        description:
          'Entries closed and the first results are in. Two legs still breathing. Watch the ticket turn red in real time.',
        entryFee: usd(5),
        maxParticipants: 40,
        entryDeadline: now - 86_400,
        createdAt: now - 5 * 86_400,
      },
      legIds: ['h-btc-90k', 'h-cpi-32', 'h-eth-btc', 'h-lakers'],
      plan: { count: 40, demoAlive: true, outcomes: { 0: 'YES', 1: 'NO' } },
    },
    {
      pool: {
        id: 'perfect-split',
        creator: fixtureAddress('creator-split'),
        name: 'Perfect Split',
        description:
          'Three perfect tickets split the pot. No odds, no multipliers, just the arithmetic.',
        entryFee: usd(10),
        maxParticipants: 40,
        entryDeadline: now - 3 * 86_400,
        createdAt: now - 8 * 86_400,
      },
      legIds: ['h-btc-90k', 'h-cpi-32', 'h-fed-hold', 'h-lakers'],
      plan: {
        count: 40,
        perfect: 3,
        demoPerfect: true,
        outcomes: { 0: 'YES', 1: 'NO', 2: 'YES', 3: 'YES' },
      },
    },
    {
      pool: {
        id: 'nobodys-perfect',
        creator: fixtureAddress('creator-nobody'),
        name: "Nobody's Perfect",
        description:
          'Twenty tickets. Zero perfect. Every entry goes back where it came from, down to the last base unit.',
        entryFee: usd(5),
        maxParticipants: 20,
        entryDeadline: now - 2 * 86_400,
        createdAt: now - 6 * 86_400,
      },
      legIds: ['h-sol-180', 'h-fed-hold', 'h-eth-btc'],
      plan: { count: 20, perfect: 0, outcomes: { 0: 'NO', 1: 'YES', 2: 'NO' } },
    },
    {
      pool: {
        id: 'called-off',
        creator: fixtureAddress('creator-cancelled'),
        name: 'Called Off',
        description:
          'Cancelled before the deadline. Every entry is refundable and nobody keeps a cent. This is what a clean exit looks like.',
        entryFee: usd(5),
        maxParticipants: 12,
        entryDeadline: now + 2 * 86_400,
        createdAt: now - 30 * 3_600,
        cancelled: true,
      },
      legIds: ['h-lakers', 'h-sol-180', 'h-cpi-32'],
      plan: { count: 8, demoAlive: true },
    },
  ];

  const pools: Pool[] = [];
  const tickets: Ticket[] = [];
  const outcomes: DemoState['outcomes'] = {};

  for (const scenario of scenarios) {
    const legs: PoolLeg[] = scenario.legIds.map((marketId) => {
      const market = byId.get(marketId);
      if (!market) throw new Error(`Missing fixture market ${marketId}`);
      return {
        marketId: market.id,
        marketAddress: market.address,
        question: market.question,
        endTs: market.endTs,
        authority: market.authority,
      };
    });

    const pool: Pool = {
      ...scenario.pool,
      legs,
      escrow: 'demo',
      cancelled: scenario.pool.cancelled ?? false,
    };

    const legOutcomes = legs.map((_, index) => scenario.plan.outcomes?.[index] ?? null);
    pools.push(pool);
    tickets.push(
      ...makeTickets(pool, now, {
        count: scenario.plan.count,
        perfect: scenario.plan.perfect,
        demoAlive: scenario.plan.demoAlive,
        demoPerfect: scenario.plan.demoPerfect,
        demoTicket: scenario.plan.demoTicket,
        outcomes: legOutcomes,
      }),
    );

    if (scenario.plan.outcomes) {
      outcomes[pool.id] = Object.fromEntries(
        Object.entries(scenario.plan.outcomes).map(([index, side]) => [index, side]),
      );
    }
  }

  return { pools, tickets, outcomes };
}

export function buildInitialState(now = Math.floor(Date.now() / 1000)): DemoState {
  const { pools, tickets, outcomes } = buildScenarios(now);
  return {
    version: STATE_VERSION,
    seededAt: now,
    markets: [...buildFixtureMarkets(now), ...buildHistoricMarkets(now)],
    pools,
    tickets,
    outcomes,
  };
}

/* ---------------------------------------------------------------- persistence */

function encode(state: DemoState): string {
  return JSON.stringify(state, (_key, value) =>
    typeof value === 'bigint' ? { $bigint: value.toString() } : value,
  );
}

function decode(raw: string): DemoState | null {
  try {
    const parsed = JSON.parse(raw, (_key, value) => {
      if (value && typeof value === 'object' && '$bigint' in value) {
        return BigInt(value.$bigint as string);
      }
      return value;
    }) as DemoState;
    if (parsed.version !== STATE_VERSION) return null;
    return parsed;
  } catch {
    return null;
  }
}

function loadState(): DemoState {
  if (typeof window !== 'undefined') {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = decode(raw);
      if (parsed) return parsed;
    }
  }
  return buildInitialState();
}

function persist(state: DemoState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, encode(state));
  } catch {
    /* storage full or disabled */
  }
}

/* ---------------------------------------------------------------- store */

export interface CreatePoolInput {
  name: string;
  description: string;
  creator: string;
  entryFee: bigint;
  maxParticipants: number;
  entryDeadline: number;
  markets: MarketSummary[];
}

export type ActionResult = { ok: true } | { ok: false; error: string };

interface DemoStore {
  state: DemoState;
  join: (poolId: string, wallet: string, picks: Side[]) => ActionResult;
  create: (input: CreatePoolInput) => { ok: true; poolId: string } | { ok: false; error: string };
  resolveLeg: (poolId: string, legIndex: number, outcome: Side) => void;
  claim: (ticketId: string, amount: bigint) => ActionResult;
  cancel: (poolId: string) => void;
  reset: () => void;
}

function replaceState(state: DemoState): DemoState {
  persist(state);
  return state;
}

export const useDemoStore = create<DemoStore>((set, get) => ({
  state: loadState(),

  join: (poolId, wallet, picks) => {
    const { state } = get();
    const pool = state.pools.find((candidate) => candidate.id === poolId);
    if (!pool) return { ok: false, error: 'Pool not found' };
    if (wallet === pool.creator) {
      return { ok: false, error: 'Hosts cannot enter their own pool' };
    }

    const poolTickets = state.tickets.filter((ticket) => ticket.poolId === poolId);
    const outcomes = pool.legs.map(
      (_, index) => state.outcomes[poolId]?.[String(index)] ?? null,
    );
    const status = derivePoolStatus({
      now: Math.floor(Date.now() / 1000),
      entryDeadline: pool.entryDeadline,
      maxParticipants: pool.maxParticipants,
      ticketCount: poolTickets.length,
      legEndTimestamps: pool.legs.map((leg) => leg.endTs),
      resolvedLegCount: outcomes.filter(Boolean).length,
      cancelled: pool.cancelled,
    });

    if (status !== 'OPEN') return { ok: false, error: 'This pool is no longer accepting entries' };
    if (poolTickets.length >= pool.maxParticipants) {
      return { ok: false, error: 'This pool is full' };
    }
    if (poolTickets.some((ticket) => ticket.wallet === wallet)) {
      return { ok: false, error: 'You already have a ticket in this pool' };
    }
    if (picks.length !== pool.legs.length) {
      return { ok: false, error: 'Pick one side for every leg' };
    }

    const ticket: Ticket = {
      id: `${poolId}-t${poolTickets.length}`,
      poolId,
      wallet,
      entryAmount: pool.entryFee,
      picks: [...picks],
      createdAt: Math.floor(Date.now() / 1000),
      claimed: false,
    };

    set({
      state: replaceState({
        ...state,
        tickets: [...state.tickets, ticket],
      }),
    });
    return { ok: true };
  },

  create: (input) => {
    const { state } = get();
    const legs: PoolLeg[] = [];

    for (const market of input.markets) {
      legs.push({
        marketId: market.id,
        marketAddress: market.address,
        question: market.question,
        endTs: market.endTs,
        authority: market.authority,
      });
    }

    const known = new Set(state.markets.map((market) => market.id));
    const freshMarkets = input.markets.filter((market) => !known.has(market.id));

    const slug = input.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 32);
    const poolId = `${slug || 'pool'}-${Date.now().toString(36).slice(-5)}`;

    const pool: Pool = {
      id: poolId,
      creator: input.creator,
      name: input.name.trim(),
      description: input.description.trim(),
      entryFee: input.entryFee,
      maxParticipants: input.maxParticipants,
      entryDeadline: input.entryDeadline,
      createdAt: Math.floor(Date.now() / 1000),
      legs,
      escrow: 'demo',
      cancelled: false,
    };

    set({
      state: replaceState({
        ...state,
        markets: [...state.markets, ...freshMarkets],
        pools: [...state.pools, pool],
      }),
    });
    return { ok: true, poolId };
  },

  resolveLeg: (poolId, legIndex, outcome) => {
    const { state } = get();
    const pool = state.pools.find((candidate) => candidate.id === poolId);
    if (!pool) return;
    const poolOutcomes = { ...(state.outcomes[poolId] ?? {}), [String(legIndex)]: outcome };
    set({
      state: replaceState({
        ...state,
        outcomes: { ...state.outcomes, [poolId]: poolOutcomes },
      }),
    });
  },

  claim: (ticketId, amount) => {
    const { state } = get();
    const ticket = state.tickets.find((candidate) => candidate.id === ticketId);
    if (!ticket) return { ok: false, error: 'Ticket not found' };
    if (ticket.claimed) return { ok: false, error: 'Already claimed' };
    set({
      state: replaceState({
        ...state,
        tickets: state.tickets.map((candidate) =>
          candidate.id === ticketId ? { ...candidate, claimed: true, payout: amount } : candidate,
        ),
      }),
    });
    return { ok: true };
  },

  cancel: (poolId) => {
    const { state } = get();
    set({
      state: replaceState({
        ...state,
        pools: state.pools.map((pool) =>
          pool.id === poolId ? { ...pool, cancelled: true } : pool,
        ),
      }),
    });
  },

  reset: () => {
    set({ state: replaceState(buildInitialState()) });
  },
}));
