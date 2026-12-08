import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  FlaskConical,
  Link2,
  Lock,
  Share2,
  ShieldCheck,
  Split,
  Users,
  X,
} from 'lucide-react';
import { formatUsdc, formatUsdcCompact } from '@/core';
import type { Side } from '@/core';
import { useMarketMap, usePoolView } from '@/data/hooks';
import { useDemoStore } from '@/data/demoState';
import { usePoolActions } from '@/data/actions';
import { DEMO_CONFIG } from '@/data/protocol';
import { useActiveWallet } from '@/wallet/useActiveWallet';
import { cn } from '@/lib/cn';
import { toast } from '@/lib/toast';
import { formatCountdown, formatDateTime, shortAddress } from '@/lib/time';
import {
  Button,
  Chip,
  CopyButton,
  Eyebrow,
  Panel,
  ProbBar,
  StatusPill,
  WalletAvatar,
} from '@/components/ui';
import { CategoryTag } from '@/components/LegRow';
import { ChainControls } from '@/components/ChainControls';
import { SharePoolModal } from '@/components/SharePoolModal';
import { NotFound } from './NotFound';

function PickDot({ side }: { side: Side | null }) {
  if (!side) {
    return <span className="inline-block size-2 rounded-[2px] bg-white/10" />;
  }
  return (
    <span
      className={cn(
        'inline-block size-2 rounded-[2px]',
        side === 'YES' ? 'bg-[var(--color-lime)]' : 'bg-[var(--color-coral)]',
      )}
    />
  );
}

function DemoControls({ poolId, view }: { poolId: string; view: ReturnType<typeof usePoolView>['view'] }) {
  const resolveLeg = useDemoStore((store) => store.resolveLeg);
  const cancel = useDemoStore((store) => store.cancel);

  if (!view || view.pool.escrow !== 'demo') return null;
  const terminal = view.status === 'SETTLED' || view.status === 'CANCELLED';

  return (
    <details className="group mt-4 rounded-xl border border-[rgba(255,180,67,0.28)] bg-[rgba(255,180,67,0.04)]">
      <summary className="flex cursor-pointer items-center gap-2 px-4 py-3 text-[12px] font-medium text-[#ffd79a] [&::-webkit-details-marker]:hidden">
        <FlaskConical size={14} />
        Demo controls — simulate resolution
        <span className="ml-auto text-[10px] font-normal text-[var(--color-muted)] group-open:hidden">
          open
        </span>
      </summary>
      <div className="border-t border-[rgba(255,180,67,0.2)] px-4 py-3">
        <p className="text-[11px] leading-relaxed text-[var(--color-muted)]">
          In live mode the winning side is read from the PREDICT market account and cannot be typed
          in by anyone. These buttons exist only to walk through the demo.
        </p>
        <div className="mt-3 space-y-2">
          {view.pool.legs.map((leg, index) => {
            const outcome = view.outcomes[index];
            return (
              <div key={leg.marketId} className="flex flex-wrap items-center gap-2">
                <span className="ps-num min-w-5 text-[10px] text-[var(--color-muted)]">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span className="min-w-0 flex-1 truncate text-[11px]">{leg.question}</span>
                {outcome ? (
                  <span className="ps-chip ps-status-settled">Resolved {outcome}</span>
                ) : (
                  <span className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => resolveLeg(poolId, index, 'YES')}
                      className="rounded border border-[rgba(201,249,90,0.4)] px-2 py-0.5 text-[10px] text-[var(--color-lime)] hover:bg-[rgba(201,249,90,0.08)]"
                    >
                      YES
                    </button>
                    <button
                      type="button"
                      onClick={() => resolveLeg(poolId, index, 'NO')}
                      className="rounded border border-[rgba(255,107,87,0.4)] px-2 py-0.5 text-[10px] text-[var(--color-coral)] hover:bg-[rgba(255,107,87,0.08)]"
                    >
                      NO
                    </button>
                  </span>
                )}
              </div>
            );
          })}
        </div>
        {!terminal && view.status === 'OPEN' ? (
          <button
            type="button"
            onClick={() => {
              cancel(poolId);
              toast.info('Pool cancelled in demo');
            }}
            className="mt-3 text-[11px] text-[#ff9d90] underline decoration-[rgba(255,107,87,0.4)] underline-offset-4"
          >
            Cancel this pool (refunds all entries)
          </button>
        ) : null}
      </div>
    </details>
  );
}

