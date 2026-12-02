import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  ListChecks,
  Search,
  ShieldCheck,
  Split,
  Target,
  Timer,
  Users,
} from 'lucide-react';
import { formatUsdc, formatUsdcCompact } from '@/core';
import type { PoolView } from '@/data/selectors';
import { usePoolViews, useLiveMarkets } from '@/data/hooks';
import { useSettings } from '@/state/settings';
import { CATEGORY_TONE, type MarketSummary } from '@/protocol/types';
import { formatCountdown, formatDateTime } from '@/lib/time';
import { cn } from '@/lib/cn';
import { Button, Chip, EmptyState, Eyebrow, Panel, ProbBar, SectionHeading, Select, Skeleton, StatusPill } from '@/components/ui';
import { PoolCard } from '@/components/PoolCard';

type Filter = 'all' | 'open' | 'locked' | 'resolving' | 'settled';
type Sort = 'closing' | 'pot' | 'newest';

function FeaturedSpotlight({ view, now }: { view: PoolView; now: number }) {
  const { pool } = view;
  return (
    <Panel className="relative overflow-hidden">
      <div className="absolute -right-16 -top-20 size-56 rounded-full bg-[var(--color-lime)] opacity-[0.07] blur-3xl" />
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[var(--color-lime)] to-transparent opacity-60" />

      <div className="relative p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="ps-chip ps-chip-strong">Featured pool</span>
            <StatusPill status={view.status} live />
          </div>
          <span className="flex items-center gap-1.5 font-mono text-[11px] text-[var(--color-muted)]">
            <Timer size={12} />
            {formatCountdown(pool.entryDeadline, now)} left
          </span>
        </div>

        <h3 className="ps-display mt-4 text-[1.7rem] leading-[1.02]">{pool.name}</h3>
        <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-[var(--color-muted)]">
          {pool.description}
        </p>

        <div className="mt-5 flex items-end justify-between gap-4">
          <div>
            <Eyebrow className="mb-1">Current pot</Eyebrow>
            <div className="ps-num text-[2.6rem] leading-none tracking-[-0.04em] text-[var(--color-lime)]">
              {formatUsdcCompact(view.balance)}
            </div>
          </div>
          <div className="text-right text-xs text-[var(--color-muted)]">
            <div>
              <span className="ps-num text-[var(--color-paper)]">{view.filled}</span> /{' '}
              {pool.maxParticipants} in
            </div>
            <div className="mt-0.5">
              <span className="ps-num text-[var(--color-paper)]">{formatUsdc(pool.entryFee)}</span>{' '}
              entry
            </div>
          </div>
        </div>

        <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
          <div
            className="h-full rounded-full bg-[var(--color-lime)] transition-[width] duration-500"
            style={{ width: `${Math.min(100, (view.filled / pool.maxParticipants) * 100)}%` }}
          />
        </div>

        <div className="mt-5 grid gap-2">
          {pool.legs.slice(0, 3).map((leg, index) => (
            <div
              key={leg.marketId}
              className="flex items-center gap-2.5 rounded-lg border border-[var(--color-line)] bg-black/20 px-3 py-2"
            >
              <span className="ps-num text-[10px] text-[var(--color-muted)]">
                {String(index + 1).padStart(2, '0')}
              </span>
              <span className="min-w-0 flex-1 truncate text-[12px]">{leg.question}</span>
            </div>
          ))}
          {pool.legs.length > 3 ? (
            <div className="pl-1 text-[11px] text-[var(--color-muted)]">
              + {pool.legs.length - 3} more leg{pool.legs.length - 3 === 1 ? '' : 's'}
            </div>
          ) : null}
        </div>

        <div className="mt-5 flex gap-2">
          <Link to={`/pools/${pool.id}/join`} className="flex-1">
            <Button variant="lime" block>
              Join for {formatUsdc(pool.entryFee)}
            </Button>
          </Link>
          <Link to={`/pools/${pool.id}`}>
            <Button variant="secondary">View</Button>
          </Link>
        </div>
      </div>
    </Panel>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="px-1">
      <div className="ps-eyebrow mb-1">{label}</div>
      <div
        className="ps-num text-[1.35rem] leading-none tracking-tight"
        style={tone ? { color: tone } : undefined}
      >
        {value}
      </div>
    </div>
  );
}

