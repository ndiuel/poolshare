import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Info,
  Lock,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { formatUsdc, netAfterFee } from '@/core';
import type { Side } from '@/core';
import { useActiveWallet } from '@/wallet/useActiveWallet';
import { usePoolActions } from '@/data/actions';
import { useDemoStore } from '@/data/demoState';
import { useMarketMap, usePoolView } from '@/data/hooks';
import { DEMO_CONFIG } from '@/data/protocol';
import { cn } from '@/lib/cn';
import { toast } from '@/lib/toast';
import { formatCountdown, formatDateTime } from '@/lib/time';
import {
  Button,
  Eyebrow,
  Modal,
  Panel,
  ProbBar,
  StatusPill,
  WalletAvatar,
} from '@/components/ui';
import { CategoryTag } from '@/components/LegRow';
import { ConnectButton } from '@/wallet/ConnectButton';
import { NotFound } from './NotFound';

export function JoinPool() {
  const { poolId } = useParams();
  const navigate = useNavigate();
  const { view, now, loading } = usePoolView(poolId);
  const markets = useMarketMap();
  const { address, demo } = useActiveWallet();
  const { join } = usePoolActions();
  const [searchParams] = useSearchParams();
  const sharedPicks = searchParams.get('picks');

  const [picks, setPicks] = useState<(Side | null)[]>(() => {
    if (!sharedPicks) return [];
    return sharedPicks.split(',').map((value) =>
      value === 'Y' ? 'YES' : value === 'N' ? 'NO' : null,
    );
  });
  const [reviewOpen, setReviewOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  if (loading && !view) {
    return (
      <Panel className="mx-auto mt-10 max-w-xl p-8 text-center text-sm text-[var(--color-muted)]">
        Loading pool from devnet…
      </Panel>
    );
  }

  if (!view) return <NotFound />;

  const { pool, status, myTicket } = view;
  const feeBps = pool.successFeeBps ?? DEMO_CONFIG.successFeeBps;
  const normalizedPicks =
    picks.length === pool.legs.length ? picks : Array.from({ length: pool.legs.length }, () => null);
  const complete = normalizedPicks.every((pick) => pick !== null);

  function setPick(index: number, side: Side) {
    setPicks((current) => {
      const next =
        current.length === pool.legs.length
          ? [...current]
          : Array.from({ length: pool.legs.length }, () => null as Side | null);
      next[index] = side;
      return next;
    });
  }

  function pickFavourites() {
    setPicks(
      pool.legs.map((leg) => {
        const market = markets.get(leg.marketId);
        return (market?.probabilityBps ?? 5000) >= 5000 ? 'YES' : 'NO';
      }),
    );
  }

  async function submit() {
    if (!address || !complete) return;
    setSubmitting(true);
    const result = await join(view!, normalizedPicks as Side[]);
    setSubmitting(false);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    setReviewOpen(false);
    toast.success('Ticket locked. Good luck.');
    navigate(`/pools/${pool.id}`);
  }

  if (myTicket) {
    return (
      <div className="mx-auto max-w-2xl">
        <Panel className="p-8 text-center">
          <div className="mx-auto grid size-12 place-items-center rounded-full border border-[rgba(201,249,90,0.35)] bg-[rgba(201,249,90,0.08)] text-[var(--color-lime)]">
            <Check size={20} />
          </div>
          <h1 className="ps-display mt-4 text-2xl">You are already in.</h1>
          <p className="mx-auto mt-2 max-w-md text-[13px] leading-relaxed text-[var(--color-muted)]">
            One ticket per wallet per pool. Your picks are frozen — there is nothing left to change.
          </p>
          <div className="mt-6 flex justify-center gap-2">
            <Link to={`/pools/${pool.id}`}>
              <Button variant="primary">Back to the pool</Button>
            </Link>
            <Link to={`/pools/${pool.id}/results`}>
              <Button variant="secondary">View ticket</Button>
            </Link>
          </div>
        </Panel>
      </div>
    );
  }

  if (pool.creator === address) {
    return (
      <div className="mx-auto max-w-2xl">
        <Panel className="p-8 text-center">
          <div className="mx-auto grid size-12 place-items-center rounded-full border border-[rgba(201,249,90,0.35)] bg-[rgba(201,249,90,0.08)] text-[var(--color-lime)]">
            <Check size={20} />
          </div>
          <h1 className="ps-display mt-4 text-2xl">You host this pool.</h1>
          <p className="mx-auto mt-2 max-w-md text-[13px] leading-relaxed text-[var(--color-muted)]">
            Hosts cannot enter their own pools. Share the link, promote it, and earn your share of
            the success fee when someone wins.
          </p>
          <div className="mt-6 flex justify-center gap-2">
            <Link to={`/pools/${pool.id}`}>
              <Button variant="primary">Back to the pool</Button>
            </Link>
            <Link to={`/pools/${pool.id}/results`}>
              <Button variant="secondary">View results</Button>
            </Link>
          </div>
        </Panel>
      </div>
    );
  }

  if (status !== 'OPEN') {
    return (
      <div className="mx-auto max-w-2xl">
        <Panel className="p-8 text-center">
          <StatusPill status={status} />
          <h1 className="ps-display mt-4 text-2xl">Entries are closed.</h1>
          <p className="mx-auto mt-2 max-w-md text-[13px] leading-relaxed text-[var(--color-muted)]">
            This pool is {status.toLowerCase()}. New tickets are not accepted after the deadline or
            once the cap is reached.
          </p>
          <div className="mt-6 flex justify-center gap-2">
            <Link to={`/pools/${pool.id}`}>
              <Button variant="primary">View the pool</Button>
            </Link>
            <Link to="/pools">
              <Button variant="secondary">Find another</Button>
            </Link>
          </div>
        </Panel>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl">
      <Link
        to={`/pools/${pool.id}`}
        className="inline-flex items-center gap-1.5 text-[12px] text-[var(--color-muted)] transition hover:text-[var(--color-paper)]"
      >
        <ArrowLeft size={13} /> {pool.name}
      </Link>

      <div className="mt-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <Eyebrow className="mb-1">Join</Eyebrow>
          <h1 className="ps-display text-2xl">{pool.name}</h1>
          <p className="mt-1 text-[12px] text-[var(--color-muted)]">
            {formatUsdc(pool.entryFee)} entry · {pool.legs.length} legs
          </p>
        </div>
        <div className="text-right">
          <div className="ps-eyebrow mb-1">Closes in</div>
          <div className="ps-num text-lg">{formatCountdown(pool.entryDeadline, now)}</div>
        </div>
      </div>

      {sharedPicks ? (
        <div className="mt-4 rounded-xl border border-[rgba(201,249,90,0.25)] bg-[rgba(201,249,90,0.05)] px-4 py-3 text-[12px] text-[var(--color-lime)]">
          Copied ticket — review the picks before you lock yours in.
        </div>
      ) : null}

      <div className="mt-8 grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[12px] text-[var(--color-muted)]">
              <span className="ps-num text-[var(--color-paper)]">
                {normalizedPicks.filter(Boolean).length}
              </span>{' '}
              of {pool.legs.length} legs called. Probabilities are information, not odds.
            </p>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={pickFavourites}
                className="flex items-center gap-1.5 rounded-lg border border-[var(--color-line)] px-2.5 py-1.5 text-[11px] text-[var(--color-muted)] transition hover:border-[var(--color-line-2)] hover:text-[var(--color-paper)]"
              >
                <Sparkles size={11} /> Pick favourites
              </button>
              <button
                type="button"
                onClick={() => setPicks([])}
                className="rounded-lg border border-[var(--color-line)] px-2.5 py-1.5 text-[11px] text-[var(--color-muted)] transition hover:border-[var(--color-line-2)]"
              >
                Clear
              </button>
            </div>
          </div>

          {pool.legs.map((leg, index) => {
            const market = markets.get(leg.marketId);
            const pick = normalizedPicks[index];
            return (
              <Panel key={leg.marketId} className="p-4 sm:p-5">
                <div className="flex items-start gap-3">
                  <span className="ps-num mt-0.5 grid size-6 shrink-0 place-items-center rounded-md border border-[var(--color-line)] bg-black/30 text-[10px] text-[var(--color-muted)]">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[14px] font-medium leading-snug">{leg.question}</span>
                      {market ? <CategoryTag market={market} /> : null}
                    </div>
                    <div className="mt-1 text-[11px] text-[var(--color-muted)]">
                      Ends {formatDateTime(leg.endTs)}
                    </div>
                    {market ? <ProbBar bps={market.probabilityBps} className="mt-3 max-w-[320px]" /> : null}
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2">
                  {(['YES', 'NO'] as const).map((side) => {
                    const active = pick === side;
                    return (
                      <button
                        key={side}
                        type="button"
                        onClick={() => setPick(index, side)}
                        className={cn(
                          'flex items-center justify-center gap-2 rounded-xl border py-3 text-sm font-semibold transition',
                          side === 'YES'
                            ? active
                              ? 'border-[var(--color-lime)] bg-[rgba(201,249,90,0.12)] text-[var(--color-lime)]'
                              : 'border-[var(--color-line)] text-[var(--color-muted)] hover:border-[rgba(201,249,90,0.4)] hover:text-[var(--color-lime)]'
                            : active
                              ? 'border-[var(--color-coral)] bg-[rgba(255,107,87,0.12)] text-[var(--color-coral)]'
                              : 'border-[var(--color-line)] text-[var(--color-muted)] hover:border-[rgba(255,107,87,0.4)] hover:text-[var(--color-coral)]',
                        )}
                        aria-pressed={active}
                      >
                        {active ? <Check size={14} /> : null}
                        {side}
                        {market ? (
                          <span className="font-mono text-[10px] opacity-60">
                            {side === 'YES'
                              ? `${(market.probabilityBps / 100).toFixed(0)}%`
                              : `${((10_000 - market.probabilityBps) / 100).toFixed(0)}%`}
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </Panel>
            );
          })}
        </div>

        {/* ticket summary */}
        <div className="lg:sticky lg:top-24 lg:self-start">
          <Panel className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-[var(--color-line)] px-5 py-3">
              <span className="ps-eyebrow">Your ticket</span>
              <StatusPill status="OPEN" live />
            </div>
            <div className="p-5">
              <div className="ps-eyebrow mb-1">Entry</div>
              <div className="ps-num text-[2rem] leading-none">{formatUsdc(pool.entryFee)}</div>
              <div className="mt-1 text-[11px] text-[var(--color-muted)]">
                one payment · one ticket
              </div>

              <div className="mt-4 space-y-1">
                {pool.legs.map((leg, index) => (
                  <div key={leg.marketId} className="flex items-center gap-2 text-[11px]">
                    <span className="ps-num w-4 text-[var(--color-muted)]">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[var(--color-muted)]">
                      {leg.question}
                    </span>
                    <span
                      className={cn(
                        'ps-num w-8 text-right',
                        normalizedPicks[index] === 'YES'
                          ? 'text-[var(--color-lime)]'
                          : normalizedPicks[index] === 'NO'
                            ? 'text-[var(--color-coral)]'
                            : 'text-[var(--color-muted)]',
                      )}
                    >
                      {normalizedPicks[index] ?? '—'}
                    </span>
                  </div>
                ))}
              </div>

              <div className="my-3 h-px bg-[var(--color-line)]" />

              <div className="flex items-center justify-between text-[12px]">
                <span className="text-[var(--color-muted)]">Net if you win alone</span>
                <span className="ps-num text-[var(--color-lime)]">
                  {formatUsdc(
                    netAfterFee(view.balance + pool.entryFee, feeBps),
                  )}
                </span>
              </div>
              <div className="mt-1 flex items-center justify-between text-[12px]">
                <span className="text-[var(--color-muted)]">Tickets in</span>
                <span className="ps-num">
                  {view.filled}/{pool.maxParticipants}
                </span>
              </div>
              <p className="mt-2 text-[10px] leading-relaxed text-[var(--color-muted)]">
                Winners receive {100 - feeBps / 100}% of the pot. A {feeBps / 100}% success fee is
                split between the host and PoolShare. If nobody wins, there is no fee and every
                entry is refunded in full.
              </p>

              {!address ? (
                <div className="mt-4">
                  <ConnectButton />
                </div>
              ) : (
                <Button
                  variant="lime"
                  block
                  className="mt-4"
                  disabled={!complete}
                  onClick={() => setReviewOpen(true)}
                >
                  Review ticket <ArrowRight size={15} />
                </Button>
              )}

              <div className="mt-3 flex items-center gap-2 text-[10px] text-[var(--color-muted)]">
                <WalletAvatar address={address ?? 'demo'} size={16} />
                <span className="ps-num">{address ? `${address.slice(0, 4)}…${address.slice(-4)}` : 'No wallet'}</span>
                {demo ? <span className="ps-chip">demo</span> : null}
              </div>
            </div>
          </Panel>

          <Panel className="mt-3 p-4">
            <div className="flex items-start gap-2 text-[11px] leading-relaxed text-[var(--color-muted)]">
              <Lock size={13} className="mt-0.5 shrink-0 text-[var(--color-muted)]" />
              A ticket is immutable once submitted. One ticket per wallet. If any leg is wrong, the
              ticket is out of the money.
            </div>
            <div className="mt-3 flex items-start gap-2 border-t border-[var(--color-line)] pt-3 text-[11px] leading-relaxed text-[var(--color-muted)]">
              <Info size={13} className="mt-0.5 shrink-0 text-[var(--color-amber)]" />
              {view.pool.escrow === 'demo'
                ? 'Demo escrow: confirming simulates the entry locally and does not move funds.'
                : 'Your wallet will sign the USDC transfer and the join_pool transaction. The ticket is immutable after it lands.'}
            </div>
          </Panel>
        </div>
      </div>

      <Modal
        open={reviewOpen}
        onClose={() => setReviewOpen(false)}
        title="Confirm your ticket"
        footer={
          <div className="flex items-center justify-between gap-3">
            <Button variant="ghost" onClick={() => setReviewOpen(false)} disabled={submitting}>
              Back
            </Button>
            <Button variant="lime" onClick={submit} loading={submitting}>
              Lock it in · {formatUsdc(pool.entryFee)}
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          {pool.legs.map((leg, index) => (
            <div key={leg.marketId} className="flex items-center gap-3">
              <span className="ps-num w-5 text-[10px] text-[var(--color-muted)]">
                {String(index + 1).padStart(2, '0')}
              </span>
              <span className="min-w-0 flex-1 truncate text-[12px]">{leg.question}</span>
              <span
                className={cn(
                  'ps-chip',
                  normalizedPicks[index] === 'YES'
                    ? 'border-[rgba(201,249,90,0.4)] text-[var(--color-lime)]'
                    : 'border-[rgba(255,107,87,0.4)] text-[var(--color-coral)]',
                )}
              >
                {normalizedPicks[index]}
              </span>
            </div>
          ))}
          <div className="rounded-lg border border-[rgba(255,180,67,0.25)] bg-[rgba(255,180,67,0.05)] px-3 py-2.5 text-[11px] leading-relaxed text-[#ffd79a]/85">
            This cannot be edited after it lands. If any single leg is wrong, the ticket wins nothing.
          </div>
        </div>
      </Modal>
    </div>
  );
}

