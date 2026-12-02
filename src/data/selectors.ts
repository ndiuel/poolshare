import { computeSettlement, countPerfectTickets, derivePoolStatus, payoutForClaim, poolBalance, type Pool, type PoolStatus, type Settlement, type Side, type Ticket } from '@/core';
import type { MarketSummary } from '@/protocol/types';
import type { DemoState } from './demoState';
import { DEMO_CONFIG } from './protocol';

export interface PoolView {
  pool: Pool;
  tickets: Ticket[];
  outcomes: (Side | null)[];
  status: PoolStatus;
  balance: bigint;
  winnerCount: number;
  settlement: Settlement | null;
  resolvedLegCount: number;
  filled: number;
  myTicket: Ticket | null;
  /** Claimable right now for the active wallet, if any. */
  myPayout: bigint | null;
  claimedCount: number;
  eligibleCount: number;
  /** Live venue state for each leg, when the pool is on-chain. */
  marketStates?: { resolved: boolean; winningSide: 0 | 1 | 2 }[];
  finalizedTickets?: number;
}

function outcomesFor(state: DemoState, pool: Pool): (Side | null)[] {
  return pool.legs.map((_, index) => state.outcomes[pool.id]?.[String(index)] ?? null);
}

function statusFor(state: DemoState, pool: Pool, tickets: Ticket[], now: number): PoolStatus {
  return derivePoolStatus({
    now,
    entryDeadline: pool.entryDeadline,
    maxParticipants: pool.maxParticipants,
    ticketCount: tickets.length,
    legEndTimestamps: pool.legs.map((leg) => leg.endTs),
    resolvedLegCount: outcomesFor(state, pool).filter(Boolean).length,
    cancelled: pool.cancelled,
  });
}

function settlementFor(
  pool: Pool,
  tickets: Ticket[],
  outcomes: (Side | null)[],
  status: PoolStatus,
): { settlement: Settlement | null; winnerCount: number } {
  if (status !== 'SETTLED' && status !== 'CANCELLED') {
    return { settlement: null, winnerCount: 0 };
  }
  const balance = poolBalance(pool.entryFee, tickets.length);
  const winnerCount = status === 'CANCELLED' ? 0 : countPerfectTickets(tickets, outcomes);
  const successFeeBps = pool.successFeeBps ?? DEMO_CONFIG.successFeeBps;
  const creatorShareBps = pool.creatorShareBps ?? DEMO_CONFIG.creatorShareBps;
  return {
    settlement: computeSettlement(
      balance,
      winnerCount,
      tickets.length,
      pool.entryFee,
      status === 'CANCELLED' ? 0 : successFeeBps,
      creatorShareBps,
    ),
    winnerCount,
  };
}

export function viewPool(
  state: DemoState,
  pool: Pool,
  wallet: string | null,
  now: number,
): PoolView {
  const tickets = state.tickets
    .filter((ticket) => ticket.poolId === pool.id)
    .sort((a, b) => a.createdAt - b.createdAt);
  const outcomes = outcomesFor(state, pool);
  const status = statusFor(state, pool, tickets, now);
  const { settlement, winnerCount } = settlementFor(pool, tickets, outcomes, status);

  const eligible =
    settlement === null
      ? []
      : settlement.mode === 'split'
        ? tickets.filter((ticket) => ticket.picks.every((pick, index) => pick === outcomes[index]))
        : tickets;

  const myTicket = wallet ? (tickets.find((ticket) => ticket.wallet === wallet) ?? null) : null;

  let myPayout: bigint | null = null;
  if (settlement && myTicket && !myTicket.claimed) {
    const unclaimed = eligible.filter((ticket) => !ticket.claimed);
    const claimIndex = unclaimed.findIndex((ticket) => ticket.id === myTicket.id);
    if (claimIndex >= 0) myPayout = payoutForClaim(settlement, claimIndex);
  }

  return {
    pool,
    tickets,
    outcomes,
    status,
    balance: poolBalance(pool.entryFee, tickets.length),
    winnerCount,
    settlement,
    resolvedLegCount: outcomes.filter(Boolean).length,
    filled: tickets.length,
    myTicket,
    myPayout,
    claimedCount: tickets.filter((ticket) => ticket.claimed).length,
    eligibleCount: eligible.length,
  };
}

export function allPoolViews(state: DemoState, wallet: string | null, now: number): PoolView[] {
  const views = state.pools.map((pool) => viewPool(state, pool, wallet, now));
  const rank: Record<PoolStatus, number> = {
    OPEN: 0,
    LOCKED: 1,
    RESOLVING: 2,
    SETTLED: 3,
    CANCELLED: 4,
  };
  return views.sort((a, b) => {
    if (a.pool.featured !== b.pool.featured) return a.pool.featured ? -1 : 1;
    if (rank[a.status] !== rank[b.status]) return rank[a.status] - rank[b.status];
    if (a.status === 'OPEN') return a.pool.entryDeadline - b.pool.entryDeadline;
    return b.pool.createdAt - a.pool.createdAt;
  });
}

export function findPoolView(
  state: DemoState,
  poolId: string,
  wallet: string | null,
  now: number,
): PoolView | null {
  const pool = state.pools.find((candidate) => candidate.id === poolId);
  return pool ? viewPool(state, pool, wallet, now) : null;
}

export function selectableMarkets(
  state: DemoState,
  creator: string | null,
  now: number,
): MarketSummary[] {
  return state.markets
    .filter((market) => !market.resolved && market.endTs > now + 300)
    .filter((market) => !creator || market.authority !== creator)
    .sort((a, b) => a.endTs - b.endTs);
}

export interface MyPools {
  created: PoolView[];
  joined: PoolView[];
  won: PoolView[];
  awaiting: PoolView[];
  claimable: PoolView[];
}

export function myPools(views: PoolView[], wallet: string | null): MyPools {
  if (!wallet) {
    return { created: [], joined: [], won: [], awaiting: [], claimable: [] };
  }
  return {
    created: views.filter((view) => view.pool.creator === wallet),
    joined: views.filter((view) => view.myTicket !== null),
    won: views.filter(
      (view) =>
        view.status === 'SETTLED' &&
        view.settlement?.mode === 'split' &&
        view.myTicket !== null &&
        view.myTicket.picks.every((pick, index) => pick === view.outcomes[index]),
    ),
    awaiting: views.filter(
      (view) =>
        view.myTicket !== null && (view.status === 'LOCKED' || view.status === 'RESOLVING'),
    ),
    claimable: views.filter((view) => (view.myPayout ?? 0n) > 0n),
  };
}

export function shortLegLabel(question: string, max = 46): string {
  return question.length > max ? `${question.slice(0, max - 1)}…` : question;
}
