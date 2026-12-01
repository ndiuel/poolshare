import { useEffect, useId, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Check, Copy, X } from 'lucide-react';
import { useState } from 'react';
import type { PoolStatus } from '@/core/types';
import { cn } from '@/lib/cn';
import { identiconFor } from '@/lib/identicon';
import { useToastStore } from '@/lib/toast';

/* ------------------------------------------------------------------ button */

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'lime';
type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  block?: boolean;
  loading?: boolean;
}

export function Button({
  variant = 'secondary',
  size = 'md',
  block,
  loading,
  className,
  children,
  disabled,
  ...rest
}: ButtonProps) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={cn(
        'ps-btn',
        `ps-btn-${variant}`,
        size === 'sm' && 'ps-btn-sm',
        size === 'lg' && 'ps-btn-lg',
        block && 'ps-btn-block',
        className,
      )}
    >
      {loading ? <Spinner /> : null}
      {children}
    </button>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'inline-block size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent opacity-80',
        className,
      )}
    />
  );
}

/* ------------------------------------------------------------------ surfaces */

export function Panel({
  children,
  className,
  hover,
  as: Tag = 'div',
}: {
  children: ReactNode;
  className?: string;
  hover?: boolean;
  as?: 'div' | 'section' | 'article';
}) {
  return (
    <Tag className={cn('ps-panel', hover && 'ps-panel-hover', className)}>{children}</Tag>
  );
}

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('ps-eyebrow', className)}>{children}</div>;
}

export function SectionHeading({
  kicker,
  title,
  description,
  action,
}: {
  kicker?: string;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-2xl">
        {kicker ? <Eyebrow className="mb-2">{kicker}</Eyebrow> : null}
        <h2 className="ps-display text-[clamp(1.6rem,3vw,2.2rem)]">{title}</h2>
        {description ? (
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-[var(--color-muted)]">
            {description}
          </p>
        ) : null}
      </div>
      {action}
    </div>
  );
}

/* ------------------------------------------------------------------ chips */

export function Chip({
  children,
  strong,
  className,
}: {
  children: ReactNode;
  strong?: boolean;
  className?: string;
}) {
  return <span className={cn('ps-chip', strong && 'ps-chip-strong', className)}>{children}</span>;
}

const STATUS_LABEL: Record<PoolStatus, string> = {
  OPEN: 'Open',
  LOCKED: 'Locked',
  RESOLVING: 'Resolving',
  SETTLED: 'Settled',
  CANCELLED: 'Cancelled',
};

export function StatusPill({
  status,
  className,
  live,
}: {
  status: PoolStatus;
  className?: string;
  live?: boolean;
}) {
  return (
    <span className={cn('ps-chip', `ps-status-${status.toLowerCase()}`, className)}>
      <span className={cn('ps-dot', status === 'OPEN' && live && 'ps-dot-live')} />
      {STATUS_LABEL[status]}
    </span>
  );
}

/* ------------------------------------------------------------------ probability */

