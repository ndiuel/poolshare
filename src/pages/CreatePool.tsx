import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useConnection } from '@solana/wallet-adapter-react';
import { PublicKey } from '@solana/web3.js';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Info,
  Lock,
  Plus,
  Search,
  Wallet,
  X,
} from 'lucide-react';
import { formatUsdc, formatUsdcCompact, parseUnits, validatePoolDraft, issuesByField } from '@/core';
import { selectableMarkets } from '@/data/selectors';
import type { MarketSummary } from '@/protocol/types';
import { useActiveWallet } from '@/wallet/useActiveWallet';
import { useDemoState, useLiveMarkets, useMarketMap } from '@/data/hooks';
import { usePoolActions } from '@/data/actions';
import { useCreatorPass, useOnChain, useProtocolConfig } from '@/data/chainHooks';
import { useSettings } from '@/state/settings';
import { ConnectButton } from '@/wallet/ConnectButton';
import { useNow, formatCountdown, formatDateTime, shortAddress } from '@/lib/time';
import { cn } from '@/lib/cn';
import { toast } from '@/lib/toast';
import {
  Button,
  Chip,
  Eyebrow,
  Field,
  Input,
  Panel,
  Skeleton,
  Spinner,
  StatusPill,
  Textarea,
  WalletAvatar,
} from '@/components/ui';
import { MarketCard } from '@/components/MarketCard';
import { MarketDetailsModal } from '@/components/MarketDetailsModal';
import { CategoryTag } from '@/components/LegRow';

const STEPS = ['Basics', 'Markets', 'Stakes', 'Timing', 'Review'];
const FEE_PRESETS = ['1', '5', '10', '25'];
const DEADLINE_PRESETS = [
  { label: '1 hour', seconds: 3_600 },
  { label: '6 hours', seconds: 6 * 3_600 },
  { label: '1 day', seconds: 86_400 },
  { label: '2 days', seconds: 2 * 86_400 },
];

