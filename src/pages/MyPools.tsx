import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, PlusCircle, Ticket as TicketIcon, Trophy, Wallet } from 'lucide-react';
import { formatUsdc, formatUsdcCompact } from '@/core';
import { usePoolViews } from '@/data/hooks';
import { myPools } from '@/data/selectors';
import { useDemoStore } from '@/data/demoState';
import { usePoolActions } from '@/data/actions';
import { useActiveWallet } from '@/wallet/useActiveWallet';
import { useSettings } from '@/state/settings';
import { cn } from '@/lib/cn';
import { toast } from '@/lib/toast';
import { Button, EmptyState, Eyebrow, Panel, SectionHeading, WalletAvatar } from '@/components/ui';
import { PoolCard } from '@/components/PoolCard';
import { TicketCard } from '@/components/TicketCard';
import { ConnectButton } from '@/wallet/ConnectButton';

type Tab = 'all' | 'joined' | 'created' | 'awaiting' | 'won' | 'claimable';

const TABS: { id: Tab; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'joined', label: 'Joined' },
  { id: 'created', label: 'Created' },
  { id: 'awaiting', label: 'Awaiting' },
  { id: 'won', label: 'Won' },
  { id: 'claimable', label: 'Claimable' },
];

export function MyPools() {
  const { views, now, wallet } = usePoolViews();
  const { address, demo } = useActiveWallet();
  const mode = useSettings((state) => state.mode);
  const { claim } = usePoolActions();
  const [tab, setTab] = useState<Tab>('all');

  if (!address) {
    return (
      <div className="mx-auto max-w-xl">
        <Panel className="p-8 text-center">
          <div className="mx-auto grid size-12 place-items-center rounded-full border border-[var(--color-line)] bg-white/[0.03] text-[var(--color-muted)]">
            <Wallet size={20} />
          </div>
          <h1 className="ps-display mt-4 text-2xl">Connect to see your pools.</h1>
          <p className="mx-auto mt-2 max-w-sm text-[13px] leading-relaxed text-[var(--color-muted)]">
            Your tickets live with your wallet. Connect Phantom, or switch to demo mode to explore
            with the demo identity.
          </p>
          <div className="mt-6 flex justify-center">
            <ConnectButton />
          </div>
        </Panel>
      </div>
    );
  }

  const mine = myPools(views, address);
  const claimableTotal = views.reduce((sum, view) => sum + (view.myPayout ?? 0n), 0n);
  const hostFees = views.reduce(
    (sum, view) =>
      view.pool.creator === address ? sum + (view.settlement?.creatorFee ?? 0n) : sum,
    0n,
  );

  const list =
    tab === 'all'
      ? views.filter(
          (view) => view.pool.creator === address || view.myTicket !== null,
        )
      : mine[tab];

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Eyebrow className="mb-2">Your record</Eyebrow>
          <h1 className="ps-display text-[clamp(2rem,4.6vw,3rem)]">
            My pools.
            <br />
            <span className="ps-serif-accent text-[var(--color-lime)]">Every ticket, accounted for.</span>
          </h1>
        </div>
        <Link to="/create">
          <Button variant="primary">
            <PlusCircle size={15} /> Create a pool
          </Button>
        </Link>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 text-[11px] text-[var(--color-muted)]">
        <WalletAvatar address={address} size={20} />
        <span className="ps-num">{address}</span>
        {demo ? <span className="ps-chip">demo identity</span> : <span className="ps-chip ps-status-open">wallet</span>}
        {mode === 'demo' ? <span className="ps-chip">simulated escrow</span> : null}
      </div>

      {/* stats */}
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <StatCard
          label="Claimable"
          value={formatUsdcCompact(claimableTotal)}
          tone="var(--color-lime)"
          hint={mine.claimable.length > 0 ? `${mine.claimable.length} pool${mine.claimable.length === 1 ? '' : 's'}` : 'nothing waiting'}
        />
        <StatCard label="Tickets" value={String(mine.joined.length)} hint="pools entered" />
        <StatCard label="Created" value={String(mine.created.length)} hint="pools you host" />
        <StatCard label="Host fees" value={formatUsdcCompact(hostFees)} hint="success fee share" />
        <StatCard label="Perfect wins" value={String(mine.won.length)} hint="all legs correct" />
      </div>

      {/* claimable */}
      {mine.claimable.length > 0 ? (
        <section className="mt-10">
          <SectionHeading
            kicker="Ready to claim"
            title="The pot is waiting"
            description="Settlement is final for these pools. Claim to move your share out of escrow."
          />
          <div className="grid gap-3 lg:grid-cols-2">
            {mine.claimable.map((view) => {
              if (!view.myTicket || !view.myPayout) return null;
              return (
                <div key={view.pool.id}>
                  <div className="mb-2 flex items-center justify-between">
                    <Link
                      to={`/pools/${view.pool.id}`}
                      className="text-[12px] font-medium transition hover:text-[var(--color-lime)]"
                    >
                      {view.pool.name}
                    </Link>
                    <span className="ps-num text-[11px] text-[var(--color-lime)]">
                      {formatUsdc(view.myPayout)}
                    </span>
                  </div>
                  <TicketCard
                    ticket={view.myTicket}
                    legs={view.pool.legs}
                    outcomes={view.outcomes}
                    status={view.status}
                    payout={view.myPayout}
                    claimable
                    poolId={view.pool.id}
                    refundMode={view.settlement?.mode === 'refund'}
                    onClaim={async () => {
                      if (!view.myPayout) return;
                      const result = await claim(view, view.myTicket!.id);
                      if (result.ok) toast.success(`Claimed ${formatUsdc(view.myPayout)}`);
                      else toast.error((result as { error: string }).error);
                    }}
                  />
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* list */}
      <section className="mt-10">
        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[var(--color-line)] bg-black/25 p-1">
          {TABS.map((item) => {
            const count = item.id === 'all' ? list.length : mine[item.id].length;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={cn(
                  'flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-medium transition',
                  tab === item.id
                    ? 'bg-white/[0.08] text-[var(--color-paper)]'
                    : 'text-[var(--color-muted)] hover:text-[var(--color-paper)]',
                )}
              >
                {item.label}
                <span className="ps-num text-[10px] opacity-60">{count}</span>
              </button>
            );
          })}
        </div>

        {list.length > 0 ? (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {list.map((view) => (
              <PoolCard key={view.pool.id} view={view} now={now} />
            ))}
          </div>
        ) : (
          <Panel className="mt-4">
            <EmptyState
              icon={<TicketIcon size={18} />}
              title={emptyTitle(tab)}
              description={emptyBody(tab)}
              action={
                <Link to={tab === 'created' ? '/create' : '/'}>
                  <Button variant="primary" size="sm">
                    {tab === 'created' ? 'Create a pool' : 'Find a pool'} <ArrowRight size={13} />
                  </Button>
                </Link>
              }
            />
          </Panel>
        )}
      </section>

      {mine.won.length > 0 ? (
        <div className="mt-8 flex items-center gap-3 rounded-xl border border-[rgba(201,249,90,0.25)] bg-[rgba(201,249,90,0.05)] px-5 py-4">
          <Trophy size={18} className="shrink-0 text-[var(--color-lime)]" />
          <p className="text-[13px] leading-relaxed text-[#dcff9a]">
            You have called {mine.won.length} pool{mine.won.length === 1 ? '' : 's'} perfectly. That
            is the whole game.
          </p>
        </div>
      ) : null}
    </div>
  );
}

function StatCard({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: string;
  hint: string;
  tone?: string;
}) {
  return (
    <Panel className="p-4">
      <div className="ps-eyebrow mb-1">{label}</div>
      <div
        className="ps-num text-[1.5rem] leading-none"
        style={tone ? { color: tone } : undefined}
      >
        {value}
      </div>
      <div className="mt-1 text-[10px] text-[var(--color-muted)]">{hint}</div>
    </Panel>
  );
}

function emptyTitle(tab: Tab): string {
  switch (tab) {
    case 'created':
      return 'You have not hosted a pool yet';
    case 'won':
      return 'No perfect tickets yet';
    case 'claimable':
      return 'Nothing to claim';
    case 'awaiting':
      return 'Nothing in flight';
    default:
      return 'No pools here yet';
  }
}

function emptyBody(tab: Tab): string {
  switch (tab) {
    case 'created':
      return 'Build a parlay from real markets and set your own terms. It takes about a minute.';
    case 'won':
      return 'Winning requires every leg to land. Browse the open pools and make your read.';
    case 'claimable':
      return 'When a pool settles with a perfect ticket — or refunds everyone — your share appears here.';
    case 'awaiting':
      return 'Pools you have entered that are still locked or resolving will show up here.';
    default:
      return 'Join a pool or create one. Your tickets and results live on this page.';
  }
}
