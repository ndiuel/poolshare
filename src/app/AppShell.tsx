import { useEffect } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Code2, Compass, PlusCircle, ScrollText, Ticket, Trophy } from 'lucide-react';
import { cn } from '@/lib/cn';
import { ConnectButton, ModePill } from '@/wallet/ConnectButton';
import { CLUSTER, HAS_CUSTOM_RPC, NETWORK_LABEL, POOLSHARE_PROGRAM_ID, explorerAddress, useSettings } from '@/state/settings';
import { useDemoStore } from '@/data/demoState';
import { toast } from '@/lib/toast';

function BrandMark({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <circle cx="16" cy="16" r="9.5" fill="none" stroke="var(--color-lime)" strokeWidth="2.4" />
      <circle cx="16" cy="16" r="3.2" fill="var(--color-lime)" />
      <circle cx="24" cy="8" r="2.4" fill="var(--color-coral)" />
    </svg>
  );
}

export function Brand({
  withWordmark = true,
  wordmarkClassName,
}: {
  withWordmark?: boolean;
  wordmarkClassName?: string;
}) {
  return (
    <Link to="/" className="flex items-center gap-2.5" aria-label="PoolShare home">
      <BrandMark />
      {withWordmark ? (
        <span className={cn('ps-display text-[17px] tracking-[-0.04em]', wordmarkClassName)}>
          POOL<span className="text-[var(--color-lime)]">SHARE</span>
        </span>
      ) : null}
    </Link>
  );
}

const NAV = [
  { to: '/pools', label: 'Pools', icon: Compass, end: false },
  { to: '/create', label: 'Create', icon: PlusCircle, end: false },
  { to: '/leaderboard', label: 'Leaders', icon: Trophy, end: false },
  { to: '/me', label: 'My pools', icon: Ticket, end: false },
];

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);
  return null;
}

function DemoBar() {
  const mode = useSettings((state) => state.mode);
  const reset = useDemoStore((state) => state.reset);

  if (mode === 'live') {
    return (
      <div className="border-b border-[rgba(89,210,255,0.18)] bg-[rgba(89,210,255,0.04)]">
        <div className="ps-container flex items-center gap-2 py-1.5 text-[11px] text-[var(--color-muted)]">
          <span className="ps-dot ps-dot-live text-[var(--color-sky)]" />
          <span className="font-mono uppercase tracking-wider text-[var(--color-sky)]">Live</span>
          {HAS_CUSTOM_RPC ? (
            <span className="hidden sm:inline-flex">
              <span className="ps-chip">OrbitFlare RPC</span>
            </span>
          ) : null}
          <span className="hidden sm:inline">
            PREDICT {NETWORK_LABEL} markets are live. Pools are on-chain; your wallet signs the
            entry and claim.
          </span>
          <span className="whitespace-nowrap sm:hidden">Devnet · on-chain</span>
          <Link
            to="/create"
            className="ml-auto shrink-0 underline decoration-[var(--color-line-2)] underline-offset-4 hover:text-[var(--color-paper)]"
          >
            Pick markets
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="border-b border-[rgba(201,249,90,0.16)] bg-[rgba(201,249,90,0.04)]">
      <div className="ps-container flex items-center gap-2 py-1.5 text-[11px] text-[var(--color-muted)]">
        <span className="ps-dot ps-dot-live text-[var(--color-lime)]" />
        <span className="font-mono uppercase tracking-wider text-[var(--color-lime)]">Demo</span>
        <span className="hidden sm:inline">
          Fixture markets and simulated escrow. Switch to Live for on-chain pools.
        </span>
        <span className="sm:hidden">Simulated escrow.</span>
        <button
          type="button"
          onClick={() => {
            reset();
            toast.info('Demo data reset');
          }}
          className="ml-auto shrink-0 underline decoration-[var(--color-line-2)] underline-offset-4 hover:text-[var(--color-paper)]"
        >
          Reset
        </button>
        <Link
          to="/rules"
          className="shrink-0 underline decoration-[var(--color-line-2)] underline-offset-4 hover:text-[var(--color-paper)]"
        >
          Rules
        </Link>
      </div>
    </div>
  );
}

function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-[var(--color-line)] bg-[rgba(5,9,22,0.86)] backdrop-blur-xl">
      <div className="ps-container flex h-16 items-center gap-3 sm:gap-6">
        <Brand wordmarkClassName="hidden sm:inline" />
        <nav className="hidden items-center gap-1 md:flex">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'rounded-lg px-3 py-2 text-[13px] font-medium transition',
                  isActive
                    ? 'bg-white/[0.06] text-[var(--color-paper)]'
                    : 'text-[var(--color-muted)] hover:bg-white/[0.03] hover:text-[var(--color-paper)]',
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <ModePill />
          <ConnectButton />
        </div>
      </div>
      <DemoBar />
    </header>
  );
}

