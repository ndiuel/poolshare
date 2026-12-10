import { useState } from 'react';
import { Activity } from 'lucide-react';
import type { PoolView } from '@/data/selectors';
import { usePoolActions } from '@/data/actions';
import { toast } from '@/lib/toast';
import { Button, Panel } from '@/components/ui';

export function ChainControls({ view }: { view: PoolView }) {
  const { onChain, recordOutcome, finalize, lock } = usePoolActions();
  const [busy, setBusy] = useState<string | null>(null);

  if (!onChain || view.pool.escrow !== 'onchain') return null;

  const unresolved = view.pool.legs
    .map((leg, index) => ({ leg, index }))
    .filter(({ index }) => view.outcomes[index] === null);
  const allResolved = unresolved.length === 0;
  const finalized = view.tickets.filter((ticket) => ticket.finalized).length;
  const canLock =
    view.status === 'OPEN' &&
    (Date.now() / 1000 >= view.pool.entryDeadline ||
      view.filled >= view.pool.maxParticipants);

  async function run(
    key: string,
    action: () => Promise<{ ok: boolean; error?: string }>,
    success: string,
  ) {
    setBusy(key);
    const result = await action();
    setBusy(null);
    if (result.ok) toast.success(success);
    else toast.error(result.error ?? 'Transaction failed');
  }

  return (
    <Panel className="mt-4 p-5">
      <div className="ps-eyebrow flex items-center gap-1.5">
        <Activity size={11} /> On-chain resolution
      </div>
      <p className="mt-2 text-[11px] leading-relaxed text-[var(--color-muted)]">
        Outcomes are read from the PREDICT market account. Anyone can record and finalize; no
        administrator can type a result.
      </p>

      <div className="mt-4 space-y-2">
        {unresolved.map(({ leg, index }) => {
          const state = view.marketStates?.[index];
          return (
            <div key={leg.marketId} className="flex flex-wrap items-center gap-2">
              <span className="ps-num w-5 text-[10px] text-[var(--color-muted)]">
                {String(index + 1).padStart(2, '0')}
              </span>
              <span className="min-w-0 flex-1 truncate text-[11px]">{leg.question}</span>
              {state?.resolved ? (
                <Button
                  size="sm"
                  variant="secondary"
                  loading={busy === `leg-${index}`}
                  onClick={() =>
                    run(`leg-${index}`, () => recordOutcome(view, index), 'Outcome recorded')
                  }
                >
                  Record {state.winningSide === 1 ? 'YES' : 'NO'}
                </Button>
              ) : (
                <span className="ps-chip text-[10px]">awaiting venue</span>
              )}
            </div>
          );
        })}
        {unresolved.length === 0 ? (
          <div className="text-[11px] text-[var(--color-lime)]">All legs resolved.</div>
        ) : null}
      </div>

      {allResolved ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-line)] pt-3">
          <span className="text-[11px] text-[var(--color-muted)]">
            {view.filled === 0
              ? 'No tickets — finalize to settle the pool'
              : `${finalized}/${view.filled} tickets finalized`}
          </span>
          {view.status !== 'SETTLED' ? (
            <Button
              size="sm"
              variant="primary"
              loading={busy === 'finalize'}
              onClick={() => run('finalize', () => finalize(view), 'Tickets finalized')}
            >
              Finalize tickets
            </Button>
          ) : (
            <span className="ps-chip ps-status-open">Settled</span>
          )}
        </div>
      ) : null}

      {canLock ? (
        <Button
          size="sm"
          variant="secondary"
          className="mt-3"
          loading={busy === 'lock'}
          onClick={() => run('lock', () => lock(view), 'Pool locked')}
        >
          Lock pool
        </Button>
      ) : null}

      <p className="mt-3 text-[10px] leading-relaxed text-[var(--color-muted)]">
        This panel only sends permissionless record, finalize and lock transactions. It cannot
        change an outcome or move escrow principal.
      </p>
    </Panel>
  );
}