export function ProbBar({
  bps,
  className,
  showLabels = true,
}: {
  bps: number;
  className?: string;
  showLabels?: boolean;
}) {
  const clamped = Math.max(0, Math.min(10_000, bps));
  return (
    <div className={className}>
      <div className="ps-prob-track">
        <div className="ps-prob-fill" style={{ width: `${clamped / 100}%` }} />
      </div>
      {showLabels ? (
        <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-[var(--color-muted)]">
          <span className="text-[var(--color-lime)]">YES {(clamped / 100).toFixed(1)}%</span>
          <span className="text-[var(--color-coral)]">
            NO {((10_000 - clamped) / 100).toFixed(1)}%
          </span>
        </div>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ forms */

export function Field({
  label,
  hint,
  error,
  children,
  htmlFor,
}: {
  label: string;
  hint?: ReactNode;
  error?: string;
  children: ReactNode;
  htmlFor?: string;
}) {
  return (
    <div>
      <label className="ps-label" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {error ? (
        <p className="mt-1.5 text-xs text-[#ff9d90]">{error}</p>
      ) : hint ? (
        <p className="mt-1.5 text-xs leading-relaxed text-[var(--color-muted)]">{hint}</p>
      ) : null}
    </div>
  );
}

export function Input({
  invalid,
  className,
  ...rest
}: React.InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  return <input {...rest} className={cn('ps-input', invalid && 'ps-input-error', className)} />;
}

export function Textarea({
  invalid,
  className,
  ...rest
}: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }) {
  return <textarea {...rest} className={cn('ps-textarea', invalid && 'ps-input-error', className)} />;
}

export function Select({
  className,
  children,
  ...rest
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select {...rest} className={cn('ps-select appearance-none pr-9', className)}>
      {children}
    </select>
  );
}

/* ------------------------------------------------------------------ feedback */

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('ps-skeleton', className)} />;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: ReactNode;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center px-6 py-14 text-center',
        className,
      )}
    >
      {icon ? (
        <div className="mb-4 grid size-12 place-items-center rounded-full border border-[var(--color-line)] bg-white/[0.03] text-[var(--color-muted)]">
          {icon}
        </div>
      ) : null}
      <h3 className="ps-display text-lg">{title}</h3>
      {description ? (
        <p className="mt-2 max-w-sm text-sm leading-relaxed text-[var(--color-muted)]">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

/* ------------------------------------------------------------------ modal */

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  width = 'max-w-lg',
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  width?: string;
}) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          'ps-panel w-full overflow-hidden rounded-t-2xl sm:rounded-[var(--radius-card)]',
          'ps-rise max-h-[92dvh] overflow-y-auto',
          width,
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[var(--color-line)] px-5 py-4">
          <h2 id={titleId} className="ps-display text-lg">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid size-8 place-items-center rounded-lg text-[var(--color-muted)] transition hover:bg-white/5 hover:text-[var(--color-paper)]"
          >
            <X size={16} />
          </button>
        </div>
        <div className="px-5 py-5">{children}</div>
        {footer ? (
          <div className="border-t border-[var(--color-line)] px-5 py-4">{footer}</div>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}

/* ------------------------------------------------------------------ toasts */

export function Toaster() {
  const toasts = useToastStore((state) => state.toasts);
  const dismiss = useToastStore((state) => state.dismiss);
  if (toasts.length === 0) return null;

  return createPortal(
    <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-[min(92vw,380px)] flex-col gap-2">
      {toasts.map((toast) => (
        <button
          key={toast.id}
          type="button"
          onClick={() => dismiss(toast.id)}
          className={cn(
            'pointer-events-auto flex items-start gap-2.5 rounded-xl border px-4 py-3 text-left text-sm shadow-2xl backdrop-blur',
            'ps-rise',
            toast.tone === 'success' && 'border-[rgba(201,249,90,0.35)] bg-[#101a12] text-[#dcff9a]',
            toast.tone === 'error' && 'border-[rgba(255,107,87,0.4)] bg-[#1e1010] text-[#ffb0a6]',
            toast.tone === 'info' && 'border-[var(--color-line-2)] bg-[#0d1531] text-[var(--color-paper)]',
          )}
        >
          <span className="mt-0.5 size-1.5 shrink-0 rounded-full bg-current" />
          <span className="leading-snug">{toast.message}</span>
        </button>
      ))}
    </div>,
    document.body,
  );
}

/* ------------------------------------------------------------------ identity */

export function WalletAvatar({
  address,
  size = 24,
  className,
}: {
  address: string;
  size?: number;
  className?: string;
}) {
  const { cells, hue, hue2 } = identiconFor(address);
  const fill = `hsl(${hue} 70% 55%)`;
  const background = `hsl(${hue2} 45% 16%)`;
  const pattern = [0, 1, 2, 3, 4].map((row) => {
    const left = [0, 1, 2].map((column) => cells[column * 5 + row] === true);
    return [...left, left[1], left[0]];
  });

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 5 5"
      className={cn('shrink-0 rounded-full', className)}
      aria-hidden
    >
      <rect width="5" height="5" fill={background} />
      {pattern.map((row, y) =>
        row.map((on, x) =>
          on ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={fill} /> : null,
        ),
      )}
    </svg>
  );
}

export function CopyButton({
  value,
  label = 'Copy',
  className,
}: {
  value: string;
  label?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={cn('ps-btn ps-btn-ghost ps-btn-sm', className)}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1400);
        } catch {
          /* clipboard unavailable */
        }
      }}
    >
      {copied ? <Check size={13} /> : <Copy size={13} />}
      {copied ? 'Copied' : label}
    </button>
  );
}

/* ------------------------------------------------------------------ progress */

export function ProgressBar({
  value,
  max = 100,
  className,
}: {
  value: number;
  max?: number;
  className?: string;
}) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div className={cn('h-1.5 overflow-hidden rounded-full bg-white/[0.07]', className)}>
      <div
        className="h-full rounded-full bg-[var(--color-sky)] transition-[width] duration-500"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ steps */

export function Steps({
  items,
  direction = 'row',
}: {
  items: { title: string; markdown?: ReactNode }[];
  direction?: 'row' | 'column';
}) {
  if (direction === 'column') {
    return (
      <div className="flex flex-col">
        {items.map((item, index) => (
          <div key={item.title} className="flex gap-3">
            <div className="flex flex-col items-center">
              <span className="ps-num grid size-7 shrink-0 place-items-center rounded-full border border-[var(--color-line-2)] bg-black/30 text-[11px] text-[var(--color-lime)]">
                {index + 1}
              </span>
              {index < items.length - 1 ? (
                <span className="my-1 w-px flex-1 bg-[var(--color-line)]" />
              ) : null}
            </div>
            <div className="pb-5">
              <div className="text-sm font-semibold">{item.title}</div>
              {item.markdown ? (
                <div className="mt-1 text-[12px] leading-relaxed text-[var(--color-muted)]">
                  {item.markdown}
                </div>
              ) : null}
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-flow-col sm:auto-cols-fr">
      {items.map((item, index) => (
        <div key={item.title} className="relative">
          <span className="ps-num grid size-7 place-items-center rounded-full border border-[var(--color-line-2)] bg-black/30 text-[11px] text-[var(--color-lime)]">
            {index + 1}
          </span>
          <div className="mt-2.5 text-sm font-semibold">{item.title}</div>
          {item.markdown ? (
            <div className="mt-1 text-[12px] leading-relaxed text-[var(--color-muted)]">
              {item.markdown}
            </div>
          ) : null}
          {index < items.length - 1 ? (
            <span className="absolute left-9 top-3.5 hidden h-px w-[calc(100%-2rem)] bg-[var(--color-line)] sm:block" />
          ) : null}
        </div>
      ))}
    </div>
  );
}
