import { Link } from 'react-router-dom';
import { ArrowUpRight, Users } from 'lucide-react';
import { formatUsdc } from '@/core';
import type { PoolView } from '@/data/selectors';
import { formatCountdown, shortAddress } from '@/lib/time';
import { CATEGORY_TONE } from '@/protocol/types';
import { DEMO_CONFIG } from '@/data/protocol';
import { Panel, StatusPill, WalletAvatar } from '@/components/ui';

function prizeLabel(view: PoolView): string {
  return formatUsdc(view.balance);
}

const ACCENTS = ['#59d2ff', '#c9f95a', '#ffb443', '#ff6b57', '#6b8fff', '#7fe0c3'];

function accentFor(id: string): string {
  let hash = 0;
  for (let index = 0; index < id.length; index += 1) hash = (hash * 31 + id.charCodeAt(index)) >>> 0;
  return ACCENTS[hash % ACCENTS.length] ?? '#c9f95a';
}

export function PoolCard({ view, now }: { view: PoolView; now: number }) {
  const { pool, status, balance, filled, winnerCount } = view;
  const fillPct = Math.min(100, (filled / pool.maxParticipants) * 100);
  const accent = accentFor(pool.id);

  return (
    <Panel hover className="group relative flex flex-col overflow-hidden">
      <Link to={`/pools/${pool.id}`} className="absolute inset-0 z-10" aria-label={pool.name} />

      <div className="flex items-start justify-between gap-3 px-5 pt-5">
        <div className="flex flex-wrap items-center gap-2">
          <StatusPill status={status} live />
          <span className="ps-chip">{pool.legs.length} legs</span>
          {pool.featured ? <span className="ps-chip ps-chip-strong">Featured</span> : null}
        </div>
        <ArrowUpRight
          size={16}
          className="text-[var(--color-muted)] transition group-hover:text-[var(--color-paper)]"
        />
      </div>

      <div className="px-5 pt-3">
        <h3 className="ps-display text-[1.35rem] leading-[1.05]">{pool.name}</h3>
        <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-[var(--color-muted)]">
          {pool.description}
        </p>
      </div>

      <div className="mt-4 flex items-end justify-between gap-3 px-5">
        <div>
          <div className="ps-eyebrow mb-1">
            {status === 'SETTLED'
              ? winnerCount === 0
                ? 'No perfect ticket · refunds'
                : `${winnerCount} winner${winnerCount === 1 ? '' : 's'} · each`
              : status === 'CANCELLED'
                ? 'Entries returned'
                : 'Prize pool'}
          </div>
          <div className="ps-num text-[1.75rem] font-medium leading-none tracking-tight">
            {prizeLabel(view)}
          </div>
          {!(status === 'SETTLED' && winnerCount === 0) && status !== 'CANCELLED' ? (
            <div className="mt-1 text-[10px] text-[var(--color-muted)]">
              winners receive {100 - DEMO_CONFIG.successFeeBps / 100}% after the success fee
            </div>
          ) : null}
        </div>
        <div className="text-right">
          <div className="ps-eyebrow mb-1">Entry</div>
          <div className="ps-num text-sm">{formatUsdc(pool.entryFee)}</div>
        </div>
      </div>

      <div className="mt-4 px-5">
        <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
          <div
            className="h-full rounded-full transition-[width] duration-500"
            style={{ width: `${fillPct}%`, background: fillPct >= 100 ? '#ffb443' : accent }}
          />
        </div>
        <div className="mt-2 flex items-center justify-between text-[11px] text-[var(--color-muted)]">
          <span className="flex items-center gap-1.5">
            <Users size={11} /> {filled}/{pool.maxParticipants} in
          </span>
          <span>
            {status === 'OPEN'
              ? `closes in ${formatCountdown(pool.entryDeadline, now)}`
              : status === 'LOCKED'
                ? 'entries closed'
                : status === 'RESOLVING'
                  ? `${view.resolvedLegCount}/${pool.legs.length} resolved`
                  : status === 'SETTLED'
                    ? 'settled'
                    : 'cancelled'}
          </span>
        </div>
      </div>

      <div className="mt-4 flex items-center gap-2 border-t border-[var(--color-line)] px-5 py-3">
        <WalletAvatar address={pool.creator} size={18} />
        <span className="text-[11px] text-[var(--color-muted)]">
          by <span className="ps-num">{shortAddress(pool.creator, 5)}</span>
        </span>
        {pool.creator === view.myTicket?.wallet ? null : null}
        {view.myTicket ? (
          <span className="ml-auto ps-chip ps-chip-strong">You&apos;re in</span>
        ) : null}
      </div>
    </Panel>
  );
}
