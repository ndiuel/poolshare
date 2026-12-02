import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  Clock,
  FlaskConical,
  Receipt,
  Split,
  Trophy,
  X,
} from 'lucide-react';
import { formatUsdc } from '@/core';
import type { Side } from '@/core';
import { useDemoStore } from '@/data/demoState';
import { useMarketMap, usePoolView } from '@/data/hooks';
import { DEMO_CONFIG } from '@/data/protocol';
import { usePoolActions } from '@/data/actions';
import { useActiveWallet } from '@/wallet/useActiveWallet';
import { cn } from '@/lib/cn';
import { toast } from '@/lib/toast';
import { formatDateTime, shortAddress } from '@/lib/time';
import {
  Button,
  Eyebrow,
  Panel,
  ProgressBar,
  StatusPill,
  WalletAvatar,
} from '@/components/ui';
import { TicketCard } from '@/components/TicketCard';
import { CategoryTag } from '@/components/LegRow';
import { ChainControls } from '@/components/ChainControls';
import { NotFound } from './NotFound';

export function Results() {
  const { poolId } = useParams();
  const { view, now, loading } = usePoolView(poolId);
  const markets = useMarketMap();
  const { address } = useActiveWallet();
  const { claim } = usePoolActions();
  const resolveLeg = useDemoStore((store) => store.resolveLeg);

  if (loading && !view) {
    return (
      <Panel className="mx-auto mt-10 max-w-xl p-8 text-center text-sm text-[var(--color-muted)]">
        Loading results from devnet…
      </Panel>
    );
  }

  if (!view) return <NotFound />;

  const { pool, status, settlement, myTicket } = view;
  const settled = status === 'SETTLED';
  const cancelled = status === 'CANCELLED';
  const resolving = status === 'RESOLVING';
  const pending = pool.legs
    .map((leg, index) => ({ leg, index, outcome: view.outcomes[index] }))
    .filter((item) => !item.outcome);

  const eligible =
    settlement === null
      ? []
      : settlement.mode === 'split'
        ? view.tickets.filter((ticket) =>
            ticket.picks.every((pick, index) => pick === view.outcomes[index]),
          )
        : view.tickets;

  const myCorrect = myTicket
    ? myTicket.picks.map((pick, index) => pick === view.outcomes[index])
    : [];
  const myPerfect = myTicket !== null && myCorrect.length === pool.legs.length && myCorrect.every(Boolean);

  return (
    <div>
      <Link
        to={`/pools/${pool.id}`}
        className="inline-flex items-center gap-1.5 text-[12px] text-[var(--color-muted)] transition hover:text-[var(--color-paper)]"
      >
        <ArrowLeft size={13} /> {pool.name}
      </Link>

      <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <Eyebrow className="mb-2">Results</Eyebrow>
          <h1 className="ps-display text-[clamp(2rem,4.6vw,3rem)]">
            The final card.
            <br />
            <span className="ps-serif-accent text-[var(--color-lime)]">{pool.name}.</span>
          </h1>
        </div>
        <StatusPill status={status} live />
      </div>

      {/* banner */}
      <Panel className="mt-6 overflow-hidden">
        {settled ? (
          <div className="grid gap-5 p-5 sm:grid-cols-3 sm:p-6">
            <div>
              <Eyebrow className="mb-1">Perfect tickets</Eyebrow>
              <div className="ps-num text-[2.6rem] leading-none">
                {view.winnerCount}
                <span className="ml-2 text-sm text-[var(--color-muted)]">/ {view.tickets.length}</span>
              </div>
            </div>
            <div>
              <Eyebrow className="mb-1">Prize pool</Eyebrow>
              <div className="ps-num text-[2.6rem] leading-none">{formatUsdc(view.balance)}</div>
            </div>
            <div>
              <Eyebrow className="mb-1">
                {settlement?.mode === 'split' ? 'Each winner' : 'Each refund'}
              </Eyebrow>
              <div className="ps-num text-[2.6rem] leading-none text-[var(--color-lime)]">
                {formatUsdc(settlement?.basePayout ?? 0n)}
              </div>
            </div>
          </div>
        ) : cancelled ? (
          <div className="p-5 sm:p-6">
            <div className="flex items-center gap-2 text-[#ff9d90]">
              <X size={17} />
              <span className="text-sm font-semibold">Cancelled</span>
            </div>
            <p className="mt-1.5 text-[13px] text-[var(--color-muted)]">
              Every entry is refundable in full. {formatUsdc(view.balance)} is returned to{' '}
              {view.tickets.length} tickets.
            </p>
          </div>
        ) : resolving ? (
          <div className="p-5 sm:p-6">
            <div className="flex items-center gap-2 text-[var(--color-sky)]">
              <Clock size={17} />
              <span className="text-sm font-semibold">Resolution in progress</span>
            </div>
            <p className="mt-1.5 text-[13px] text-[var(--color-muted)]">
              {view.resolvedLegCount} of {pool.legs.length} legs have a final outcome. Payouts unlock
              when every leg is resolved.
            </p>
            <ProgressBar value={view.resolvedLegCount} max={pool.legs.length} className="mt-4" />
          </div>
        ) : (
          <div className="p-5 sm:p-6">
            <div className="flex items-center gap-2 text-[var(--color-muted)]">
              <Clock size={17} />
              <span className="text-sm font-semibold">Not resolved yet</span>
            </div>
            <p className="mt-1.5 text-[13px] text-[var(--color-muted)]">
              Entries close {formatDateTime(pool.entryDeadline)} UTC. Outcomes are recorded after
              each market ends.
            </p>
          </div>
        )}
      </Panel>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          {/* your ticket */}
          <section>
            <div className="mb-3 flex items-center justify-between">
              <div className="ps-eyebrow flex items-center gap-1.5">
                <Receipt size={11} /> Your ticket
              </div>
              {myTicket ? null : (
                <Link to={`/pools/${pool.id}/join`} className="text-[11px] text-[var(--color-muted)] underline underline-offset-4">
                  Join this pool
                </Link>
              )}
            </div>

            {myTicket ? (
              <TicketCard
                ticket={myTicket}
                legs={pool.legs}
                outcomes={view.outcomes}
                status={status}
                payout={view.myPayout}
                claimable={Boolean(view.myPayout)}
                poolId={pool.id}
                refundMode={view.settlement?.mode === 'refund'}
                onClaim={async () => {
                  if (!view.myPayout || !myTicket) return;
                  const result = await claim(view, myTicket.id);
                  if (result.ok) toast.success(`Claimed ${formatUsdc(view.myPayout)}`);
                  else toast.error((result as { error: string }).error);
                }}
              />
            ) : (
              <Panel className="p-6 text-center text-[13px] text-[var(--color-muted)]">
                You did not enter this pool. You can still watch how the settlement maths land.
              </Panel>
            )}
          </section>

          {/* per leg */}
          <Panel>
            <div className="flex items-center justify-between border-b border-[var(--color-line)] px-5 py-3">
              <div className="ps-eyebrow">Leg by leg</div>
              <span className="ps-num text-[11px] text-[var(--color-muted)]">
                {view.resolvedLegCount}/{pool.legs.length} resolved
              </span>
            </div>
            <div className="divide-y divide-[var(--color-line)] px-5">
              {pool.legs.map((leg, index) => {
                const market = markets.get(leg.marketId);
                const outcome = view.outcomes[index] ?? null;
                const pick = myTicket?.picks[index] ?? null;
                const correct = outcome !== null && pick !== null ? pick === outcome : null;
                return (
                  <div key={leg.marketId} className="flex items-start gap-3 py-3.5">
                    <span className="ps-num mt-0.5 grid size-6 shrink-0 place-items-center rounded-md border border-[var(--color-line)] bg-black/30 text-[10px] text-[var(--color-muted)]">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[13px] leading-snug">{leg.question}</span>
                        {market ? <CategoryTag market={market} /> : null}
                      </div>
                      <div className="mt-1 text-[11px] text-[var(--color-muted)]">
                        Ends {formatDateTime(leg.endTs)} UTC
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      {outcome ? (
                        <div className="flex items-center justify-end gap-2">
                          {pick ? (
                            <span
                              className={cn(
                                'ps-chip',
                                pick === 'YES'
                                  ? 'text-[var(--color-lime)]'
                                  : 'text-[var(--color-coral)]',
                              )}
                            >
                              {pick}
                            </span>
                          ) : null}
                          <span
                            className={cn(
                              'flex items-center gap-1 text-[11px] font-medium',
                              correct === false ? 'text-[#ff9d90]' : 'text-[var(--color-lime)]',
                            )}
                          >
                            {correct === false ? <X size={12} /> : <Check size={12} />}
                            {outcome}
                          </span>
                        </div>
                      ) : (
                        <span className="text-[11px] text-[var(--color-muted)]">pending</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </Panel>

          {/* winners */}
          {settlement ? (
            <Panel>
              <div className="flex items-center justify-between border-b border-[var(--color-line)] px-5 py-3">
                <div className="ps-eyebrow flex items-center gap-1.5">
                  <Trophy size={11} /> {settlement.mode === 'split' ? 'Winners' : 'Refunds'}
                </div>
                <span className="text-[11px] text-[var(--color-muted)]">
                  {eligible.length} ticket{eligible.length === 1 ? '' : 's'}
                </span>
              </div>
              <div className="divide-y divide-[var(--color-line)]">
                {eligible.slice(0, 12).map((ticket, index) => (
                  <div key={ticket.id} className="flex items-center gap-3 px-5 py-2.5">
                    <span className="ps-num w-5 text-[10px] text-[var(--color-muted)]">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <WalletAvatar address={ticket.wallet} size={18} />
                    <span className="ps-num text-[11px]">
                      {ticket.wallet === address ? 'you' : shortAddress(ticket.wallet, 5)}
                    </span>
                    <span className="ml-auto ps-num text-[11px] text-[var(--color-lime)]">
                      {formatUsdc(settlement.basePayout)}
                    </span>
                  </div>
                ))}
              </div>
              {eligible.length > 12 ? (
                <div className="border-t border-[var(--color-line)] px-5 py-2 text-center text-[11px] text-[var(--color-muted)]">
                  +{eligible.length - 12} more
                </div>
              ) : null}
            </Panel>
          ) : null}

          <ChainControls view={view} />

          {/* demo resolution */}
          {view.pool.escrow === 'demo' && !settled && !cancelled ? (
            <details className="rounded-xl border border-[rgba(255,180,67,0.28)] bg-[rgba(255,180,67,0.04)]">
              <summary className="flex cursor-pointer items-center gap-2 px-4 py-3 text-[12px] font-medium text-[#ffd79a] [&::-webkit-details-marker]:hidden">
                <FlaskConical size={14} /> Demo controls — resolve the remaining legs
              </summary>
              <div className="border-t border-[rgba(255,180,67,0.2)] px-4 py-3">
                <p className="text-[11px] leading-relaxed text-[var(--color-muted)]">
                  Live mode reads these outcomes from the venue. Here you can finish the story.
                </p>
                <div className="mt-3 space-y-2">
                  {pending.map(({ leg, index }) => (
                    <div key={leg.marketId} className="flex flex-wrap items-center gap-2">
                      <span className="ps-num w-5 text-[10px] text-[var(--color-muted)]">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-[11px]">{leg.question}</span>
                      <button
                        type="button"
                        onClick={() => resolveLeg(pool.id, index, 'YES' as Side)}
                        className="rounded border border-[rgba(201,249,90,0.4)] px-2 py-0.5 text-[10px] text-[var(--color-lime)] hover:bg-[rgba(201,249,90,0.08)]"
                      >
                        YES
                      </button>
                      <button
                        type="button"
                        onClick={() => resolveLeg(pool.id, index, 'NO' as Side)}
                        className="rounded border border-[rgba(255,107,87,0.4)] px-2 py-0.5 text-[10px] text-[var(--color-coral)] hover:bg-[rgba(255,107,87,0.08)]"
                      >
                        NO
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </details>
          ) : null}
        </div>

        {/* calculation */}
        <div className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <Panel className="p-5">
            <div className="ps-eyebrow mb-3 flex items-center gap-1.5">
              <Split size={11} /> The arithmetic
            </div>
            <div className="space-y-2 text-[12px]">
              <Row label="Gross pot" value={formatUsdc(view.balance)} />
              <Row label="Entries" value={`${view.tickets.length} × ${formatUsdc(pool.entryFee)}`} />
              <Row
                label="Perfect tickets"
                value={settlement ? String(view.winnerCount) : '—'}
              />
              <Row label="Success fee" value={settlement ? formatUsdc(settlement.fee) : '—'} />
              <Row
                label={`Host share (${DEMO_CONFIG.creatorShareBps / 100}%)`}
                value={settlement ? formatUsdc(settlement.creatorFee) : '—'}
              />
              <Row
                label="Platform share"
                value={settlement ? formatUsdc(settlement.platformFee) : '—'}
              />
              <div className="my-2 h-px bg-[var(--color-line)]" />
              <Row
                label="Net to winners"
                value={settlement ? formatUsdc(settlement.netPool) : '—'}
                strong
              />
              <Row
                label={settlement?.mode === 'split' ? 'Each winner' : 'Each refund'}
                value={settlement ? formatUsdc(settlement.basePayout) : '—'}
                strong
              />
              <Row
                label="Rounding remainder"
                value={settlement ? formatUsdc(settlement.dust) : '—'}
              />
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-[var(--color-muted)]">
              The success fee is charged only when at least one ticket is perfect. Refunds are
              whole: no fee is taken when nobody wins.
            </p>
            {settlement?.mode === 'split' ? (
              <p className="mt-3 text-[11px] leading-relaxed text-[var(--color-muted)]">
                The remainder is swept by the final claim, so the vault ends at exactly zero.
              </p>
            ) : null}
          </Panel>

          <Panel className="p-5">
            <div className="ps-eyebrow mb-2">Your read</div>
            {myTicket ? (
              <div className="text-[13px] leading-relaxed">
                {myPerfect ? (
                  <span className="text-[var(--color-lime)]">
                    Perfect. Every leg landed your way.
                  </span>
                ) : (
                  <span className="text-[var(--color-muted)]">
                    {myCorrect.filter(Boolean).length} of {pool.legs.length} legs correct. One miss
                    is all it takes.
                  </span>
                )}
              </div>
            ) : (
              <div className="text-[13px] text-[var(--color-muted)]">No ticket for this wallet.</div>
            )}
            {address ? (
              <div className="mt-2 flex items-center gap-2 text-[10px] text-[var(--color-muted)]">
                <WalletAvatar address={address} size={16} />
                <span className="ps-num">{shortAddress(address, 6)}</span>
              </div>
            ) : null}
          </Panel>

          <div className="rounded-xl border border-[var(--color-line)] bg-black/20 p-4 text-[11px] leading-relaxed text-[var(--color-muted)]">
            <span className="text-[var(--color-paper)]">No fee on refunds.</span> Winners receive
            the pot after a {(pool.successFeeBps ?? DEMO_CONFIG.successFeeBps) / 100}% success fee,
            split between the host and PoolShare. If nobody is perfect, every entry is refunded in
            full and no fee is taken.
          </div>
        </div>
      </div>
    </div>
  );
}

function Row({
  label,
  value,
  strong,
  accent,
}: {
  label: string;
  value: string;
  strong?: boolean;
  accent?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-[var(--color-muted)]">{label}</span>
      <span
        className={cn(
          'ps-num',
          strong && 'text-[var(--color-lime)]',
          accent && 'text-[var(--color-lime)]',
        )}
      >
        {value}
      </span>
    </div>
  );
}