export function PoolDetail() {
  const { poolId } = useParams();
  const { view, now, loading } = usePoolView(poolId);
  const markets = useMarketMap();
  const { address } = useActiveWallet();
  const { claim } = usePoolActions();
  const [showAll, setShowAll] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [searchParams] = useSearchParams();

  if (loading && !view) {
    return (
      <Panel className="mx-auto mt-10 max-w-xl p-8 text-center text-sm text-[var(--color-muted)]">
        Loading pool from devnet…
      </Panel>
    );
  }

  if (!view) return <NotFound />;

  const { pool, status, myTicket } = view;
  const referrer = searchParams.get('ref');
  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/pools/${pool.id}?ref=${encodeURIComponent(address ?? pool.creator)}`
      : '';
  const ticketShareUrl =
    typeof window !== 'undefined' && myTicket
      ? `${window.location.origin}/pools/${pool.id}/join?picks=${myTicket.picks
          .map((pick) => (pick === 'YES' ? 'Y' : 'N'))
          .join(',')}&ref=${encodeURIComponent(address ?? pool.creator)}`
      : '';
  const revealed = status !== 'OPEN';
  const participants = showAll ? view.tickets : view.tickets.slice(0, 10);
  const joinable = status === 'OPEN' && !myTicket && pool.creator !== address;
  const cancelled = status === 'CANCELLED';
  const settled = status === 'SETTLED';
  const splitPayout = settled && view.settlement?.mode === 'split' ? view.settlement.basePayout : null;

  return (
    <div>
      <Link
        to="/pools"
        className="inline-flex items-center gap-1.5 text-[12px] text-[var(--color-muted)] transition hover:text-[var(--color-paper)]"
      >
        <ArrowLeft size={13} /> All pools
      </Link>

      <div className="mt-5 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill status={status} live />
            <Chip>{pool.legs.length} legs</Chip>
            <Chip>{pool.escrow === 'demo' ? 'Demo escrow' : 'On-chain escrow'}</Chip>
            {pool.featured ? <Chip strong>Featured</Chip> : null}
          </div>
          <h1 className="ps-display mt-3 text-[clamp(2rem,4.6vw,3.2rem)] leading-[0.98]">
            {pool.name}
          </h1>
          <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-[var(--color-muted)]">
            {pool.description}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-[var(--color-muted)]">
            <span className="flex items-center gap-1.5">
              <WalletAvatar address={pool.creator} size={18} />
              created by <span className="ps-num">{shortAddress(pool.creator, 5)}</span>
            </span>
            {referrer && referrer !== pool.creator ? (
              <span className="ps-chip">invited by {shortAddress(referrer, 4)}</span>
            ) : null}
            <span className="flex items-center gap-1.5">
              <Clock size={11} />
              {status === 'OPEN'
                ? `closes in ${formatCountdown(pool.entryDeadline, now)}`
                : `closed ${formatDateTime(pool.entryDeadline)}`}
            </span>
            <Button variant="ghost" size="sm" onClick={() => setShareOpen(true)}>
              <Share2 size={12} /> Share
            </Button>
          </div>
        </div>
      </div>

      <div className="mt-8 grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-5">
          {/* outcome banner */}
          {settled ? (
            <Panel className="overflow-hidden">
              <div className="grid gap-4 p-5 sm:grid-cols-2">
                <div>
                  <Eyebrow className="mb-1">
                    {view.winnerCount > 0 ? 'Perfect tickets' : 'No perfect ticket'}
                  </Eyebrow>
                  <div className="ps-num text-[2.2rem] leading-none">
                    {view.winnerCount}
                    <span className="ml-2 text-sm text-[var(--color-muted)]">
                      of {view.tickets.length}
                    </span>
                  </div>
                </div>
                <div className="sm:text-right">
                  <Eyebrow className="mb-1">
                    {view.winnerCount > 0 ? 'Each winner' : 'Each refund'}
                  </Eyebrow>
                  <div className="ps-num text-[2.2rem] leading-none text-[var(--color-lime)]">
                    {formatUsdc(
                      view.winnerCount > 0
                        ? (view.settlement?.basePayout ?? 0n)
                        : pool.entryFee,
                    )}
                  </div>
                </div>
              </div>
              <div className="border-t border-[var(--color-line)] px-5 py-3 text-[12px] text-[var(--color-muted)]">
                {view.winnerCount > 0
                  ? `${formatUsdc(view.balance)} split equally between ${view.winnerCount} perfect ticket${view.winnerCount === 1 ? '' : 's'}.`
                  : `Nobody called every leg. All ${view.tickets.length} entries are refundable in full.`}
              </div>
            </Panel>
          ) : cancelled ? (
            <Panel className="p-5">
              <div className="flex items-center gap-2 text-[#ff9d90]">
                <X size={16} />
                <span className="text-sm font-semibold">Pool cancelled</span>
              </div>
              <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--color-muted)]">
                Every entry is refundable in full. The vault returns to exactly zero.
              </p>
            </Panel>
          ) : null}

          {/* legs */}
          <Panel>
            <div className="flex items-center justify-between border-b border-[var(--color-line)] px-5 py-3">
              <div className="ps-eyebrow">The card · {pool.legs.length} legs</div>
              <span className="text-[11px] text-[var(--color-muted)]">
                {view.resolvedLegCount}/{pool.legs.length} resolved
              </span>
            </div>
            <div className="divide-y divide-[var(--color-line)] px-5">
              {pool.legs.map((leg, index) => {
                const market = markets.get(leg.marketId);
                const outcome = view.outcomes[index] ?? null;
                const pick = myTicket?.picks[index] ?? null;
                const correct = outcome && pick ? outcome === pick : null;
                return (
                  <div key={leg.marketId} className="py-4">
                    <div className="flex items-start gap-3">
                      <span className="ps-num mt-0.5 grid size-6 shrink-0 place-items-center rounded-md border border-[var(--color-line)] bg-black/30 text-[10px] text-[var(--color-muted)]">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium leading-snug">{leg.question}</span>
                          {market ? <CategoryTag market={market} /> : null}
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[var(--color-muted)]">
                          <span>Ends {formatDateTime(leg.endTs)}</span>
                          <span className="ps-num">market {leg.marketId.slice(0, 12)}</span>
                        </div>
                        {market && !outcome ? (
                          <ProbBar bps={market.probabilityBps} className="mt-3 max-w-[280px]" />
                        ) : null}
                      </div>
                      <div className="shrink-0 text-right">
                        {pick ? (
                          <span
                            className={cn(
                              'ps-chip',
                              pick === 'YES'
                                ? 'border-[rgba(201,249,90,0.4)] bg-[rgba(201,249,90,0.08)] text-[var(--color-lime)]'
                                : 'border-[rgba(255,107,87,0.4)] bg-[rgba(255,107,87,0.08)] text-[var(--color-coral)]',
                            )}
                          >
                            {pick}
                          </span>
                        ) : null}
                        {outcome ? (
                          <div
                            className={cn(
                              'mt-1 flex items-center justify-end gap-1 text-[11px]',
                              correct === false ? 'text-[#ff9d90]' : 'text-[var(--color-lime)]',
                            )}
                          >
                            {correct === false ? <X size={11} /> : <Check size={11} />}
                            {outcome}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </Panel>

          {/* participants */}
          <Panel>
            <div className="flex items-center justify-between border-b border-[var(--color-line)] px-5 py-3">
              <div className="ps-eyebrow flex items-center gap-1.5">
                <Users size={11} /> Participants · {view.filled}/{pool.maxParticipants}
              </div>
              <span className="text-[11px] text-[var(--color-muted)]">
                {revealed ? 'picks revealed' : 'picks hidden until lock'}
              </span>
            </div>

            {view.tickets.length === 0 ? (
              <div className="px-5 py-8 text-center text-[13px] text-[var(--color-muted)]">
                No tickets yet. Be the first to make the call.
              </div>
            ) : (
              <>
                <div className="divide-y divide-[var(--color-line)]">
                  {participants.map((ticket, index) => (
                    <div key={ticket.id} className="flex items-center gap-3 px-5 py-2.5">
                      <span className="ps-num w-6 text-[10px] text-[var(--color-muted)]">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <WalletAvatar address={ticket.wallet} size={18} />
                      <span className="ps-num text-[11px]">
                        {ticket.wallet === address ? 'you' : shortAddress(ticket.wallet, 4)}
                      </span>
                      {revealed ? (
                        <span className="ml-auto flex gap-1">
                          {ticket.picks.map((pick, pickIndex) => (
                            <PickDot key={pickIndex} side={pick} />
                          ))}
                        </span>
                      ) : (
                        <span className="ml-auto text-[10px] text-[var(--color-muted)]">
                          joined {formatDateTime(ticket.createdAt)}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
                {view.tickets.length > 10 ? (
                  <button
                    type="button"
                    onClick={() => setShowAll((value) => !value)}
                    className="w-full border-t border-[var(--color-line)] py-2.5 text-[11px] text-[var(--color-muted)] hover:text-[var(--color-paper)]"
                  >
                    {showAll ? 'Show fewer' : `Show all ${view.tickets.length}`}
                  </button>
                ) : null}
              </>
            )}
          </Panel>

          <DemoControls poolId={pool.id} view={view} />
          <ChainControls view={view} />
        </div>

        {/* sidebar */}
        <div className="min-w-0 space-y-4 lg:sticky lg:top-24 lg:self-start">
          <Panel className="overflow-hidden">
            <div className="border-b border-[var(--color-line)] px-5 py-3">
              <div className="flex items-center justify-between">
                <span className="ps-eyebrow">Prize pool</span>
                <StatusPill status={status} live />
              </div>
            </div>
            <div className="p-5">
              <div className="ps-num text-[2.5rem] leading-none tracking-[-0.04em] text-[var(--color-lime)]">
                {formatUsdcCompact(view.balance)}
              </div>
              <div className="mt-1 text-[11px] text-[var(--color-muted)]">
                {formatUsdc(pool.entryFee)} × {view.filled} entries
              </div>

              {splitPayout ? (
                <div className="mt-4 rounded-lg border border-[rgba(201,249,90,0.25)] bg-[rgba(201,249,90,0.05)] px-3 py-2.5 text-[12px]">
                  <span className="text-[var(--color-muted)]">If you are perfect: </span>
                  <span className="ps-num text-[var(--color-lime)]">
                    {view.winnerCount > 0
                      ? formatUsdc(view.settlement?.basePayout ?? 0n)
                      : '—'}
                  </span>
                </div>
              ) : null}

              <div className="mt-4 grid grid-cols-2 gap-2 text-[12px]">
                <div className="rounded-lg border border-[var(--color-line)] bg-black/25 px-3 py-2">
                  <div className="ps-eyebrow mb-1">Entry</div>
                  <div className="ps-num">{formatUsdc(pool.entryFee)}</div>
                </div>
                <div className="rounded-lg border border-[var(--color-line)] bg-black/25 px-3 py-2">
                  <div className="ps-eyebrow mb-1">Tickets</div>
                  <div className="ps-num">
                    {view.filled}/{pool.maxParticipants}
                  </div>
                </div>
              </div>

              <div className="mt-4">
                <div className="mb-1.5 flex items-center justify-between text-[11px] text-[var(--color-muted)]">
                  <span>{status === 'OPEN' ? 'Closes in' : status === 'RESOLVING' ? 'Resolved' : 'Status'}</span>
                  <span className="ps-num">
                    {status === 'OPEN'
                      ? formatCountdown(pool.entryDeadline, now)
                      : status === 'RESOLVING'
                        ? `${view.resolvedLegCount}/${pool.legs.length} legs`
                        : status.toLowerCase()}
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                  <div
                    className="h-full rounded-full bg-[var(--color-brand)] transition-[width] duration-500"
                    style={{ width: `${Math.min(100, (view.filled / pool.maxParticipants) * 100)}%` }}
                  />
                </div>
              </div>

              <div className="mt-5 space-y-2">
                {joinable ? (
                  <Link to={`/pools/${pool.id}/join`} className="block">
                    <Button variant="lime" block>
                      Join for {formatUsdc(pool.entryFee)} <ArrowRight size={15} />
                    </Button>
                  </Link>
                ) : pool.creator === address ? (
                  <div className="rounded-lg border border-[var(--color-line)] bg-black/25 px-3 py-2.5 text-[12px] text-[var(--color-muted)]">
                    <div className="ps-eyebrow mb-1">Host</div>
                    You host this pool. Hosts cannot enter their own pools; you earn your share of
                    the success fee when someone wins.
                  </div>
                ) : myTicket ? (
                  <div className="rounded-lg border border-[var(--color-line)] bg-black/25 px-3 py-2.5">
                    <div className="flex items-center justify-between">
                      <span className="ps-eyebrow">Your ticket</span>
                      <div className="flex items-center gap-2">
                        <span className="ps-chip ps-chip-strong">{pool.legs.length} picks</span>
                        <CopyButton value={ticketShareUrl} label="Share ticket" />
                      </div>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {myTicket.picks.map((pick, index) => (
                        <span
                          key={index}
                          className={cn(
                            'rounded px-1.5 py-0.5 font-mono text-[9px]',
                            pick === 'YES'
                              ? 'bg-[rgba(201,249,90,0.12)] text-[var(--color-lime)]'
                              : 'bg-[rgba(255,107,87,0.12)] text-[var(--color-coral)]',
                          )}
                        >
                          {pick}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="rounded-lg border border-[var(--color-line)] bg-black/25 px-3 py-2.5 text-[12px] text-[var(--color-muted)]">
                    {status === 'OPEN' ? 'You have not entered this pool.' : 'Entries are closed.'}
                  </div>
                )}

                {view.myPayout ? (
                  <Button
                    variant="lime"
                    block
                    onClick={async () => {
                      if (!myTicket) return;
                      const result = await claim(view, myTicket.id);
                      if (result.ok) toast.success(`Claimed ${formatUsdc(view.myPayout!)}`);
                      else toast.error((result as { error: string }).error);
                    }}
                  >
                    Claim {formatUsdc(view.myPayout)}
                  </Button>
                ) : myTicket?.claimed ? (
                  <div className="rounded-lg border border-[rgba(201,249,90,0.25)] bg-[rgba(201,249,90,0.05)] px-3 py-2 text-center text-[12px] text-[var(--color-lime)]">
                    Claimed {formatUsdc(myTicket.payout ?? 0n)}
                  </div>
                ) : null}

                <Link to={`/pools/${pool.id}/results`} className="block">
                  <Button variant="secondary" block>
                    {status === 'SETTLED' || cancelled ? 'View results' : 'Full rules & results'}
                  </Button>
                </Link>
              </div>
            </div>
          </Panel>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--color-line)] bg-black/20 px-4 py-3 text-[11px] text-[var(--color-muted)]">
            <span>
              Winners receive {100 - (pool.successFeeBps ?? DEMO_CONFIG.successFeeBps) / 100}% after
              the success fee.
            </span>
            <Link
              to="/rules"
              className="shrink-0 underline decoration-[var(--color-line-2)] underline-offset-4 hover:text-[var(--color-paper)]"
            >
              Rules
            </Link>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-[var(--color-line)] bg-black/20 px-4 py-3 text-[11px] text-[var(--color-muted)]">
            <span className="flex items-center gap-1.5">
              <Link2 size={11} /> {pool.id}
            </span>
            <CopyButton value={typeof window !== 'undefined' ? window.location.href : ''} label="Copy link" />
          </div>
        </div>
      </div>

      <SharePoolModal
        view={view}
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        shareUrl={shareUrl}
      />
    </div>
  );
}