function LiveMarketCard({ market }: { market: MarketSummary }) {
  const tone = CATEGORY_TONE[market.category];
  return (
    <Panel className="flex flex-col p-4" hover>
      <div className="flex items-center justify-between gap-2">
        <span
          className="ps-chip"
          style={{ color: tone, borderColor: `${tone}55`, background: `${tone}14` }}
        >
          {market.category}
        </span>
        <span className="ps-num text-[10px] text-[var(--color-muted)]">
          ends {formatDateTime(market.endTs)}
        </span>
      </div>
      <p className="mt-3 line-clamp-2 min-h-[38px] text-[13px] font-medium leading-snug">
        {market.question}
      </p>
      <ProbBar bps={market.probabilityBps} className="mt-3" />
      <div className="mt-3 flex items-center justify-between border-t border-[var(--color-line)] pt-2.5">
        <span className="ps-num text-[10px] text-[var(--color-muted)]">
          market {market.id.slice(0, 10)}
        </span>
        <Link
          to={`/create?market=${encodeURIComponent(market.id)}`}
          className="text-[11px] text-[var(--color-lime)] underline decoration-[rgba(201,249,90,0.4)] underline-offset-4"
        >
          Use in a pool
        </Link>
      </div>
    </Panel>
  );
}

export function Discover() {
  const { views, now } = usePoolViews();
  const mode = useSettings((state) => state.mode);
  const { markets: liveMarkets, isLoading: liveLoading } = useLiveMarkets();
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<Sort>('closing');
  const [query, setQuery] = useState('');

  const featured =
    views.find((view) => view.pool.featured && view.status === 'OPEN') ??
    views.find((view) => view.status === 'OPEN') ??
    views[0];

  const stats = useMemo(() => {
    const open = views.filter((view) => view.status === 'OPEN');
    const inPlay = views.filter(
      (view) => view.status === 'OPEN' || view.status === 'LOCKED' || view.status === 'RESOLVING',
    );
    return {
      open: open.length,
      prize: inPlay.reduce((sum, view) => sum + view.balance, 0n),
      entries: inPlay.reduce((sum, view) => sum + view.filled, 0),
      legs: open.reduce((sum, view) => sum + view.pool.legs.length, 0),
    };
  }, [views]);

  const filtered = useMemo(() => {
    const statusMap: Record<Exclude<Filter, 'all'>, PoolView['status']> = {
      open: 'OPEN',
      locked: 'LOCKED',
      resolving: 'RESOLVING',
      settled: 'SETTLED',
    };
    const needle = query.trim().toLowerCase();
    const list = views.filter((view) => {
      if (filter !== 'all' && view.status !== statusMap[filter]) return false;
      if (!needle) return true;
      return (
        view.pool.name.toLowerCase().includes(needle) ||
        view.pool.description.toLowerCase().includes(needle) ||
        view.pool.legs.some((leg) => leg.question.toLowerCase().includes(needle))
      );
    });

    const sorted = [...list];
    if (sort === 'pot') sorted.sort((a, b) => Number(b.balance - a.balance));
    else if (sort === 'newest') sorted.sort((a, b) => b.pool.createdAt - a.pool.createdAt);
    else
      sorted.sort((a, b) => {
        const rank: Record<PoolView['status'], number> = {
          OPEN: 0,
          LOCKED: 1,
          RESOLVING: 2,
          SETTLED: 3,
          CANCELLED: 4,
        };
        if (rank[a.status] !== rank[b.status]) return rank[a.status] - rank[b.status];
        return a.pool.entryDeadline - b.pool.entryDeadline;
      });
    return sorted;
  }, [views, filter, sort, query]);

  return (
    <div>
      {/* hero */}
      <section className="relative grid items-start gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:gap-14">
        <div className="relative pt-2">
          <div className="pointer-events-none absolute -left-24 -top-24 size-[420px] rounded-full bg-[var(--color-brand)] opacity-[0.10] blur-[100px]" />
          <Eyebrow className="mb-4 flex items-center gap-2">
            <span className="ps-dot ps-dot-live text-[var(--color-lime)]" />
            Solana · prediction pools
          </Eyebrow>

          <h1 className="ps-display text-[clamp(2.7rem,7vw,4.6rem)]">
            Pick every
            <br />
            outcome.
            <br />
            <span className="ps-serif-accent text-[var(--color-lime)]">Share the pool.</span>
          </h1>

          <p className="mt-5 max-w-lg text-[15px] leading-relaxed text-[var(--color-muted)]">
            A parlay for prediction markets. One ticket, every leg, one fixed entry fee. Call them
            all and you split the pot with everyone else who did.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <a href="#pools">
              <Button variant="primary" size="lg">
                Browse pools <ArrowRight size={16} />
              </Button>
            </a>
            <Link to="/create">
              <Button variant="secondary" size="lg">
                Create a pool
              </Button>
            </Link>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-[var(--color-muted)]">
            <span className="flex items-center gap-1.5">
              <ShieldCheck size={13} className="text-[var(--color-lime)]" /> Non-custodial escrow
            </span>
            <span className="flex items-center gap-1.5">
              <Split size={13} className="text-[var(--color-lime)]" /> Success fee only on winnings
            </span>
            <span className="flex items-center gap-1.5">
              <Target size={13} className="text-[var(--color-lime)]" /> Perfect tickets only
            </span>
          </div>
        </div>

        {featured ? <FeaturedSpotlight view={featured} now={now} /> : null}
      </section>

      {/* stats */}
      <section className="mt-10 grid grid-cols-2 gap-y-5 border-y border-[var(--color-line)] py-5 sm:grid-cols-4 sm:divide-x sm:divide-[var(--color-line)]">
        <Stat label="Open pools" value={String(stats.open)} />
        <div className="sm:pl-5">
          <Stat label="Prize money in play" value={formatUsdcCompact(stats.prize)} tone="var(--color-lime)" />
        </div>
        <div className="sm:pl-5">
          <Stat label="Tickets entered" value={String(stats.entries)} />
        </div>
        <div className="sm:pl-5">
          <Stat label="Legs to call" value={String(stats.legs)} />
        </div>
      </section>

      {/* live venue */}
      {mode === 'live' ? (
        <section className="pt-10">
          <SectionHeading
            kicker="Live venue"
            title="Real markets, priced by the AMM"
            description="These are live PREDICT devnet markets. Probabilities are read from on-chain reserves, not typed in."
            action={
              <Link to="/create">
                <Button variant="secondary" size="sm">
                  Build with these
                </Button>
              </Link>
            }
          />
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {liveLoading
              ? Array.from({ length: 3 }).map((_, index) => (
                  <Skeleton key={index} className="h-40 rounded-[var(--radius-card)]" />
                ))
              : liveMarkets.slice(0, 6).map((market) => (
                  <LiveMarketCard key={market.id} market={market} />
                ))}
          </div>
        </section>
      ) : null}

      {/* pools */}
      <section id="pools" className="scroll-mt-24 pt-10">
        <SectionHeading
          kicker="Open now"
          title="Find a pool worth your read"
          description="Fixed entry, fixed pot, no house edge. The only thing that decides a winner is how well you called the markets."
          action={
            <div className="hidden items-center gap-2 sm:flex">
              <Chip>{views.length} pools</Chip>
              <Chip>{mode === 'live' ? 'Demo pools · live venue' : 'Demo fixtures'}</Chip>
            </div>
          }
        />

        <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="flex shrink-0 flex-wrap gap-1 rounded-xl border border-[var(--color-line)] bg-black/25 p-1 lg:flex-nowrap">
            {(['all', 'open', 'locked', 'resolving', 'settled'] as const).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setFilter(value)}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-[12px] font-medium capitalize transition',
                  filter === value
                    ? 'bg-white/[0.08] text-[var(--color-paper)]'
                    : 'text-[var(--color-muted)] hover:text-[var(--color-paper)]',
                )}
              >
                {value}
              </button>
            ))}
          </div>

          <div className="relative min-w-0 flex-1">
            <Search
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-muted)]"
            />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search pools or markets"
              className="ps-input h-[42px] pl-9 text-[13px]"
              aria-label="Search pools"
            />
          </div>

          <div className="w-full shrink-0 lg:w-44">
            <Select
              value={sort}
              onChange={(event) => setSort(event.target.value as Sort)}
              aria-label="Sort pools"
              className="h-[42px] w-full text-[13px]"
            >
              <option value="closing">Closing soon</option>
              <option value="pot">Biggest pot</option>
              <option value="newest">Newest</option>
            </Select>
          </div>
        </div>

        {filtered.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map((view) => (
              <PoolCard key={view.pool.id} view={view} now={now} />
            ))}
          </div>
        ) : (
          <Panel>
            <EmptyState
              icon={<Search size={18} />}
              title="Nothing matches that"
              description="Try a different status or search term. New pools open all the time."
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setFilter('all');
                    setQuery('');
                  }}
                >
                  Clear filters
                </Button>
              }
            />
          </Panel>
        )}
      </section>

      {/* how it works */}
      <section className="pt-16">
        <SectionHeading
          kicker="How it works"
          title="A contest, not a trade"
          description="You are not buying a position. You are making a call on every leg. The pot is shared by the tickets that got them all right."
        />

        <div className="grid gap-4 md:grid-cols-3">
          {[
            {
              icon: Users,
              step: '01',
              title: 'Join a pool',
              body: 'Pay one fixed entry fee. The pot is the sum of every entry, and it is visible the whole time.',
            },
            {
              icon: ListChecks,
              step: '02',
              title: 'Call every leg',
              body: 'Choose YES or NO for each market. Your ticket locks the moment it lands. No edits, no takebacks.',
            },
            {
              icon: Split,
              step: '03',
              title: 'Be perfect, split it',
              body: 'Every leg correct means you split the pot equally with the other perfect tickets, after a 5% success fee split with the host. One miss and you are out.',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Panel key={item.step} className="p-5">
                <div className="flex items-center justify-between">
                  <span className="grid size-9 place-items-center rounded-lg border border-[var(--color-line)] bg-white/[0.03] text-[var(--color-lime)]">
                    <Icon size={17} />
                  </span>
                  <span className="ps-num text-xs text-[var(--color-muted)]">{item.step}</span>
                </div>
                <h3 className="ps-display mt-4 text-lg">{item.title}</h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--color-muted)]">
                  {item.body}
                </p>
              </Panel>
            );
          })}
        </div>

        <div className="mt-4 flex flex-col items-start justify-between gap-3 rounded-xl border border-[rgba(255,180,67,0.22)] bg-[rgba(255,180,67,0.05)] px-5 py-4 sm:flex-row sm:items-center">
          <p className="text-[13px] leading-relaxed text-[#ffd79a]">
            <strong className="font-semibold">If nobody is perfect, nobody wins — and everybody is refunded.</strong>{' '}
            No success fee is taken, no funds are kept. The vault returns to exactly zero.
          </p>
          <Link to="/rules" className="shrink-0">
            <Button variant="ghost" size="sm">
              Read the rules <ArrowUpRight size={13} />
            </Button>
          </Link>
        </div>
      </section>
    </div>
  );
}
