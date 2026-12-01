import { Link } from 'react-router-dom';
import { Check, X } from 'lucide-react';
import { formatUsdc, type PoolStatus, type Side, type Ticket } from '@/core';
import type { PoolLeg } from '@/core';
import { cn } from '@/lib/cn';
import { formatDateTime } from '@/lib/time';
import { Button, Panel } from '@/components/ui';

export function TicketCard({
  ticket,
  legs,
  outcomes,
  status,
  payout,
  claimable,
  onClaim,
  poolId,
  compact,
  refundMode,
}: {
  ticket: Ticket;
  legs: PoolLeg[];
  outcomes: (Side | null)[];
  status: PoolStatus;
  payout: bigint | null;
  claimable: boolean;
  onClaim?: () => void;
  poolId: string;
  compact?: boolean;
  refundMode?: boolean;
}) {
  const settled = status === 'SETTLED' || status === 'CANCELLED';
  const correct = ticket.picks.filter((pick, index) => outcomeMatches(pick, outcomes[index])).length;
  const perfect = settled && correct === legs.length;

  return (
    <Panel className={cn('p-4', compact && 'p-3.5')}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="ps-eyebrow">
            Ticket · {formatUsdc(ticket.entryAmount)} entry
          </div>
          <div className="mt-1 text-[11px] text-[var(--color-muted)]">
            {formatDateTime(ticket.createdAt)} UTC
          </div>
        </div>
        {settled ? (
          <span
            className={cn(
              'ps-chip',
              status === 'CANCELLED' || refundMode
                ? 'ps-status-settled'
                : perfect
                  ? 'ps-status-open'
                  : 'ps-status-cancelled',
            )}
          >
            {status === 'CANCELLED' || refundMode
              ? 'Refund'
              : perfect
                ? 'Perfect'
                : `${correct}/${legs.length}`}
          </span>
        ) : (
          <span className="ps-chip ps-status-resolving">
            {correct}/{legs.length} alive
          </span>
        )}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {ticket.picks.map((pick, index) => {
          const outcome = outcomes[index] ?? null;
          const isCorrect = outcome !== null && pick === outcome;
          return (
            <div
              key={index}
              className={cn(
                'flex items-center justify-between rounded-lg border px-2.5 py-2 text-[11px]',
                outcome === null
                  ? 'border-[var(--color-line)] bg-black/20'
                  : isCorrect
                    ? 'border-[rgba(201,249,90,0.28)] bg-[rgba(201,249,90,0.06)]'
                    : 'border-[rgba(255,107,87,0.28)] bg-[rgba(255,107,87,0.06)]',
              )}
              title={legs[index]?.question}
            >
              <span className="ps-num text-[var(--color-muted)]">
                {String(index + 1).padStart(2, '0')}
              </span>
              <span
                className={cn(
                  'flex items-center gap-1 font-mono font-medium',
                  pick === 'YES' ? 'text-[var(--color-lime)]' : 'text-[var(--color-coral)]',
                )}
              >
                {pick}
                {outcome !== null ? (
                  <span className={isCorrect ? 'text-[var(--color-lime)]' : 'text-[#ff9d90]'}>
                    {isCorrect ? <Check size={10} /> : <X size={10} />}
                  </span>
                ) : null}
              </span>
            </div>
          );
        })}
      </div>

      <div className="mt-3 flex items-center justify-between gap-3 border-t border-[var(--color-line)] pt-3">
        <div className="text-[11px] text-[var(--color-muted)]">
          {ticket.claimed ? (
            <span className="text-[var(--color-lime)]">
              Claimed {formatUsdc(ticket.payout ?? 0n)}
            </span>
          ) : claimable && payout ? (
            <span>
              Claimable <span className="ps-num text-[var(--color-paper)]">{formatUsdc(payout)}</span>
            </span>
          ) : settled && payout === null ? (
            'Nothing to claim'
          ) : (
            'Awaiting final outcomes'
          )}
        </div>

        {claimable && onClaim ? (
          <Button size="sm" variant="lime" onClick={onClaim}>
            Claim
          </Button>
        ) : (
          <Link to={`/pools/${poolId}/results`} className="ps-btn ps-btn-ghost ps-btn-sm">
            Details
          </Link>
        )}
      </div>
    </Panel>
  );
}

function outcomeMatches(pick: Side, outcome: Side | null | undefined): boolean {
  return outcome !== null && outcome !== undefined && pick === outcome;
}
