import { useMemo } from 'react';
import { Download, Send, Share2 } from 'lucide-react';
import { Button, CopyButton, Modal } from '@/components/ui';
import { formatUsdc } from '@/core';
import type { PoolView } from '@/data/selectors';

export function SharePoolModal({
  view,
  open,
  onClose,
  shareUrl,
}: {
  view: PoolView;
  open: boolean;
  onClose: () => void;
  shareUrl: string;
}) {
  const text = useMemo(
    () =>
      `${view.pool.name} — ${formatUsdc(view.balance)} pot. Pick every leg, share the pool.`,
    [view.pool.name, view.balance],
  );
  const xUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(shareUrl)}`;
  const telegramUrl = `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(text)}`;

  function downloadCard() {
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 630;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#050916';
    ctx.fillRect(0, 0, 1200, 630);

    const glow = ctx.createRadialGradient(960, 80, 20, 960, 80, 420);
    glow.addColorStop(0, 'rgba(63,109,255,0.35)');
    glow.addColorStop(1, 'rgba(63,109,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 1200, 630);

    ctx.fillStyle = '#c9f95a';
    ctx.fillRect(72, 72, 54, 6);

    ctx.fillStyle = '#f4f7ff';
    ctx.font = '700 28px Sora, Segoe UI, sans-serif';
    ctx.fillText('POOLSHARE', 72, 140);

    ctx.fillStyle = '#8b97bd';
    ctx.font = '500 20px Sora, Segoe UI, sans-serif';
    ctx.fillText('Prediction pools on Solana', 72, 174);

    const name = view.pool.name;
    ctx.fillStyle = '#f4f7ff';
    ctx.font = '700 62px Saira, Segoe UI, sans-serif';
    const words = name.split(' ');
    let line = '';
    let y = 290;
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (ctx.measureText(candidate).width > 1040 && line) {
        ctx.fillText(line, 72, y);
        y += 68;
        line = word;
      } else {
        line = candidate;
      }
    }
    if (line) ctx.fillText(line, 72, y);

    ctx.fillStyle = '#c9f95a';
    ctx.font = '600 34px Overpass Mono, Consolas, monospace';
    ctx.fillText(`${formatUsdc(view.balance)} pot`, 72, 470);
    ctx.fillStyle = '#8b97bd';
    ctx.font = '500 22px Sora, Segoe UI, sans-serif';
    ctx.fillText(
      `${view.pool.legs.length} legs · ${view.filled}/${view.pool.maxParticipants} in · ${formatUsdc(view.pool.entryFee)} entry`,
      72,
      510,
    );

    ctx.fillStyle = '#8b97bd';
    ctx.font = '400 18px Overpass Mono, Consolas, monospace';
    ctx.fillText(shareUrl.replace(/^https?:\/\//, ''), 72, 574);

    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `poolshare-${view.pool.id}.png`;
      link.click();
      URL.revokeObjectURL(url);
    }, 'image/png');
  }

  async function nativeShare() {
    if (typeof navigator === 'undefined' || !navigator.share) return;
    try {
      await navigator.share({ title: view.pool.name, text, url: shareUrl });
    } catch {
      /* dismissed */
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Share this pool" width="max-w-xl">
      <div className="overflow-hidden rounded-2xl border border-[var(--color-line)] bg-[radial-gradient(120%_120%_at_80%_0%,rgba(63,109,255,0.28),rgba(5,9,22,0.9))] p-5">
        <div className="flex items-center gap-2">
          <span className="h-1.5 w-8 rounded-full bg-[var(--color-lime)]" />
          <span className="ps-display text-sm tracking-[-0.04em]">
            POOL<span className="text-[var(--color-lime)]">SHARE</span>
          </span>
        </div>
        <div className="ps-display mt-6 text-2xl leading-tight">{view.pool.name}</div>
        <div className="ps-num mt-4 text-3xl text-[var(--color-lime)]">
          {formatUsdc(view.balance)}
        </div>
        <div className="mt-1 text-[11px] text-[var(--color-muted)]">
          {view.pool.legs.length} legs · {view.filled}/{view.pool.maxParticipants} in ·{' '}
          {formatUsdc(view.pool.entryFee)} entry
        </div>
        <div className="mt-4 space-y-1.5 border-t border-[var(--color-line)] pt-3">
          {view.pool.legs.slice(0, 4).map((leg, index) => (
            <div key={leg.marketId} className="flex gap-2 text-[11px] text-[var(--color-muted)]">
              <span className="ps-num text-[var(--color-line-2)]">
                {String(index + 1).padStart(2, '0')}
              </span>
              <span className="line-clamp-1">{leg.question}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <a href={xUrl} target="_blank" rel="noreferrer" className="ps-btn ps-btn-secondary">
          <Share2 size={14} /> X
        </a>
        <a href={telegramUrl} target="_blank" rel="noreferrer" className="ps-btn ps-btn-secondary">
          <Send size={14} /> Telegram
        </a>
      </div>

      <div className="mt-2 grid grid-cols-2 gap-2">
        <Button variant="secondary" onClick={downloadCard}>
          <Download size={14} /> Download card
        </Button>
        <CopyButton value={shareUrl} label="Copy link" />
      </div>

      {typeof navigator !== 'undefined' &&
      typeof (navigator as Navigator & { share?: unknown }).share === 'function' ? (
        <Button variant="primary" block className="mt-2" onClick={nativeShare}>
          Share…
        </Button>
      ) : null}

      <p className="mt-3 text-[11px] leading-relaxed text-[var(--color-muted)]">
        The link carries your referral. The downloaded card is 1200×630 and ready for X or
        Telegram.
      </p>
    </Modal>
  );
}
