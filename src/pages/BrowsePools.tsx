import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { usePoolViews } from '@/data/hooks';
import { useSettings } from '@/state/settings';
import { cn } from '@/lib/cn';
import { Button, Chip, EmptyState, Eyebrow, Panel, Select, Skeleton } from '@/components/ui';
import { PoolCard } from '@/components/PoolCard';
import type { PoolView } from '@/data/selectors';

type Filter = 'all' | 'open' | 'locked' | 'resolving' | 'settled';
type Sort = 'closing' | 'pot' | 'newest';

export function BrowsePools() {
  const { views, now, loading } = usePoolViews();
  const mode = useSettings((state) => state.mode);
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<Sort>('closing');
  const [query, setQuery] = useState('');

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
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Eyebrow className="mb-1">Pools</Eyebrow>
          <h1 className="ps-display text-2xl">All pools</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Chip>{views.length} pools</Chip>
          <Chip>{mode === 'live' ? 'On-chain' : 'Demo fixtures'}</Chip>
          <Link to="/create">
            <Button variant="primary" size="sm">
              Create a pool
            </Button>
          </Link>
        </div>
      </div>

      <div className="mt-6 mb-5 flex flex-col gap-3 lg:flex-row lg:items-center">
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
            className="ps-input h-[42px] py-0 pl-9 text-[13px]"
            aria-label="Search pools"
          />
        </div>

        <div className="w-full shrink-0 lg:w-44">
          <Select
            value={sort}
            onChange={(event) => setSort(event.target.value as Sort)}
            aria-label="Sort pools"
            className="h-[42px] w-full py-0 text-[13px]"
          >
            <option value="closing">Closing soon</option>
            <option value="pot">Biggest pot</option>
            <option value="newest">Newest</option>
          </Select>
        </div>
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-[300px] rounded-[var(--radius-card)]" />
          ))}
        </div>
      ) : filtered.length > 0 ? (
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
    </div>
  );
}
