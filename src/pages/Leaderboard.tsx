import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Crown, Trophy } from 'lucide-react';
import { usePoolViews } from '@/data/hooks';
import { useSettings } from '@/state/settings';
import { formatUsdc } from '@/core';
import { shortAddress } from '@/lib/time';
import { Button, Chip, EmptyState, Eyebrow, Panel } from '@/components/ui';
import type { PoolView } from '@/data/selectors';

type Tab = 'hosts' | 'winners';

interface HostRow {
  wallet: string;
  pools: number;
  entries: number;
  pot: bigint;
  earned: bigint;
}

interface WinnerRow {
  wallet: string;
  wins: number;
  claimed: number;
  earned: bigint;
}

export function Leaderboard() {
  const { views, loading } = usePoolViews();
  const mode = useSettings((state) => state.mode);
  const [tab, setTab] = useState<Tab>('hosts');

  const hosts = useMemo(() => {
    const map = new Map<string, HostRow>();
    for (const view of views) {
      const current = map.get(view.pool.creator) ?? {
        wallet: view.pool.creator,
        pools: 0,
        entries: 0,
        pot: 0n,
        earned: 0n,
      };
      current.pools += 1;
      current.entries += view.filled;
      current.pot += view.balance;
      current.earned += view.settlement?.creatorFee ?? 0n;
      map.set(current.wallet, current);
    }
    return [...map.values()].sort((a, b) => Number(b.earned - a.earned) || b.pools - a.pools);
  }, [views]);

  const winners = useMemo(() => {
    const map = new Map<string, WinnerRow>();
    for (const view of views) {
      const payout = view.settlement?.basePayout ?? 0n;
      for (const ticket of view.tickets) {
        const perfect =
          ticket.isWinner ??
          (view.settlement?.mode === 'split' &&
            ticket.picks.every((pick, index) => pick === view.outcomes[index]));
        if (!perfect) continue;
        const current = map.get(ticket.wallet) ?? {
          wallet: ticket.wallet,
          wins: 0,
          claimed: 0,
          earned: 0n,
        };
        current.wins += 1;
        if (ticket.claimed) current.claimed += 1;
        current.earned += ticket.payout ?? payout;
        map.set(current.wallet, current);
      }
    }
    return [...map.values()].sort((a, b) => Number(b.earned - a.earned) || b.wins - a.wins);
  }, [views]);

  const rows = tab === 'hosts' ? hosts : winners;

  if (loading && views.length === 0) {
    return (
      <div className="mx-auto max-w-4xl">
        <Eyebrow className="mb-1">Leaderboard</Eyebrow>
        <h1 className="ps-display text-2xl">Hosts and winners</h1>
        <Panel className="mt-6 p-8 text-center text-sm text-[var(--color-muted)]">
          Loading results…
        </Panel>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Eyebrow className="mb-1">Leaderboard</Eyebrow>
          <h1 className="ps-display text-2xl">Hosts and winners</h1>
        </div>
        <Chip>{mode === 'live' ? 'On-chain devnet' : 'Demo fixtures'}</Chip>
      </div>

      <div className="mt-6 flex items-center gap-1 rounded-xl border border-[var(--color-line)] bg-black/25 p-1">
        <button
          type="button"
          onClick={() => setTab('hosts')}
          className={`flex-1 rounded-lg px-3 py-2 text-[12px] font-medium transition ${
            tab === 'hosts'
              ? 'bg-white/[0.08] text-[var(--color-paper)]'
              : 'text-[var(--color-muted)] hover:text-[var(--color-paper)]'
          }`}
        >
          <Crown size={13} className="mr-1.5 inline" /> Hosts
        </button>
        <button
          type="button"
          onClick={() => setTab('winners')}
          className={`flex-1 rounded-lg px-3 py-2 text-[12px] font-medium transition ${
            tab === 'winners'
              ? 'bg-white/[0.08] text-[var(--color-paper)]'
              : 'text-[var(--color-muted)] hover:text-[var(--color-paper)]'
          }`}
        >
          <Trophy size={13} className="mr-1.5 inline" /> Winners
        </button>
      </div>

      {rows.length === 0 ? (
        <Panel className="mt-4">
          <EmptyState
            icon={<Trophy size={18} />}
            title="No results yet"
            description="Hosts and perfect tickets appear here once pools settle."
            action={
              <Link to="/pools">
                <Button variant="secondary" size="sm">
                  Browse pools
                </Button>
              </Link>
            }
          />
        </Panel>
      ) : (
        <Panel className="mt-4 overflow-hidden">
          <div className="grid grid-cols-[32px_1fr_70px_90px] gap-3 border-b border-[var(--color-line)] px-4 py-2.5 font-mono text-[10px] uppercase tracking-wider text-[var(--color-muted)]">
            <span>#</span>
            <span>{tab === 'hosts' ? 'Host' : 'Wallet'}</span>
            <span className="text-right">{tab === 'hosts' ? 'Pools' : 'Wins'}</span>
            <span className="text-right">Earned</span>
          </div>
          <div className="divide-y divide-[var(--color-line)]">
            {rows.slice(0, 20).map((row, index) => (
              <div
                key={row.wallet}
                className="grid grid-cols-[32px_1fr_70px_90px] items-center gap-3 px-4 py-3"
              >
                <span className="ps-num text-[11px] text-[var(--color-muted)]">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span className="ps-num truncate text-[12px]">
                  {row.wallet === 'demo' ? 'demo wallet' : shortAddress(row.wallet, 5)}
                </span>
                <span className="ps-num text-right text-[12px]">
                  {tab === 'hosts' ? (row as HostRow).pools : (row as WinnerRow).wins}
                </span>
                <span className="ps-num text-right text-[12px] text-[var(--color-lime)]">
                  {formatUsdc(row.earned)}
                </span>
              </div>
            ))}
          </div>
        </Panel>
      )}

      <p className="mt-4 text-[11px] leading-relaxed text-[var(--color-muted)]">
        Host earnings are the creator share of the 5% success fee on settled pools. Winner earnings
        are the net payout per perfect ticket. Refunds pay no fee.
      </p>
    </div>
  );
}
