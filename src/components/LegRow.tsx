import { Check, X, Clock, Lock } from 'lucide-react';
import type { PoolLeg, Side } from '@/core';
import type { MarketSummary } from '@/protocol/types';
import { CATEGORY_TONE } from '@/protocol/types';
import { cn } from '@/lib/cn';
import { formatDateTime } from '@/lib/time';
import { ProbBar } from '@/components/ui';

export function CategoryTag({ market }: { market?: MarketSummary }) {
  if (!market) return null;
  const tone = CATEGORY_TONE[market.category];
  return (
    <span
      className="ps-chip"
      style={{ color: tone, borderColor: `${tone}55`, background: `${tone}14` }}
    >
      {market.category}
    </span>
  );
}

export function LegRow({
  leg,
  index,
  market,
  pick,
  outcome,
  showProbability = true,
}: {
  leg: PoolLeg;
  index: number;
  market?: MarketSummary;
  pick?: Side;
  outcome?: Side | null;
  showProbability?: boolean;
}) {
  const resolved = outcome !== null && outcome !== undefined;
  const correct = resolved && pick ? pick === outcome : null;

  return (
    <div className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:gap-4">
      <div className="ps-num grid size-7 shrink-0 place-items-center rounded-md border border-[var(--color-line)] bg-black/30 text-[11px] text-[var(--color-muted)]">
        {String(index + 1).padStart(2, '0')}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium leading-snug">{leg.question}</span>
          <CategoryTag market={market} />
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[var(--color-muted)]">
          <span className="flex items-center gap-1">
            {resolved ? <Lock size={10} /> : <Clock size={10} />}
            {resolved ? 'Resolved' : `Ends ${formatDateTime(leg.endTs)} UTC`}
          </span>
          <span className="ps-num">market {leg.marketId.slice(0, 10)}</span>
        </div>

        {showProbability && market && !resolved ? (
          <ProbBar bps={market.probabilityBps} className="mt-3 max-w-[260px]" />
        ) : null}
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:flex-col sm:items-end">
        {pick ? (
          <span
            className={cn(
              'ps-chip',
              pick === 'YES'
                ? 'border-[rgba(201,249,90,0.4)] bg-[rgba(201,249,90,0.08)] text-[var(--color-lime)]'
                : 'border-[rgba(255,107,87,0.4)] bg-[rgba(255,107,87,0.08)] text-[var(--color-coral)]',
            )}
          >
            You: {pick}
          </span>
        ) : (
          <span className="ps-chip text-[var(--color-muted)]">No pick</span>
        )}

        {resolved ? (
          <span
            className={cn(
              'flex items-center gap-1 text-[11px] font-medium',
              correct ? 'text-[var(--color-lime)]' : 'text-[#ff9d90]',
            )}
          >
            {correct ? <Check size={12} /> : <X size={12} />}
            {outcome}
          </span>
        ) : (
          <span className="text-[11px] text-[var(--color-muted)]">awaiting</span>
        )}
      </div>
    </div>
  );
}
