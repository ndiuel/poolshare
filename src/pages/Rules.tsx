import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, Check, Info, ShieldCheck, X } from 'lucide-react';
import { Eyebrow, Panel, SectionHeading, Steps } from '@/components/ui';
import { CLUSTER, NETWORK_LABEL, POOLSHARE_PROGRAM_ID, explorerAddress } from '@/state/settings';

export function Rules() {
  return (
    <div className="mx-auto max-w-3xl">
      <Eyebrow className="mb-3">The rules</Eyebrow>
      <h1 className="ps-display text-[clamp(2.2rem,5vw,3.2rem)]">
        Plain language.
        <br />
        <span className="ps-serif-accent text-[var(--color-lime)]">No small print.</span>
      </h1>
      <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-[var(--color-muted)]">
        PoolShare is a prediction contest with a shared pot. You do not buy a position and you do
        not trade against anyone. Entries and refunds carry no fee; a success fee is charged only
        when someone wins. Here is exactly how the money moves.
      </p>

      <section className="mt-12">
        <SectionHeading kicker="01 · Lifecycle" title="One direction only" />
        <Panel className="p-5">
          <Steps
            direction="row"
            items={[
              { title: 'Open', markdown: 'Entries accepted until the deadline or the cap.' },
              { title: 'Locked', markdown: 'No new tickets, no edits. Picks are frozen.' },
              { title: 'Resolving', markdown: 'Market outcomes are recorded one leg at a time.' },
              { title: 'Settled', markdown: 'Winners claim, or everyone refunds if nobody is perfect.' },
            ]}
          />
          <p className="mt-5 text-[12px] leading-relaxed text-[var(--color-muted)]">
            A pool can also move to <strong className="text-[#ff9d90]">Cancelled</strong> before it
            locks, or if a market never resolves and a 30-day grace period expires. Terminal states
            never reopen. The status you see is derived from the clock and the number of resolved
            legs, not trusted from a mutable field.
          </p>
        </Panel>
      </section>

      <section id="settlement" className="mt-12 scroll-mt-24">
        <SectionHeading kicker="02 · Settlement" title="Equal split, exact arithmetic" />

        <div className="grid gap-3 sm:grid-cols-2">
          <Panel className="p-5">
            <div className="flex items-center gap-2 text-[var(--color-lime)]">
              <Check size={15} />
              <span className="text-sm font-semibold">If winners exist</span>
            </div>
            <div className="mt-3 whitespace-pre-line rounded-lg border border-[var(--color-line)] bg-black/30 px-3 py-2.5 font-mono text-[12px]">
              {'fee = gross × 5%\npayout = (gross − fee) ÷ winners'}
            </div>
            <p className="mt-3 text-[13px] leading-relaxed text-[var(--color-muted)]">
              Every perfect ticket gets the same net amount. The 5% success fee is split between
              the host and PoolShare. A ticket that called an unlikely combination is worth exactly
              as much as one that called the favourites. No odds, no multipliers.
            </p>
          </Panel>

          <Panel className="p-5">
            <div className="flex items-center gap-2 text-[#ff9d90]">
              <X size={15} />
              <span className="text-sm font-semibold">If nobody is perfect</span>
            </div>
            <div className="mt-3 rounded-lg border border-[var(--color-line)] bg-black/30 px-3 py-2.5 font-mono text-[12px]">
              refund = entry_fee
            </div>
            <p className="mt-3 text-[13px] leading-relaxed text-[var(--color-muted)]">
              Every ticket is refunded in full. No success fee is taken, the platform and the host
              keep nothing, and no funds are stranded in the vault.
            </p>
          </Panel>
        </div>

        <Panel className="mt-3 p-5">
          <div className="flex items-start gap-3">
            <Info size={16} className="mt-0.5 shrink-0 text-[var(--color-sky)]" />
            <div>
              <div className="text-sm font-semibold">Rounding, explicitly</div>
              <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--color-muted)]">
                Money is integer base units (6 decimals for USDC). Division can leave a remainder of
                a few micro-units; the final claimer sweeps it, so the sum of all payouts equals the
                vault exactly. No floating point ever touches a balance.
              </p>
            </div>
          </div>
        </Panel>
      </section>

      <section id="fees" className="mt-12 scroll-mt-24">
        <SectionHeading kicker="03 · Fees & hosts" title="Only winners pay. The host shares." />

        <div className="grid gap-3 sm:grid-cols-2">
          <Panel className="p-5">
            <div className="text-sm font-semibold">Success fee</div>
            <div className="mt-3 rounded-lg border border-[var(--color-line)] bg-black/30 px-3 py-2.5 font-mono text-[12px]">
              5% of winnings · 50% host / 50% platform
            </div>
            <p className="mt-3 text-[13px] leading-relaxed text-[var(--color-muted)]">
              Charged at claim on the winner&apos;s gross payout. If nobody is perfect, the fee is
              zero and every entry is refunded in full. There is no fee on entry, on losing tickets,
              or on refunds.
            </p>
          </Panel>

          <Panel className="p-5">
            <div className="text-sm font-semibold">Host pass</div>
            <div className="mt-3 rounded-lg border border-[var(--color-line)] bg-black/30 px-3 py-2.5 font-mono text-[12px]">
              20 USDC · lifetime · unlimited pools
            </div>
            <p className="mt-3 text-[13px] leading-relaxed text-[var(--color-muted)]">
              Hosts choose the markets, set the terms and promote the pool. They earn half of the
              success fee. Hosts cannot enter their own pools, so hosting and playing stay separate.
            </p>
          </Panel>
        </div>

        <Panel className="mt-3 p-5">
          <div className="flex items-start gap-3">
            <Info size={16} className="mt-0.5 shrink-0 text-[var(--color-sky)]" />
            <div>
              <div className="text-sm font-semibold">Set on-chain, frozen per pool</div>
              <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--color-muted)]">
                The program admin can change the success fee, the split, the pass price, the
                treasury, pause new pools, or rotate the admin at any time. Each pool snapshots its
                fee terms and treasury at creation, so a later config change never touches a pool
                that already has entries. Outcomes are read from PREDICT and cannot be set by the
                admin.
              </p>
            </div>
          </div>
        </Panel>
      </section>

      <section id="trust" className="mt-12 scroll-mt-24">
        <SectionHeading kicker="04 · Trust" title="What is actually verified" />

        <Panel className="p-5">
          <div className="flex items-center gap-2 text-[var(--color-lime)]">
            <ShieldCheck size={16} />
            <span className="text-sm font-semibold">Outcomes come from the venue, not from us</span>
          </div>
          <ul className="mt-3 space-y-2.5 text-[13px] leading-relaxed text-[var(--color-muted)]">
            <li className="flex gap-2">
              <span className="mt-1.5 size-1 shrink-0 rounded-full bg-[var(--color-lime)]" />
              The escrow program reads the market account directly and checks the program owner,
              market id, resolved flag and winning side. A frontend or administrator cannot submit a
              result.
            </li>
            <li className="flex gap-2">
              <span className="mt-1.5 size-1 shrink-0 rounded-full bg-[var(--color-lime)]" />
              Winner calculation is a separate, deterministic step over frozen tickets. It never
              trusts a caller-supplied winner count.
            </li>
            <li className="flex gap-2">
              <span className="mt-1.5 size-1 shrink-0 rounded-full bg-[var(--color-amber)]" />
              Pool creation rejects a market that the pool creator is allowed to resolve, so a creator
              cannot rig their own pool.
            </li>
          </ul>
        </Panel>

        <div className="mt-3 rounded-xl border border-[rgba(255,180,67,0.25)] bg-[rgba(255,180,67,0.05)] p-5">
          <div className="flex items-start gap-3">
            <AlertTriangle size={16} className="mt-0.5 shrink-0 text-[var(--color-amber)]" />
            <div>
              <div className="text-sm font-semibold text-[#ffd79a]">The honest limitation</div>
              <p className="mt-1.5 text-[13px] leading-relaxed text-[#ffd79a]/80">
                PREDICT resolves its markets with a single authority key. PoolShare inherits that
                assumption: we verify the on-chain result, but we cannot prove the result was fair.
                We also do not claim the escrow program is audited. It is hackathon software on{' '}
                {NETWORK_LABEL.toLowerCase()}, and the code is open.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="mt-12">
        <SectionHeading kicker="05 · Boundaries" title="What PoolShare is not" />
        <div className="grid gap-2 sm:grid-cols-2">
          {[
            'Not a shared trading position — every ticket is individual',
            'Not odds-based — every winner gets the same share',
            'No leverage, no margin, no liquidation',
            'No fee on entries or refunds; a disclosed success fee on winnings',
            'No ticket edits after submission',
            'No second ticket per wallet, and hosts cannot enter their own pool',
          ].map((item) => (
            <div
              key={item}
              className="flex items-start gap-2 rounded-lg border border-[var(--color-line)] bg-white/[0.02] px-3.5 py-3 text-[12px] text-[var(--color-muted)]"
            >
              <Check size={13} className="mt-0.5 shrink-0 text-[var(--color-lime)]" />
              {item}
            </div>
          ))}
        </div>
      </section>

      <section className="mt-12">
        <SectionHeading kicker={`On ${NETWORK_LABEL.toLowerCase()}`} title="The escrow is deployed" />
        <Panel className="p-5">
          <div className="space-y-3 text-[12px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[var(--color-muted)]">Program</span>
              <a
                className="ps-num text-[var(--color-lime)] underline decoration-[rgba(201,249,90,0.4)] underline-offset-4"
                href={explorerAddress(POOLSHARE_PROGRAM_ID)}
                target="_blank"
                rel="noreferrer"
              >
                {POOLSHARE_PROGRAM_ID}
              </a>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--color-muted)]">Live config</span>
              <span className="ps-num">5% success fee · 50/50 split · 20 USDC pass</span>
            </div>
            {CLUSTER === 'devnet' ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[var(--color-muted)]">E2E pool (create + join)</span>
                <a
                  className="ps-num text-[var(--color-lime)] underline decoration-[rgba(201,249,90,0.4)] underline-offset-4"
                  href={explorerAddress('3PXWYMptSUM2eaoaCAzqJec9appM3MJTUb8TPGLNfmhZ')}
                  target="_blank"
                  rel="noreferrer"
                >
                  3PXWYMpt…fNfmhZ
                </a>
              </div>
            ) : null}
          </div>
          <p className="mt-4 text-[11px] leading-relaxed text-[var(--color-muted)]">
            Live mode is wired to the deployed program: create, join, record, finalize and claim are
            signed transactions. Demo mode is a local simulation. The program has also been
            exercised with real <span className="font-mono">create_pool</span> and{' '}
            <span className="font-mono">join_pool</span> transactions.
          </p>
        </Panel>
      </section>

      <div className="mt-12 flex flex-wrap gap-3">
        <Link to="/pools" className="ps-btn ps-btn-primary ps-btn-lg">
          Browse pools <ArrowRight size={16} />
        </Link>
        <Link to="/create" className="ps-btn ps-btn-secondary ps-btn-lg">
          Create a pool
        </Link>
      </div>
    </div>
  );
}