function Footer() {
  return (
    <footer className="mt-16 border-t border-[var(--color-line)]">
      <div className="ps-container py-12 pb-28 md:pb-12">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <Brand />
            <p className="mt-3 max-w-xs text-[13px] leading-relaxed text-[var(--color-muted)]">
              Social prediction pools on Solana. Pick every outcome, get every leg right, and split
              the pool with the other perfect tickets.
            </p>
            <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--color-lime)]">
              No house. Only winners pay.
            </p>
          </div>

          <FooterColumn title="Product">
            <Link to="/pools">Discover pools</Link>
            <Link to="/leaderboard">Leaderboard</Link>
            <Link to="/create">Create a pool</Link>
            <Link to="/me">My pools</Link>
          </FooterColumn>

          <FooterColumn title="Understand">
            <Link to="/rules">How it works</Link>
            <Link to="/rules#settlement">Settlement rules</Link>
            <Link to="/rules#trust">Trust model</Link>
          </FooterColumn>

          <FooterColumn title="Built on">
            <a href="https://github.com/sparkfun-labs/pm-amm" target="_blank" rel="noreferrer">
              PREDICT pm-AMM
            </a>
            <a href="https://solana.com" target="_blank" rel="noreferrer">
              Solana {NETWORK_LABEL}
            </a>
            {POOLSHARE_PROGRAM_ID ? (
              <a
                href={explorerAddress(POOLSHARE_PROGRAM_ID)}
                target="_blank"
                rel="noreferrer"
              >
                Escrow program
              </a>
            ) : null}
            <a href="https://github.com" target="_blank" rel="noreferrer" className="flex items-center gap-1.5">
              <Code2 size={12} /> Source
            </a>
          </FooterColumn>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-line)] pt-5 text-[11px] text-[var(--color-muted)]">
          <span>Built during the Solana Perps &amp; Prediction Markets hackathon.</span>
          <span className="flex items-center gap-1.5">
            <ScrollText size={12} /> Experimental software. {CLUSTER === 'mainnet-beta' ? 'Mainnet beta.' : 'Devnet only.'}
          </span>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="ps-eyebrow mb-3">{title}</div>
      <div className="flex flex-col gap-2 text-[13px] text-[var(--color-muted)] [&_a]:transition hover:[&_a]:text-[var(--color-paper)]">
        {children}
      </div>
    </div>
  );
}

function MobileNav() {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--color-line)] bg-[rgba(5,9,22,0.94)] backdrop-blur-xl md:hidden">
      <div className="grid grid-cols-4">
        {NAV.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'flex flex-col items-center gap-1 py-2.5 text-[10px] font-medium',
                  isActive ? 'text-[var(--color-lime)]' : 'text-[var(--color-muted)]',
                )
              }
            >
              <Icon size={17} />
              {item.label}
            </NavLink>
          );
        })}
      </div>
      <div className="h-[env(safe-area-inset-bottom)]" />
    </nav>
  );
}

export function AppShell() {
  return (
    <div className="flex min-h-dvh flex-col">
      <ScrollToTop />
      <Header />
      <main className="ps-container flex-1 py-8 pb-28 md:py-12 md:pb-16">
        <Outlet />
      </main>
      <Footer />
      <MobileNav />
    </div>
  );
}
