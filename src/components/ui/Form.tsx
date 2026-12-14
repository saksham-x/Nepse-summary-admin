import { useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { describeError } from '@/lib/error-messages';
import { cn } from '@/lib/cn';

const base = 'rounded-md border border-line bg-surface-1 px-2.5 py-1.5 text-sm text-ink-1 placeholder:text-ink-3 focus:border-accent focus:outline-none disabled:opacity-60';
const control = (className?: string) => cn(/(^|\s)w-/.test(className ?? '') ? '' : 'w-full', base, className);

export function Field({ label, hint, children, className }: { label: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={cn('block space-y-1', className)}>
      <span className="text-xs font-medium text-ink-2">{label}</span>
      {children}
      {hint && <span className="block text-[11px] text-ink-3">{hint}</span>}
    </label>
  );
}

export const Input = ({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) => <input {...props} className={control(className)} />;
export function PasswordInput({ className, visible, onVisibleChange, ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & { visible?: boolean; onVisibleChange?: (v: boolean) => void }) {
  const [own, setOwn] = useState(false);
  const shown = visible ?? own;
  const toggle = () => (onVisibleChange ? onVisibleChange(!shown) : setOwn(!shown));
  return (
    <div className={cn('relative', /(^|\s)w-/.test(className ?? '') ? '' : 'w-full')}>
      <input {...props} type={shown ? 'text' : 'password'} className={cn('w-full pr-9', base, className)} />
      <button
        type="button"
        onClick={toggle}
        aria-label={shown ? 'Hide password' : 'Show password'}
        aria-pressed={shown}
        title={shown ? 'Hide password' : 'Show password'}
        className="absolute inset-y-0 right-0 grid w-9 place-items-center rounded-r-md text-ink-3 hover:text-ink-1 focus-visible:text-ink-1 focus-visible:outline-none"
      >
        <svg aria-hidden viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
          <circle cx="12" cy="12" r="3" />
          {shown && <path d="M3 3l18 18" />}
        </svg>
      </button>
    </div>
  );
}

export const Select = ({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) => <select {...props} className={control(className)} />;
export const Textarea = ({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea {...props} className={control(cn('min-h-20', className))} />;

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost';
const VARIANT: Record<Variant, string> = {
  primary: 'bg-accent text-accent-ink hover:opacity-90',
  secondary: 'border border-line bg-surface-1 text-ink-1 hover:bg-surface-2',
  danger: 'border border-critical text-critical hover:bg-critical hover:text-white',
  ghost: 'text-ink-2 hover:text-ink-1 hover:bg-surface-2',
};

export function Button({ variant = 'primary', busy, className, children, disabled, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; busy?: boolean }) {
  return (
    <button
      type="button"
      {...props}
      disabled={disabled || busy}
      className={cn('inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50', VARIANT[variant], className)}
    >
      {busy && <span aria-hidden className="size-3 animate-spin rounded-full border-2 border-current border-t-transparent" />}
      {children}
    </button>
  );
}

export function FormError({ error }: { error: unknown }) {
  if (!error) return null;
  const { title, description } = describeError(error);
  return (
    <p role="alert" className="rounded-md border border-critical/40 bg-critical/10 px-3 py-2 text-sm text-ink-1">
      <span className="font-semibold">{title}.</span> {description}
    </p>
  );
}

export function Notice({ children, tone = 'good' }: { children: ReactNode; tone?: 'good' | 'warning' }) {
  return (
    <p role="status" className={cn('rounded-md border px-3 py-2 text-sm text-ink-1', tone === 'good' ? 'border-good/40 bg-good/10' : 'border-warning/50 bg-warning/10')}>
      {children}
    </p>
  );
}
