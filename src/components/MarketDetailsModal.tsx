import type { ReactNode } from 'react';
import { Clock, ExternalLink, Info, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button, Chip, CopyButton, Modal, ProbBar } from '@/components/ui';
import { CATEGORY_TONE, type MarketSummary } from '@/protocol/types';
import { formatCountdown, formatDateTime, shortAddress } from '@/lib/time';
import { explorerAddress } from '@/state/settings';

export function MarketDetailsModal({
  market,
  now,
  onClose,
  selected,
  onToggle,
  createHref,
  live = true,
}: {
  market: MarketSummary | null;
  now: number;
  onClose: () => void;
  selected?: boolean;
  onToggle?: () => void;
  createHref?: string;
  live?: boolean;
}) {
  const tone = market ? CATEGORY_TONE[market.category] : undefined;
  const status = market
    ? market.resolved
      ? market.winningSide === 1
        ? 'Resolved YES'
        : market.winningSide === 2
          ? 'Resolved NO'
          : 'Resolved'
      : market.endTs <= now
        ? 'Awaiting result'
        : 'Open'
    : '';

  return (
    <Modal
      open={Boolean(market)}
      onClose={onClose}
      title="Market details"
      width="max-w-xl"
      footer={
        market ? (
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button variant="ghost" onClick={onClose}>
              Close
            </Button>
            {onToggle ? (
              <Button variant={selected ? 'secondary' : 'lime'} onClick={onToggle}>
                {selected ? 'Remove from this pool' : 'Select for this pool'}
              </Button>
            ) : createHref ? (
              <Link to={createHref}>
                <Button variant="lime">Use in a pool</Button>
              </Link>
            ) : null}
          </div>
        ) : null
      }
    >
      {market ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="ps-chip"
              style={{
                color: tone,
                borderColor: `${tone}55`,
                background: `${tone}14`,
              }}
            >
              {market.category}
            </span>
            <Chip>{status}</Chip>
            <span className="ml-auto flex items-center gap-1.5 font-mono text-[11px] text-[var(--color-muted)]">
              <Clock size={11} /> ends {formatDateTime(market.endTs)}
            </span>
          </div>

          <h3 className="ps-display text-xl leading-tight">{market.question}</h3>

          <div>
            <ProbBar bps={market.probabilityBps} />
          </div>

          <div className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl border border-[var(--color-line)] bg-black/20 p-4 text-[12px]">
            <Detail label="Ends" value={formatDateTime(market.endTs)} />
            <Detail label="Countdown" value={formatCountdown(market.endTs, now)} />
            <Detail label="Market ID" value={market.id} mono />
            <Detail label="Status" value={status} />
            {live ? (
              <>
                <Detail
                  label="Authority"
                  value={
                    <span className="flex items-center gap-1.5">
                      <span className="ps-num">{shortAddress(market.authority, 5)}</span>
                      <CopyButton value={market.authority} label="Copy authority" />
                    </span>
                  }
                />
                <Detail
                  label="Account"
                  value={
                    <a
                      href={explorerAddress(market.address)}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-1.5 text-[var(--color-lime)] hover:underline"
                    >
                      <span className="ps-num">{shortAddress(market.address, 5)}</span>
                      <ExternalLink size={11} />
                    </a>
                  }
                />
              </>
            ) : (
              <>
                <Detail label="Source" value="Demo fixture" />
                <Detail label="Escrow" value="Simulated locally" />
              </>
            )}
          </div>

          <div className="rounded-xl border border-[rgba(89,210,255,0.2)] bg-[rgba(89,210,255,0.05)] p-4 text-[12px] leading-relaxed text-[var(--color-muted)]">
            <div className="mb-1.5 flex items-center gap-2 font-semibold text-[var(--color-paper)]">
              <ShieldCheck size={14} className="text-[var(--color-sky)]" />
              How this resolves
            </div>
            {live ? (
              <>
                PREDICT's market authority decides the outcome. PoolShare reads
                <span className="font-mono text-[var(--color-paper)]"> resolved </span>
                and
                <span className="font-mono text-[var(--color-paper)]"> winning_side </span>
                from the on-chain account. Neither the pool creator nor the app can change it.
              </>
            ) : (
              <>
                Demo mode uses fixture markets and a local escrow simulation. No transaction
                is sent and no real funds are involved.
              </>
            )}
          </div>

          <div className="flex items-start gap-2 text-[12px] leading-relaxed text-[var(--color-muted)]">
            <Info size={14} className="mt-0.5 shrink-0 text-[var(--color-muted)]" />
            <span>
              As a pool leg, players pick YES or NO. A ticket only wins if every leg is
              called correctly.
            </span>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}

function Detail({
  label,
  value,
  mono,
}: {
  label: string;
  value: ReactNode;
  mono?: boolean;
}) {
  return (
    <div className="min-w-0">
      <div className="ps-eyebrow mb-1">{label}</div>
      <div className={mono ? 'ps-num truncate text-[12px]' : 'truncate text-[12px]'}>
        {value}
      </div>
    </div>
  );
}
