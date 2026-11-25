import { useEffect, useRef, type ReactNode } from 'react';
import { Skeleton } from './Spinner';
import { ErrorState } from './States';
import { StatusBadge, type Status } from './StatusBadge';
import { cn } from '@/lib/cn';
import { direction, formatPercent, formatRsSigned } from '@/lib/format';
import type { ContributionStatus, DepositStatus, ExitRequest } from '@/types';

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold text-ink-1">{title}</h1>
        {subtitle && <p className="mt-0.5 text-sm text-ink-2">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function StatTile({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: 'warning' | 'critical' }) {
  return (
    <div className={cn('min-w-0 rounded-lg border bg-surface-1 px-3 py-2.5', tone === 'critical' ? 'border-critical/50' : tone === 'warning' ? 'border-warning/60' : 'border-line')}>
      <p className="text-xs text-ink-3">{label}</p>
      <p className="tabular mt-0.5 truncate text-lg font-semibold text-ink-1">{value}</p>
      {sub && <div className="mt-0.5 text-xs text-ink-2">{sub}</div>}
    </div>
  );
}

export function PnL({ value, percent }: { value: number; percent?: number }) {
  const dir = direction(value);
  return (
    <span className="tabular inline-flex items-center gap-1">
      <span aria-hidden className={cn('text-[0.75em]', dir === 'up' ? 'text-good' : dir === 'down' ? 'text-critical' : 'text-ink-3')}>{dir === 'up' ? '▲' : dir === 'down' ? '▼' : '■'}</span>
      <span>{formatRsSigned(value)}</span>
      {percent !== undefined && <span className="text-ink-2">({formatPercent(percent)})</span>}
    </span>
  );
}

const CONTRIB: Record<ContributionStatus, [Status, string]> = {
  PAID: ['good', 'Paid'],
  PENDING: ['neutral', 'Pending'],
  DUE: ['warning', 'Due'],
  LATE: ['critical', 'Late'],
  NOT_REQUIRED: ['neutral', 'Not due'],
};
const DEPOSIT: Record<DepositStatus, [Status, string]> = { PENDING: ['warning', 'Pending'], APPROVED: ['good', 'Approved'], REJECTED: ['critical', 'Rejected'] };
const EXIT: Record<ExitRequest['status'], [Status, string]> = {
  REQUESTED: ['warning', 'Requested'],
  APPROVED: ['warning', 'Approved, unpaid'],
  PAID: ['good', 'Paid'],
  REJECTED: ['critical', 'Rejected'],
  CANCELLED: ['neutral', 'Cancelled'],
};

export const ContributionBadge = ({ status }: { status: ContributionStatus }) => <StatusBadge status={CONTRIB[status][0]}>{CONTRIB[status][1]}</StatusBadge>;
export const DepositBadge = ({ status }: { status: DepositStatus }) => <StatusBadge status={DEPOSIT[status][0]}>{DEPOSIT[status][1]}</StatusBadge>;
export const ExitBadge = ({ status }: { status: ExitRequest['status'] }) => <StatusBadge status={EXIT[status][0]}>{EXIT[status][1]}</StatusBadge>;
export const contributionLabel = (s: ContributionStatus) => CONTRIB[s][1];

const CELL: Record<ContributionStatus, { icon: string; cls: string }> = {
  PAID: { icon: '✓', cls: 'bg-good text-white' },
  PENDING: { icon: '…', cls: 'border border-line bg-surface-2 text-ink-1' },
  DUE: { icon: '!', cls: 'bg-warning text-black' },
  LATE: { icon: '✕', cls: 'bg-critical text-white' },
  NOT_REQUIRED: { icon: '–', cls: 'bg-surface-2 text-ink-3' },
};

/** Tracker cell: icon + colour, with the full status in the tooltip and for screen readers. */
export function StatusCell({ status, title }: { status: ContributionStatus; title: string }) {
  const c = CELL[status];
  return (
    <span title={title} className={cn('inline-flex size-6 items-center justify-center rounded text-[11px] font-semibold', c.cls)}>
      <span aria-hidden>{c.icon}</span>
      <span className="sr-only">{CONTRIB[status][1]}</span>
    </span>
  );
}

export function Table({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-max text-sm [&_td]:px-3 [&_td]:py-2 [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_th]:text-xs [&_th]:font-medium [&_th]:text-ink-3 [&_tbody_tr]:border-t [&_tbody_tr]:border-line">
        {children}
      </table>
    </div>
  );
}

/** Loading / error / data switch for a query. */
export function Q<T>({ q, children, height = 'h-48' }: { q: { isPending: boolean; error: unknown; data?: T; refetch: () => unknown }; children: (d: T) => ReactNode; height?: string }) {
  if (q.isPending) return <Skeleton className={height} />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  return <>{children(q.data as T)}</>;
}

/** Native <dialog> modal. */
export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} onClose={onClose} className={cn('m-auto max-h-[90dvh] rounded-xl border border-line bg-surface-1 p-0 text-ink-1 backdrop:bg-black/40', wide ? 'w-[min(94vw,720px)]' : 'w-[min(94vw,440px)]')}>
      {open && (
        <div className="p-5">
          <div className="mb-4 flex items-start justify-between gap-3">
            <h2 className="text-base font-semibold">{title}</h2>
            <button type="button" onClick={onClose} aria-label="Close" className="rounded px-1.5 text-ink-3 hover:bg-surface-2 hover:text-ink-1">✕</button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}