function toLocalInput(ts: number): string {
  const date = new Date(ts * 1000);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function PreviewCard({
  name,
  description,
  entryFee,
  maxParticipants,
  deadline,
  views,
  now,
  successFeeBps,
}: {
  name: string;
  description: string;
  entryFee: bigint;
  maxParticipants: number;
  deadline: number;
  views: MarketSummary[];
  now: number;
  successFeeBps: number;
}) {
  return (
    <Panel className="overflow-hidden">
      <div className="border-b border-[var(--color-line)] px-5 py-3">
        <div className="flex items-center justify-between">
          <span className="ps-eyebrow">Live preview</span>
          <StatusPill status="OPEN" live />
        </div>
      </div>
      <div className="p-5">
        <h3 className="ps-display text-xl leading-tight">{name.trim() || 'Untitled pool'}</h3>
        <p className="mt-1.5 line-clamp-2 min-h-[34px] text-[12px] leading-relaxed text-[var(--color-muted)]">
          {description.trim() || 'Your description appears here, so people know what they are joining.'}
        </p>

        <div className="mt-5">
          <Eyebrow className="mb-1">Pot at full house</Eyebrow>
          <div className="ps-num text-[2rem] leading-none tracking-tight text-[var(--color-lime)]">
            {formatUsdcCompact(entryFee * BigInt(Math.max(0, maxParticipants)))}
          </div>
          <div className="mt-1 text-[11px] text-[var(--color-muted)]">
            {formatUsdc(entryFee)} × {maxParticipants} entries
          </div>
          <div className="mt-1 text-[11px] text-[var(--color-muted)]">
            winners receive {100 - successFeeBps / 100}% after the success fee
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 text-[12px]">
          <div className="rounded-lg border border-[var(--color-line)] bg-black/25 px-3 py-2">
            <div className="ps-eyebrow mb-1">Entry</div>
            <div className="ps-num">{formatUsdc(entryFee)}</div>
          </div>
          <div className="rounded-lg border border-[var(--color-line)] bg-black/25 px-3 py-2">
            <div className="ps-eyebrow mb-1">Closes in</div>
            <div className="ps-num">{formatCountdown(deadline, now)}</div>
          </div>
        </div>

        <div className="mt-4">
          <div className="ps-eyebrow mb-2">Legs ({views.length})</div>
          {views.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[var(--color-line-2)] px-3 py-5 text-center text-[11px] text-[var(--color-muted)]">
              Pick 2–8 markets to build the parlay
            </div>
          ) : (
            <div className="space-y-1.5">
              {views.slice(0, 5).map((market, index) => (
                <div key={market.id} className="flex items-center gap-2 text-[11px]">
                  <span className="ps-num text-[var(--color-muted)]">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{market.question}</span>
                </div>
              ))}
              {views.length > 5 ? (
                <div className="text-[11px] text-[var(--color-muted)]">+{views.length - 5} more</div>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </Panel>
  );
}

export function CreatePool() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const state = useDemoState();
  const markets = useMarketMap();
  const { address, connected } = useActiveWallet();
  const now = useNow(1000);
  const mode = useSettings((store) => store.mode);
  const setMode = useSettings((store) => store.setMode);
  const { connection } = useConnection();
  const { markets: liveMarkets, isLoading: liveLoading, error: liveError } = useLiveMarkets();
  const { create, purchasePass } = usePoolActions();
  const onChain = useOnChain();
  const { pass, isLoading: passLoading } = useCreatorPass(address, onChain);
  const hasPass = Boolean(pass && !pass.revoked);
  const protocol = useProtocolConfig(onChain);

  const [step, setStep] = useState(0);
  const [details, setDetails] = useState<MarketSummary | null>(null);
  const [name, setName] = useState(() => searchParams.get('name') ?? '');
  const [description, setDescription] = useState(
    () => searchParams.get('description') ?? '',
  );
  const [selected, setSelected] = useState<string[]>(() => {
    const preselect = searchParams.get('market');
    return preselect ? [preselect] : [];
  });
  const [entry, setEntry] = useState('5');
  const [maxParticipants, setMaxParticipants] = useState('20');
  const [deadline, setDeadline] = useState(() => Math.floor(Date.now() / 1000) + 86_400);
  const [query, setQuery] = useState('');
  const [acknowledged, setAcknowledged] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [buying, setBuying] = useState(false);

  const available = useMemo(
    () =>
      mode === 'live'
        ? liveMarkets.filter((market) => !address || market.authority !== address)
        : selectableMarkets(state, address, now),
    [mode, liveMarkets, state, address, now],
  );
  // Only the live venue can be loading; demo fixtures are synchronous.
  const marketsLoading = mode === 'live' && liveLoading;

  const chosen = selected
    .map((id) => markets.get(id))
    .filter((market): market is NonNullable<typeof market> => Boolean(market));

  const filtered = available.filter((market) => {
    const needle = query.trim().toLowerCase();
    if (!needle) return true;
    return (
      market.question.toLowerCase().includes(needle) ||
      market.category.toLowerCase().includes(needle)
    );
  });

  let entryFee = 0n;
  let entryError: string | undefined;
  try {
    entryFee = parseUnits(entry);
    if (entryFee <= 0n) entryError = 'Entry must be greater than zero';
  } catch (error) {
    entryError = error instanceof Error ? error.message : 'Enter a valid amount';
  }

  const participants = Number.parseInt(maxParticipants, 10);
  const participantsValid = Number.isFinite(participants) && participants >= 2 && participants <= 100;

  const draft = {
    name,
    description,
    creator: address ?? '',
    entryFee,
    maxParticipants: participantsValid ? participants : 0,
    entryDeadline: deadline,
    legs: chosen.map((market) => ({
      marketId: market.id,
      marketAddress: market.address,
      question: market.question,
      endTs: market.endTs,
      authority: market.authority,
    })),
  };

  const issues = validatePoolDraft(draft, now);
  const errors = issuesByField(issues);

  const earliestEnd = chosen.length > 0 ? Math.min(...chosen.map((market) => market.endTs)) : Infinity;

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [step]);

  const legHint =
    chosen.length < 2 || errors.legs
      ? errors.legs ?? 'Pick at least 2 markets to continue.'
      : null;

  useEffect(() => {
    if (chosen.length === 0) return;
    if (deadline > earliestEnd - 60) {
      setDeadline(Math.max(now + 300, earliestEnd - 3_600));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected.join('|')]);

  const stepValid = [
    name.trim().length >= 3 && name.length <= 64 && description.length <= 280,
    chosen.length >= 2 && chosen.length <= 8 && !errors.legs,
    !entryError && participantsValid,
    !errors.entryDeadline && deadline > now + 60,
    issues.length === 0 && acknowledged && Boolean(address),
  ][step];

  function toggleMarket(id: string) {
    setSelected((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id);
      if (current.length >= 8) {
        toast.error('A pool can contain at most 8 legs');
        return current;
      }
      return [...current, id];
    });
  }

  async function submit() {
    if (!address) {
      toast.error('Connect a wallet to create a pool');
      return;
    }
    if (onChain && !hasPass) {
      toast.error('A host pass is required to create a pool');
      return;
    }
    if (!stepValid) return;

    if (onChain) {
      if (address) {
        const balance = await connection
          .getBalance(new PublicKey(address))
          .catch(() => null);
        if (balance !== null && balance < 5_000_000) {
          toast.error(
            'This wallet has less than 0.005 devnet SOL. Switch Phantom to Devnet or fund it, then retry.',
          );
          return;
        }
      }
      try {
        const { fetchPredictMarket } = await import('@/protocol/predict');
        for (const market of chosen) {
          const live = await fetchPredictMarket(market.address).catch(() => null);
          if (live && (live.resolved || live.endTs <= now + 300)) {
            toast.error(
              `"${market.question}" is no longer open. Pick another market and retry.`,
            );
            return;
          }
        }
      } catch {
        // A read failure should not block the create attempt; the program will validate.
      }
    }

    setPublishing(true);
    const result = await create({
      name: name.trim(),
      description: description.trim(),
      creator: address,
      entryFee,
      maxParticipants: participants,
      entryDeadline: deadline,
      markets: chosen,
    });
    setPublishing(false);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    if (!result.poolId) {
      toast.error('Pool created but no address was returned');
      return;
    }
    toast.success(onChain ? 'Pool created on devnet' : 'Pool published');
    navigate(`/pools/${result.poolId}`);
  }

  async function buyPass() {
    setBuying(true);
    const result = await purchasePass();
    setBuying(false);
    if (result.ok) toast.success('Host pass active');
    else toast.error((result as { error: string }).error);
  }

  if (onChain && passLoading) {
    return (
      <div className="mx-auto max-w-xl">
        <Panel className="mt-10 flex flex-col items-center gap-3 p-8 text-center">
          <Spinner />
          <p className="text-sm text-[var(--color-muted)]">Checking host access…</p>
        </Panel>
      </div>
    );
  }

  if (onChain && (!address || !hasPass)) {
    return (
      <div className="mx-auto max-w-xl">
        <Link
          to="/pools"
          className="inline-flex items-center gap-1.5 text-[12px] text-[var(--color-muted)] transition hover:text-[var(--color-paper)]"
        >
          <ArrowLeft size={13} /> All pools
        </Link>

        <Panel className="mt-5 overflow-hidden">
          <div className="border-b border-[var(--color-line)] px-6 py-5">
            <Eyebrow>Host access</Eyebrow>
            <h1 className="ps-display mt-2 text-3xl">Become a host.</h1>
            <p className="mt-2 text-[13px] leading-relaxed text-[var(--color-muted)]">
              Hosts choose the markets and set the terms. They earn a share of the success fee and
              cannot enter their own pools.
            </p>
          </div>
          <div className="p-6">
            <div className="flex items-end justify-between gap-4">
              <div>
                <Eyebrow className="mb-1">Lifetime pass</Eyebrow>
                <div className="ps-num text-3xl leading-none text-[var(--color-lime)]">
                  {formatUsdc(protocol.creatorPassPrice)}
                </div>
              </div>
              <Chip>one-time</Chip>
            </div>

            <ul className="mt-5 space-y-2 text-[12px] leading-relaxed text-[var(--color-muted)]">
              <li className="flex gap-2">
                <Check size={13} className="mt-0.5 shrink-0 text-[var(--color-lime)]" />
                Create unlimited pools while the program is live.
              </li>
              <li className="flex gap-2">
                <Check size={13} className="mt-0.5 shrink-0 text-[var(--color-lime)]" />
                Earn {protocol.creatorShareBps / 100}% of the{' '}
                {protocol.successFeeBps / 100}% success fee on winning payouts.
              </li>
              <li className="flex gap-2">
                <Check size={13} className="mt-0.5 shrink-0 text-[var(--color-lime)]" />
                No fee on refunds. Hosts cannot enter their own pools.
              </li>
            </ul>

            {!address ? (
              <div className="mt-5">
                <ConnectButton />
              </div>
            ) : protocol.passPurchasesEnabled ? (
              <Button variant="lime" block className="mt-5" onClick={buyPass} loading={buying}>
                Buy host pass · {formatUsdc(protocol.creatorPassPrice)}
              </Button>
            ) : (
              <p className="mt-5 rounded-lg border border-[var(--color-line)] bg-black/25 px-3 py-2.5 text-[12px] text-[var(--color-muted)]">
                Host pass purchases are disabled. Ask the program admin to grant your wallet a pass.
              </p>
            )}

            <p className="mt-4 text-[11px] leading-relaxed text-[var(--color-muted)]">
              The pass is enforced on-chain: without an active pass, <span className="font-mono">create_pool</span>{' '}
              fails. The license is not refundable; the curator can revoke a pass for abuse.
            </p>
          </div>
        </Panel>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl">
      <div className="flex items-center gap-2 text-[12px] text-[var(--color-muted)]">
        <Link to="/pools" className="flex items-center gap-1.5 transition hover:text-[var(--color-paper)]">
          <ArrowLeft size={13} /> All pools
        </Link>
      </div>

      <div className="mt-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <Eyebrow className="mb-1">Create</Eyebrow>
          <h1 className="ps-display text-2xl">New pool</h1>
        </div>
        <div className="text-right text-[11px] text-[var(--color-muted)]">
          <div className="ps-eyebrow mb-1">Escrow</div>
          <span className="ps-chip">
            <span className={cn('ps-dot', onChain ? 'text-[var(--color-lime)]' : 'text-[var(--color-amber)]')} />
            {onChain ? 'Devnet escrow' : 'Demo simulation'}
          </span>
        </div>
      </div>

      {/* step rail */}
      <div className="mt-8 grid grid-cols-5 gap-1">
        {STEPS.map((label, index) => (
          <button
            key={label}
            type="button"
            onClick={() => {
              if (index < step) setStep(index);
            }}
            className={cn(
              'group relative border-t-2 pt-2.5 text-left transition',
              index === step
                ? 'border-[var(--color-lime)]'
                : index < step
                  ? 'border-[var(--color-line-2)]'
                  : 'border-[var(--color-line)]',
            )}
          >
            <div
              className={cn(
                'ps-num text-[10px]',
                index === step ? 'text-[var(--color-lime)]' : 'text-[var(--color-muted)]',
              )}
            >
              {String(index + 1).padStart(2, '0')}
            </div>
            <div
              className={cn(
                'truncate text-[11px] font-medium sm:text-[12px]',
                index === step ? 'text-[var(--color-paper)]' : 'text-[var(--color-muted)]',
              )}
            >
              {label}
            </div>
          </button>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <Panel className="min-w-0 p-5 sm:p-6">
          {step === 0 ? (
            <div className="space-y-5">
              <div>
                <h2 className="ps-display text-xl">Name the pool</h2>
              </div>
              <Field
                label="Pool name"
                htmlFor="pool-name"
                error={name.length > 0 && name.trim().length < 3 ? 'At least 3 characters' : undefined}
                hint={`${name.length}/64`}
              >
                <Input
                  id="pool-name"
                  value={name}
                  maxLength={64}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="The Christmas Crash"
                  invalid={name.trim().length > 0 && name.trim().length < 3}
                />
              </Field>
              <Field
                label="Description"
                htmlFor="pool-description"
                hint={`${description.length}/280 · what is the read?`}
              >
                <Textarea
                  id="pool-description"
                  value={description}
                  maxLength={280}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="Four calls that decide whether December ends with a bang."
                />
              </Field>
            </div>
          ) : null}

          {step === 1 ? (
            <div>
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="ps-display text-xl">Pick the legs</h2>
                </div>
                <span className="ps-chip ps-chip-strong">
                  {chosen.length} selected · 2–8 legs
                </span>
              </div>

              {legHint ? (
                <p className="mt-2 text-[12px] text-[#ffb0a6]">{legHint}</p>
              ) : null}

              <div className="relative mt-4">
                <Search
                  size={15}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-muted)]"
                />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search questions or categories"
                  className="ps-input h-[42px] py-0 pl-9 text-[13px]"
                  aria-label="Search markets"
                />
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-[var(--color-line)] bg-black/25 px-3 py-2 text-[11px]">
                <span
                  className={cn(
                    'ps-dot',
                    mode === 'live' ? 'ps-dot-live text-[var(--color-lime)]' : 'text-[var(--color-amber)]',
                  )}
                />
                <span className="font-mono uppercase tracking-wider text-[var(--color-muted)]">
                  {mode === 'live' ? 'Live PREDICT devnet' : 'Demo fixtures'}
                </span>
                <span className="text-[var(--color-muted)]">
                  {marketsLoading
                    ? 'loading markets…'
                    : mode === 'live'
                      ? `${liveMarkets.length} selectable markets`
                      : 'stable questions for the walkthrough'}
                </span>
                <button
                  type="button"
                  onClick={() => setMode(mode === 'live' ? 'demo' : 'live')}
                  className="ml-auto text-[11px] text-[var(--color-paper)] underline decoration-[var(--color-line-2)] underline-offset-4"
                >
                  Switch to {mode === 'live' ? 'demo' : 'live'}
                </button>
              </div>

              {mode === 'live' && liveError ? (
                <div className="mt-3 flex flex-wrap items-center gap-3 rounded-lg border border-[rgba(255,107,87,0.3)] bg-[rgba(255,107,87,0.06)] px-3 py-2.5 text-[11px] text-[#ffb0a6]">
                  Could not reach PREDICT devnet: {liveError.message.slice(0, 120)}
                  <button
                    type="button"
                    onClick={() => setMode('demo')}
                    className="ml-auto underline underline-offset-4"
                  >
                    Use demo fixtures
                  </button>
                </div>
              ) : null}

              {chosen.length > 0 ? (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {chosen.map((market, index) => (
                    <button
                      key={market.id}
                      type="button"
                      onClick={() => toggleMarket(market.id)}
                      className="flex max-w-full items-center gap-1.5 rounded-full border border-[rgba(201,249,90,0.35)] bg-[rgba(201,249,90,0.07)] px-2.5 py-1 text-[11px] text-[var(--color-lime)]"
                    >
                      <span className="ps-num opacity-70">{index + 1}</span>
                      <span className="max-w-[190px] truncate">{market.question}</span>
                      <X size={11} />
                    </button>
                  ))}
                </div>
              ) : null}

              <div className="mt-4 grid max-h-[560px] gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                {marketsLoading
                  ? Array.from({ length: 6 }).map((_, index) => (
                      <Skeleton key={index} className="h-44 w-full rounded-xl" />
                    ))
                  : filtered.map((market) => (
                      <div key={market.id} className="flex flex-col gap-0.5">
                        <MarketCard
                          market={market}
                          selected={selected.includes(market.id)}
                          disabledReason={
                            !selected.includes(market.id) && selected.length >= 8
                              ? 'Pool is full (8 legs)'
                              : market.endTs <= now + 300
                                ? 'Ends too soon to join'
                                : address && market.authority === address
                                  ? 'You resolve this market'
                                  : undefined
                          }
                          onToggle={() => toggleMarket(market.id)}
                        />
                        <button
                          type="button"
                          onClick={() => setDetails(market)}
                          className="self-end px-1 text-[11px] text-[var(--color-muted)] underline decoration-[var(--color-line-2)] underline-offset-4 transition hover:text-[var(--color-paper)]"
                        >
                          Details
                        </button>
                      </div>
                    ))}
              </div>
              {!marketsLoading && filtered.length === 0 ? (
                <p className="mt-6 text-center text-sm text-[var(--color-muted)]">
                  No markets match that search.
                </p>
              ) : null}
            </div>
          ) : null}

          {step === 2 ? (
            <div className="space-y-6">
              <div>
                <h2 className="ps-display text-xl">Set the stakes</h2>
              </div>

              <Field label="Entry fee (USDC)" htmlFor="entry-fee" error={entryError}>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-sm text-[var(--color-muted)]">
                    $
                  </span>
                  <Input
                    id="entry-fee"
                    value={entry}
                    inputMode="decimal"
                    onChange={(event) => setEntry(event.target.value)}
                    className="pl-7 text-lg"
                    invalid={Boolean(entryError)}
                  />
                </div>
              </Field>

              <div className="flex flex-wrap gap-1.5">
                {FEE_PRESETS.map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setEntry(value)}
                    className={cn(
                      'rounded-lg border px-3 py-1.5 font-mono text-[12px] transition',
                      entry === value
                        ? 'border-[var(--color-lime)] bg-[rgba(201,249,90,0.08)] text-[var(--color-lime)]'
                        : 'border-[var(--color-line)] text-[var(--color-muted)] hover:border-[var(--color-line-2)]',
                    )}
                  >
                    ${value}
                  </button>
                ))}
              </div>

              <Field
                label="Maximum participants"
                htmlFor="max-participants"
                hint="Between 2 and 100. The pool locks early if it fills."
                error={!participantsValid ? 'Enter a whole number between 2 and 100' : undefined}
              >
                <Input
                  id="max-participants"
                  value={maxParticipants}
                  inputMode="numeric"
                  onChange={(event) => setMaxParticipants(event.target.value.replace(/[^\d]/g, ''))}
                  invalid={!participantsValid}
                />
              </Field>

              <div className="rounded-xl border border-[var(--color-line)] bg-black/25 p-4">
                <div className="flex items-center justify-between text-[12px] text-[var(--color-muted)]">
                  <span>Pot at full house</span>
                  <span className="ps-num text-base text-[var(--color-lime)]">
                    {formatUsdc(entryFee * BigInt(participantsValid ? participants : 0))}
                  </span>
                </div>
                <p className="mt-2 text-[11px] leading-relaxed text-[var(--color-muted)]">
                  There is no platform fee. Every base unit of every entry goes into the pot.
                </p>
              </div>
            </div>
          ) : null}

          {step === 3 ? (
            <div className="space-y-6">
              <div>
                <h2 className="ps-display text-xl">When does it close?</h2>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {DEADLINE_PRESETS.map((preset) => {
                  const target = Math.min(now + preset.seconds, Number.isFinite(earliestEnd) ? earliestEnd - 3_600 : Infinity);
                  const active = Math.abs(deadline - target) < 120;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      disabled={!Number.isFinite(earliestEnd) || now + preset.seconds > earliestEnd - 60}
                      onClick={() => setDeadline(Math.max(now + 120, target))}
                      className={cn(
                        'rounded-lg border px-3 py-1.5 text-[12px] transition disabled:cursor-not-allowed disabled:opacity-35',
                        active
                          ? 'border-[var(--color-lime)] bg-[rgba(201,249,90,0.08)] text-[var(--color-lime)]'
                          : 'border-[var(--color-line)] text-[var(--color-muted)] hover:border-[var(--color-line-2)]',
                      )}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              <Field
                label="Exact closing time (your local time)"
                htmlFor="deadline"
                error={errors.entryDeadline}
                hint={
                  Number.isFinite(earliestEnd)
                    ? `Earliest leg ends ${formatDateTime(earliestEnd)}`
                    : 'Pick markets first to see the latest allowed close'
                }
              >
                <input
                  id="deadline"
                  type="datetime-local"
                  value={toLocalInput(deadline)}
                  onChange={(event) => {
                    const parsed = new Date(event.target.value).getTime();
                    if (Number.isFinite(parsed)) setDeadline(Math.floor(parsed / 1000));
                  }}
                  className="ps-input"
                />
              </Field>

              <div className="flex items-start gap-3 rounded-xl border border-[var(--color-line)] bg-black/25 p-4">
                <Lock size={15} className="mt-0.5 shrink-0 text-[var(--color-muted)]" />
                <p className="text-[12px] leading-relaxed text-[var(--color-muted)]">
                  At the deadline the pool moves to <strong className="text-[var(--color-paper)]">Locked</strong>.
                  Tickets become immutable and no new entries are accepted. Nothing can move it back.
                </p>
              </div>
            </div>
          ) : null}

          {step === 4 ? (
            <div className="space-y-5">
              <div>
                <h2 className="ps-display text-xl">Review and publish</h2>
              </div>

              <div className="rounded-xl border border-[var(--color-line)] bg-black/20 p-4">
                <div className="ps-eyebrow mb-1">Pool</div>
                <div className="ps-display text-lg">{name}</div>
                <p className="mt-1 text-[12px] leading-relaxed text-[var(--color-muted)]">
                  {description || 'No description'}
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2 text-[12px] sm:grid-cols-4">
                  <ReviewCell label="Entry" value={formatUsdc(entryFee)} />
                  <ReviewCell label="Cap" value={`${participants} tickets`} />
                  <ReviewCell label="Pot at cap" value={formatUsdc(entryFee * BigInt(participants))} />
                  <ReviewCell label="Closes" value={`${formatCountdown(deadline, now)}`} />
                </div>
              </div>

              <div>
                <div className="ps-eyebrow mb-2">Legs ({chosen.length})</div>
                <div className="divide-y divide-[var(--color-line)] rounded-xl border border-[var(--color-line)]">
                  {chosen.map((market, index) => (
                    <div key={market.id} className="flex items-center gap-3 px-4 py-3">
                      <span className="ps-num text-[11px] text-[var(--color-muted)]">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-[13px]">{market.question}</span>
                      <CategoryTag market={market} />
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-xl border border-[rgba(201,249,90,0.22)] bg-[rgba(201,249,90,0.04)] p-4">
                <Check size={15} className="mt-0.5 shrink-0 text-[var(--color-lime)]" />
                <div className="text-[12px] leading-relaxed text-[var(--color-muted)]">
                  <div className="font-semibold text-[var(--color-paper)]">Host pass · active</div>
                  You host this pool and cannot enter it. You earn{' '}
                  {protocol.creatorShareBps / 100}% of the{' '}
                  {protocol.successFeeBps / 100}% success fee on winning payouts. There is no fee
                  on refunds.
                </div>
              </div>

              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[var(--color-line)] bg-white/[0.02] p-4">
                <input
                  type="checkbox"
                  checked={acknowledged}
                  onChange={(event) => setAcknowledged(event.target.checked)}
                  className="mt-0.5 size-4 accent-[var(--color-lime)]"
                />
                <span className="text-[12px] leading-relaxed text-[var(--color-muted)]">
                  I understand that only tickets with <strong className="text-[var(--color-paper)]">every leg correct</strong> win,
                  that winners split the pot equally <strong className="text-[var(--color-paper)]">after a {protocol.successFeeBps / 100}% success fee</strong> split with the host,
                  and that if nobody is perfect every entry is refunded in full with no fee.
                </span>
              </label>

              <div className="flex items-start gap-3 rounded-xl border border-[rgba(255,180,67,0.25)] bg-[rgba(255,180,67,0.05)] p-4">
                <Info size={15} className="mt-0.5 shrink-0 text-[var(--color-amber)]" />
                <p className="text-[12px] leading-relaxed text-[#ffd79a]/85">
                  {onChain
                    ? 'Publishing signs a create_pool transaction against the deployed escrow program. The entry fee is paid by participants when they join, not now.'
                    : 'Demo escrow is active. Publishing creates a local pool with simulated funds; it does not send a transaction.'}
                </p>
              </div>
            </div>
          ) : null}

          <div className="mt-6 flex items-center justify-between gap-3 border-t border-[var(--color-line)] pt-5">
            <Button
              variant="ghost"
              onClick={() => setStep((value) => Math.max(0, value - 1))}
              disabled={step === 0}
            >
              <ArrowLeft size={14} /> Back
            </Button>

            {step < 4 ? (
              <Button
                variant="primary"
                onClick={() => setStep((value) => Math.min(4, value + 1))}
                disabled={!stepValid}
              >
                Continue <ArrowRight size={14} />
              </Button>
            ) : (
              <Button variant="lime" onClick={submit} disabled={!stepValid || publishing || (onChain && !hasPass)} loading={publishing}>
                Publish pool
              </Button>
            )}
          </div>
        </Panel>

        <div className="min-w-0 lg:sticky lg:top-24 lg:self-start">
          <PreviewCard
            name={name}
            description={description}
            entryFee={entryFee}
            maxParticipants={participantsValid ? participants : 0}
            deadline={deadline}
            views={chosen}
            now={now}
            successFeeBps={protocol.successFeeBps}
          />

          <Panel className="mt-3 p-4">
            <div className="flex items-center gap-2">
              <Wallet size={14} className="text-[var(--color-muted)]" />
              <span className="ps-eyebrow">Creator</span>
            </div>
            <div className="mt-2 flex items-center gap-2">
              {address ? (
                <>
                  <WalletAvatar address={address} size={22} />
                  <span className="ps-num text-[12px]">{shortAddress(address)}</span>
                  {connected ? (
                    <span className="ps-chip ps-status-open">wallet</span>
                  ) : (
                    <span className="ps-chip">demo</span>
                  )}
                </>
              ) : (
                <span className="text-[12px] text-[var(--color-muted)]">Connect a wallet</span>
              )}
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-[var(--color-muted)]">
              You may not include a market you are allowed to resolve. That rule protects everyone
              else in the pool.
            </p>
          </Panel>
        </div>
      </div>

      <MarketDetailsModal
        market={details}
        now={now}
        live={mode === 'live'}
        onClose={() => setDetails(null)}
        selected={details ? selected.includes(details.id) : false}
        onToggle={
          details
            ? () => {
                toggleMarket(details.id);
                setDetails(null);
              }
            : undefined
        }
      />
    </div>
  );
}

function ReviewCell({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="ps-eyebrow mb-0.5">{label}</div>
      <div className="ps-num text-[12px]">{value}</div>
    </div>
  );
}

