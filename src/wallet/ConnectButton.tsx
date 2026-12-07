import { useState } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import { ChevronDown, ExternalLink, LogOut, Wallet } from 'lucide-react';
import { WalletAvatar, Button, Modal, CopyButton } from '@/components/ui';
import { shortAddress } from '@/lib/time';
import { toast } from '@/lib/toast';
import { useActiveWallet } from './useActiveWallet';
import { CLUSTER, NETWORK_LABEL, useSettings } from '@/state/settings';

export function ConnectButton() {
  const { connected, publicKey, wallets, select, connect, disconnect, connecting } = useWallet();
  const active = useActiveWallet();
  const mode = useSettings((state) => state.mode);
  const [open, setOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const isMobile =
    typeof window !== 'undefined' &&
    (window.matchMedia('(max-width: 767px)').matches ||
      (typeof navigator !== 'undefined' &&
        (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
          (navigator.maxTouchPoints > 1 && /Mac/i.test(navigator.userAgent)))));
  const anyWalletReady = wallets.some(
    (wallet) => wallet.readyState === 'Installed' || wallet.readyState === 'Loadable',
  );
  const phantomLink =
    typeof window !== 'undefined'
      ? `https://phantom.app/ul/browse/${encodeURIComponent(window.location.href)}?ref=${encodeURIComponent(window.location.origin)}`
      : 'https://phantom.app';

  if (connected && publicKey) {
    const address = publicKey.toBase58();
    return (
      <div className="relative">
        <button
          type="button"
          onClick={() => setMenuOpen((value) => !value)}
          className="ps-btn ps-btn-secondary ps-btn-sm pl-1.5"
          aria-expanded={menuOpen}
        >
          <WalletAvatar address={address} size={22} />
          <span className="ps-num text-xs">{shortAddress(address)}</span>
          <ChevronDown size={13} className="text-[var(--color-muted)]" />
        </button>

        {menuOpen ? (
          <>
            <button
              type="button"
              aria-label="Close menu"
              className="fixed inset-0 z-30 cursor-default"
              onClick={() => setMenuOpen(false)}
            />
            <div className="ps-panel absolute right-0 top-[calc(100%+8px)] z-40 w-64 p-2 ps-rise">
              <div className="flex items-center gap-2 px-2 py-2">
                <WalletAvatar address={address} size={30} />
                <div className="min-w-0">
                  <div className="text-xs text-[var(--color-muted)]">Connected</div>
                  <div className="ps-num truncate text-xs">{shortAddress(address, 6)}</div>
                </div>
              </div>
              <div className="px-1 pb-1">
                <CopyButton value={address} label="Copy address" />
              </div>
              <div className="my-1 h-px bg-[var(--color-line)]" />
              <div className="flex items-center justify-between px-2 py-1.5 text-xs text-[var(--color-muted)]">
                <span>Cluster</span>
                <span className="ps-chip">{NETWORK_LABEL}</span>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await disconnect();
                  setMenuOpen(false);
                  toast.info('Wallet disconnected');
                }}
                className="mt-1 flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm text-[#ff9d90] transition hover:bg-white/5"
              >
                <LogOut size={14} /> Disconnect
              </button>
            </div>
          </>
        ) : null}
      </div>
    );
  }

  return (
    <>
      <Button variant="primary" size="sm" onClick={() => setOpen(true)}>
        <Wallet size={14} />
        Connect
      </Button>

      <Modal open={open} onClose={() => setOpen(false)} title="Connect a wallet">
        <p className="mb-4 text-sm leading-relaxed text-[var(--color-muted)]">
          PoolShare runs on Solana {NETWORK_LABEL}. You need Phantom and a little{' '}
          {CLUSTER === 'mainnet-beta' ? 'SOL + USDC' : 'devnet SOL + devnet USDC'}.
        </p>

        {isMobile && !anyWalletReady ? (
          <a
            href={phantomLink}
            className="ps-btn ps-btn-primary ps-btn-block mb-4"
          >
            Open in Phantom <ExternalLink size={14} />
          </a>
        ) : null}
        {isMobile && !anyWalletReady ? (
          <p className="-mt-1 mb-4 text-[11px] leading-relaxed text-[var(--color-muted)]">
            Mobile wallets work inside the wallet's in-app browser. Open PoolShare in Phantom,
            then connect from there.
          </p>
        ) : null}

        <div className="flex flex-col gap-2">
          {wallets.map((wallet) => {
            const ready = wallet.readyState === 'Installed' || wallet.readyState === 'Loadable';
            const needsMobileLink = isMobile && !ready;
            return (
              <button
                key={wallet.adapter.name}
                type="button"
                disabled={connecting}
                onClick={async () => {
                  if (needsMobileLink) {
                    window.location.href = phantomLink;
                    return;
                  }
                  try {
                    select(wallet.adapter.name);
                    await connect();
                    setOpen(false);
                    toast.success(`Connected to ${wallet.adapter.name}`);
                  } catch (error) {
                    const message = error instanceof Error ? error.message : 'Connection failed';
                    toast.error(message.slice(0, 120));
                  }
                }}
                className="flex items-center gap-3 rounded-xl border border-[var(--color-line)] bg-white/[0.02] px-4 py-3 text-left transition hover:border-[var(--color-line-2)] hover:bg-white/[0.04]"
              >
                {wallet.adapter.icon ? (
                  <img src={wallet.adapter.icon} alt="" className="size-8 rounded-lg" />
                ) : (
                  <span className="grid size-8 place-items-center rounded-lg bg-white/5">
                    <Wallet size={16} />
                  </span>
                )}
                <span className="flex-1">
                  <span className="block text-sm font-semibold">{wallet.adapter.name}</span>
                  <span className="block text-xs text-[var(--color-muted)]">
                    {ready
                      ? 'Detected'
                      : needsMobileLink
                        ? 'Open inside the Phantom app'
                        : 'Not installed — install the extension'}
                  </span>
                </span>
                <span className="ps-chip">
                  {ready ? 'Connect' : needsMobileLink ? 'Open' : 'Install'}
                </span>
              </button>
            );
          })}
        </div>

        {mode === 'demo' ? (
          <>
            <div className="ps-divider-label my-4">or</div>
            <div className="rounded-xl border border-[var(--color-line)] bg-white/[0.02] p-4">
              <div className="flex items-center gap-2">
                <WalletAvatar address={active.address ?? 'demo'} size={26} />
                <div>
                  <div className="text-sm font-semibold">Use the demo wallet</div>
                  <div className="text-xs text-[var(--color-muted)]">
                    Simulated funds. No extension needed.
                  </div>
                </div>
              </div>
              <Button
                variant="secondary"
                size="sm"
                className="mt-3 w-full"
                onClick={() => {
                  setOpen(false);
                  toast.info('Browsing as the demo wallet');
                }}
              >
                Continue in demo mode
              </Button>
            </div>
          </>
        ) : null}

        <p className="mt-4 text-[11px] leading-relaxed text-[var(--color-muted)]">
          Never share a seed phrase. PoolShare only asks your wallet to sign transactions you can
          inspect first.
        </p>
      </Modal>
    </>
  );
}

export function ModePill() {
  const mode = useSettings((state) => state.mode);
  const setMode = useSettings((state) => state.setMode);

  return (
    <div className="flex items-center gap-1 rounded-full border border-[var(--color-line)] bg-black/30 p-0.5">
      {(['demo', 'live'] as const).map((value) => (
        <button
          key={value}
          type="button"
          onClick={() => {
            if (value === mode) return;
            setMode(value);
            toast.info(
              value === 'live'
                ? 'Live PREDICT markets on — pick real markets in Create'
                : 'Demo fixtures on',
            );
          }}
          className={
            mode === value
              ? 'rounded-full bg-white/10 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-[var(--color-paper)]'
              : 'rounded-full px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-[var(--color-muted)] transition hover:text-[var(--color-paper)]'
          }
        >
          {value === 'demo' ? 'Demo' : 'Live'}
        </button>
      ))}
    </div>
  );
}
