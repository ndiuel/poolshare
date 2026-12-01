import { Check, Clock, Plus } from 'lucide-react';
import type { MarketSummary } from '@/protocol/types';
import { CATEGORY_TONE } from '@/protocol/types';
import { cn } from '@/lib/cn';
import { formatDateTime } from '@/lib/time';
import { ProbBar } from '@/components/ui';

export function MarketCard({
  market,
  selected,
  disabledReason,
  onToggle,
}: {
  market: MarketSummary;
  selected: boolean;
  disabledReason?: string;
  onToggle: () => void;
}) {
  const tone = CATEGORY_TONE[market.category];
  const disabled = Boolean(disabledReason);

  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={disabled}
      className={cn(
        'relative flex w-full flex-col gap-3 rounded-xl border p-4 text-left transition',
        selected
          ? 'border-[var(--color-lime)] bg-[rgba(201,249,90,0.06)]'
          : 'border-[var(--color-line)] bg-white/[0.02] hover:border-[var(--color-line-2)] hover:bg-white/[0.04]',
        disabled && 'cursor-not-allowed opacity-40',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <span
          className="ps-chip"
          style={{ color: tone, borderColor: `${tone}55`, background: `${tone}14` }}
        >
          {market.category}
        </span>
        <span
          className={cn(
            'grid size-6 place-items-center rounded-full border',
            selected
              ? 'border-[var(--color-lime)] bg-[var(--color-lime)] text-[#0a1200]'
              : 'border-[var(--color-line-2)] text-[var(--color-muted)]',
          )}
        >
          {selected ? <Check size={13} /> : <Plus size={13} />}
        </span>
      </div>

      <div>
        <div className="text-sm font-medium leading-snug">{market.question}</div>
        <div className="mt-1.5 flex items-center gap-1 text-[11px] text-[var(--color-muted)]">
          <Clock size={10} /> Ends {formatDateTime(market.endTs)} UTC
        </div>
      </div>

      <ProbBar bps={market.probabilityBps} />

      {disabledReason ? (
        <div className="text-[11px] text-[#ff9d90]">{disabledReason}</div>
      ) : null}
    </button>
  );
}
