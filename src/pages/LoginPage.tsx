import { useState, type FormEvent } from 'react';
import { Navigate, useSearchParams } from 'react-router';
import { Card } from '@/components/ui/Card';
import { Button, Field, FormError, Input, PasswordInput } from '@/components/ui/Form';
import { config } from '@/config';
import { useLogin, useMe } from '@/features/api';

const safeNext = (next: string | null) => (next && next.startsWith('/') && !next.startsWith('//') ? next : '/');

export function LoginPage() {
  const me = useMe();
  const login = useLogin();
  const [params] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  if (me.data) return <Navigate to={safeNext(params.get('next'))} replace />;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    login.mutate({ email, password });
  };
  return (
    <div className="flex min-h-dvh items-center justify-center bg-surface-0 px-4">
      <div className="w-full max-w-sm">
        <div className="mb-5 flex items-center justify-center gap-2 font-semibold text-ink-1">
          <img src="/favicon.svg" alt="" className="size-7" /> Mero Investment Admin
        </div>
        <Card className="p-6">
          <form onSubmit={submit} className="space-y-4">
            <Field label="Email">
              <Input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
            </Field>
            <Field label="Password">
              <PasswordInput autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </Field>
            <FormError error={login.error} />
            <Button type="submit" className="w-full" busy={login.isPending}>Log in</Button>
          </form>
        </Card>
        <p className="mt-4 text-center text-sm text-ink-2">
          No account? <a href={`${config.memberAppUrl}/register`} className="text-accent underline">Sign up on the member site</a>
        </p>
      </div>
    </div>
  );
}
