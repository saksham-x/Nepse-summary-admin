import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { NavLink } from 'react-router';
import { cn } from '@/lib/cn';

const tabClass = (selected: boolean) =>
  cn(
    'inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-accent',
    selected ? 'border-accent text-ink-1' : 'border-transparent text-ink-2 hover:border-line hover:text-ink-1',
  );

export function TabCount({ n, tone }: { n: number | undefined; tone?: 'warning' }) {
  if (!n) return null;
  return <span className={cn('tabular rounded-full px-1.5 text-[11px]', tone === 'warning' ? 'bg-warning font-semibold text-black' : 'bg-surface-2 font-normal text-ink-3')}>{n}</span>;
}

export interface TabItem<T extends string> {
  value: T;
  label: ReactNode;
  count?: number;
  tone?: 'warning';
}

export function Tabs<T extends string>({ label, tabs, value, onChange, actions, children }: { label: string; tabs: readonly TabItem<T>[]; value: T; onChange: (v: T) => void; actions?: ReactNode; children: ReactNode }) {
  const id = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const current = Math.max(0, tabs.findIndex((t) => t.value === value));
  const onKeyDown = (e: KeyboardEvent) => {
    const last = tabs.length - 1;
    const next = e.key === 'ArrowRight' ? (current === last ? 0 : current + 1) : e.key === 'ArrowLeft' ? (current === 0 ? last : current - 1) : e.key === 'Home' ? 0 : e.key === 'End' ? last : null;
    if (next === null) return;
    e.preventDefault();
    onChange(tabs[next]!.value);
    refs.current[next]?.focus();
  };
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-2 border-b border-line">
        <div role="tablist" aria-label={label} className="-mb-px flex gap-1 overflow-x-auto" onKeyDown={onKeyDown}>
          {tabs.map((t, i) => (
            <button
              key={t.value}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`${id}-${t.value}`}
              aria-selected={i === current}
              aria-controls={`${id}-panel`}
              tabIndex={i === current ? 0 : -1}
              onClick={() => onChange(t.value)}
              className={tabClass(i === current)}
            >
              {t.label}
              <TabCount n={t.count} tone={t.tone} />
            </button>
          ))}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2 pb-1.5">{actions}</div>}
      </div>
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${tabs[current]?.value}`} className="pt-4">
        {children}
      </div>
    </div>
  );
}

export interface NavTabItem {
  to: string;
  label: ReactNode;
  end?: boolean;
  count?: number;
  tone?: 'warning';
}

export function NavTabs({ label, items }: { label: string; items: readonly NavTabItem[] }) {
  return (
    <nav aria-label={label} className="border-b border-line">
      <ul className="-mb-px flex gap-1 overflow-x-auto">
        {items.map((t) => (
          <li key={t.to}>
            <NavLink to={t.to} end={t.end} className={({ isActive }) => tabClass(isActive)}>
              {t.label}
              <TabCount n={t.count} tone={t.tone} />
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
