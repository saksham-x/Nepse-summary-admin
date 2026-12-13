import { Fragment, type Key, type ReactNode } from 'react';
import { Button } from './Form';
import { Skeleton } from './Spinner';
import { EmptyState } from './States';
import { cn } from '@/lib/cn';

export type Column<T> = {
  key: string;
  header?: ReactNode;
  cell: (row: T, index: number) => ReactNode;
  align?: 'left' | 'center' | 'right';
  numeric?: boolean;
  meta?: boolean;
  wrap?: boolean;
  actions?: boolean;
  sticky?: boolean;
  hideBelow?: 'sm' | 'md' | 'lg';
  className?: string;
  hidden?: boolean;
};

type Props<T> = {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => Key;
  label?: string;
  rowClassName?: (row: T) => string | undefined;
  groupBy?: (row: T) => string;
  empty?: ReactNode;
  loading?: boolean;
  footer?: ReactNode;
};

const HIDE = { sm: 'hidden sm:table-cell', md: 'hidden md:table-cell', lg: 'hidden lg:table-cell' } as const;
const ALIGN = { left: 'text-left', center: 'text-center', right: 'text-right' } as const;

function alignOf<T>(c: Column<T>) {
  return ALIGN[c.align ?? (c.numeric || c.actions ? 'right' : 'left')];
}

function cellClass<T>(c: Column<T>) {
  return cn(
    'px-3 py-2.5 align-middle first:pl-4 last:pr-4',
    alignOf(c),
    c.wrap ? 'whitespace-normal' : 'whitespace-nowrap',
    c.numeric && 'tabular',
    c.meta && 'text-xs text-ink-2',
    c.actions && 'w-px',
    c.sticky && 'sticky left-0 z-10 bg-surface-1',
    c.hideBelow && HIDE[c.hideBelow],
    c.className,
  );
}

export function DataTable<T>({ columns: all, rows, rowKey, label, rowClassName, groupBy, empty, loading, footer }: Props<T>) {
  const columns = all.filter((c) => !c.hidden);
  if (loading) {
    return (
      <div className="space-y-2 p-4">
        {Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-8" />)}
      </div>
    );
  }
  if (rows.length === 0 && empty !== undefined) {
    return typeof empty === 'string' ? <EmptyState title={empty} /> : <>{empty}</>;
  }

  let lastGroup: string | undefined;
  return (
    <>
      <div className="overflow-x-auto first:rounded-t-xl last:rounded-b-xl">
        <table aria-label={label} className="w-full min-w-max border-collapse text-sm text-ink-1">
          <thead>
            <tr className="border-b border-line bg-surface-2/60">
              {columns.map((c) => (
                <th
                  key={c.key}
                  scope="col"
                  className={cn(
                    'px-3 py-2 text-[11px] font-medium tracking-wide whitespace-nowrap text-ink-3 uppercase first:pl-4 last:pr-4',
                    alignOf(c),
                    c.sticky && 'sticky left-0 z-10 bg-surface-2',
                    c.hideBelow && HIDE[c.hideBelow],
                  )}
                >
                  {c.header ?? <span className="sr-only">{c.key}</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => {
              const group = groupBy?.(row);
              const showGroup = group !== undefined && group !== lastGroup;
              lastGroup = group;
              return (
                <Fragment key={rowKey(row)}>
                  {showGroup && (
                    <tr className="border-t border-line bg-surface-2/40">
                      <th colSpan={columns.length} scope="colgroup" className="px-4 py-1.5 text-left text-[11px] font-semibold tracking-wide text-ink-3 uppercase">
                        {group}
                      </th>
                    </tr>
                  )}
                  <tr className={cn('border-t border-line transition-colors first:border-t-0 hover:bg-surface-2/40', rowClassName?.(row))}>
                    {columns.map((c) => (
                      <td key={c.key} className={cellClass(c)}>
                        {c.actions ? <div className="flex items-center justify-end gap-1">{c.cell(row, i)}</div> : c.cell(row, i)}
                      </td>
                    ))}
                  </tr>
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      {footer && <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-2.5 text-xs text-ink-3">{footer}</div>}
    </>
  );
}

export function CellMain({ children, sub, className }: { children: ReactNode; sub?: ReactNode; className?: string }) {
  return (
    <div className={cn('min-w-0', className)}>
      <div className="font-medium text-ink-1">{children}</div>
      {sub && <div className="mt-0.5 text-[11px] font-normal text-ink-3">{sub}</div>}
    </div>
  );
}

export function Pager({ info, hasPrev, hasNext, onPrev, onNext, prevLabel = 'Previous', nextLabel = 'Next' }: {
  info?: ReactNode;
  hasPrev: boolean;
  hasNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  prevLabel?: string;
  nextLabel?: string;
}) {
  return (
    <>
      <span>{info}</span>
      <span className="flex gap-2">
        <Button variant="secondary" disabled={!hasPrev} onClick={onPrev}>{prevLabel}</Button>
        <Button variant="secondary" disabled={!hasNext} onClick={onNext}>{nextLabel}</Button>
      </span>
    </>
  );
}
