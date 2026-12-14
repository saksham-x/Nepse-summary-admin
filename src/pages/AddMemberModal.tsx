import { useEffect, useState, type FormEvent } from 'react';
import { Button, Field, FormError, Input, PasswordInput, Select } from '@/components/ui/Form';
import { Modal } from '@/components/ui/kit';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { EmptyState } from '@/components/ui/States';
import { useAdminAction } from '@/features/api';
import { GROUP_ROLE_LABEL, PERM, useAddGroupMember, useCan, useGroupCandidates } from '@/features/console';
import { cn } from '@/lib/cn';
import type { MemberRole } from '@/types';
import { RoleChip } from './console/shared';

type Mode = 'existing' | 'new' | 'invite';
const ROLES: MemberRole[] = ['MEMBER', 'LEADER', 'ADMIN'];

function RolePicker({ value, onChange }: { value: MemberRole; onChange: (r: MemberRole) => void }) {
  return (
    <Field label="Role in this group">
      <Select value={value} onChange={(e) => onChange(e.target.value as MemberRole)}>
        {ROLES.map((r) => <option key={r} value={r}>{GROUP_ROLE_LABEL[r]}</option>)}
      </Select>
    </Field>
  );
}

function Actions({ onClose, busy, disabled, label }: { onClose: () => void; busy: boolean; disabled?: boolean; label: string }) {
  return (
    <div className="flex justify-end gap-2">
      <Button variant="secondary" onClick={onClose}>Cancel</Button>
      <Button type="submit" busy={busy} disabled={disabled}>{label}</Button>
    </div>
  );
}

function ExistingUser({ portfolioId, canSetRoles, onClose, onDone }: { portfolioId: number; canSetRoles: boolean; onClose: () => void; onDone: (msg: string) => void }) {
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [picked, setPicked] = useState<number | null>(null);
  const [role, setRole] = useState<MemberRole>('MEMBER');
  const q = useGroupCandidates(portfolioId, debounced, true);
  const add = useAddGroupMember(portfolioId);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 250);
    return () => clearTimeout(t);
  }, [search]);
  const chosen = q.data?.find((u) => u.id === picked);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!chosen) return;
    add.mutate({ path: '/members', body: { userId: chosen.id, role } }, { onSuccess: () => onDone(`${chosen.name} was added to the group.`) });
  };
  return (
    <form onSubmit={submit} className="space-y-4">
      <Input type="search" aria-label="Search users" placeholder="Search name, email or phone" value={search} onChange={(e) => setSearch(e.target.value)} autoFocus />
      <div role="radiogroup" aria-label="Users" className="max-h-72 overflow-y-auto rounded-lg border border-line">
        {q.isPending ? (
          <p className="px-3 py-6 text-center text-sm text-ink-3">Loading…</p>
        ) : !q.data?.length ? (
          <EmptyState title={debounced ? 'No active users match' : 'Everyone is already in this group'}>Create the account in the New user tab.</EmptyState>
        ) : (
          q.data.map((u) => (
            <label key={u.id} className={cn('flex cursor-pointer items-center gap-3 border-b border-line px-3 py-2 last:border-b-0', picked === u.id ? 'bg-accent/10' : 'hover:bg-surface-2')}>
              <input type="radio" name="candidate" className="accent-[var(--accent)]" checked={picked === u.id} onChange={() => setPicked(u.id)} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-ink-1">{u.name}</span>
                <span className="block truncate text-xs text-ink-3">{u.email}{u.phone ? ` · ${u.phone}` : ''}</span>
              </span>
              <RoleChip role={u.role} />
            </label>
          ))
        )}
      </div>
      {canSetRoles && <RolePicker value={role} onChange={setRole} />}
      <FormError error={q.error ?? add.error} />
      <Actions onClose={onClose} busy={add.isPending} disabled={!chosen} label={chosen ? `Add ${chosen.name}` : 'Add to group'} />
    </form>
  );
}

function NewUser({ portfolioId, direct, canSetRoles, onClose, onDone }: { portfolioId: number; direct: boolean; canSetRoles: boolean; onClose: () => void; onDone: (msg: string) => void }) {
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', role: 'MEMBER' as MemberRole });
  const add = useAddGroupMember(portfolioId);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    add.mutate(
      { path: '/members/new', body: { name: form.name, email: form.email, phone: form.phone || null, password: form.password, role: direct ? form.role : 'MEMBER' } },
      {
        onSuccess: (res) =>
          onDone(res.data.status === 'added' ? `${form.name} was created and added to the group.` : `${form.name} is waiting for an admin to approve the account. They join the group as soon as it's approved.`),
      },
    );
  };
  return (
    <form onSubmit={submit} className="space-y-4">
      {!direct && <p className="rounded-md border border-warning/50 bg-warning/10 px-3 py-2 text-sm text-ink-1">An admin approves the account first. They get the User role and join this group as an investor once approved.</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required maxLength={120} autoFocus /></Field>
        <Field label="Email"><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required maxLength={255} autoComplete="off" /></Field>
        <Field label="Phone (optional)"><Input type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} maxLength={30} /></Field>
        <Field label="Password" hint="At least 8 characters. Share it with them so they can log in.">
          <PasswordInput value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} minLength={8} maxLength={200} required autoComplete="new-password" />
        </Field>
        {direct && canSetRoles && <RolePicker value={form.role} onChange={(role) => setForm({ ...form, role })} />}
      </div>
      <FormError error={add.error} />
      <Actions onClose={onClose} busy={add.isPending} label={direct ? 'Create and add' : 'Send for approval'} />
    </form>
  );
}

function InviteByEmail({ portfolioId, canSetRoles, onClose, onDone }: { portfolioId: number; canSetRoles: boolean; onClose: () => void; onDone: (msg: string) => void }) {
  const [invite, setInvite] = useState({ email: '', role: 'MEMBER' as MemberRole });
  const act = useAdminAction(portfolioId);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    act.mutate({ method: 'POST', path: '/invitations', body: invite }, { onSuccess: () => onDone(`Invitation emailed to ${invite.email}.`) });
  };
  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Email" hint="They accept the invitation from the member site.">
        <Input type="email" value={invite.email} onChange={(e) => setInvite({ ...invite, email: e.target.value })} required autoFocus />
      </Field>
      {canSetRoles && <RolePicker value={invite.role} onChange={(role) => setInvite({ ...invite, role })} />}
      <FormError error={act.error} />
      <Actions onClose={onClose} busy={act.isPending} label="Send invitation" />
    </form>
  );
}

export function AddMemberModal({ open, onClose, onDone, portfolioId, isManager, canSetRoles }: { open: boolean; onClose: () => void; onDone: (msg: string) => void; portfolioId: number; isManager: boolean; canSetRoles: boolean }) {
  const can = useCan();
  const direct = can(PERM.GROUPS_ADD_MEMBERS);
  const modes: { value: Mode; label: string }[] = [
    ...(direct ? [{ value: 'existing' as const, label: 'Existing user' }] : []),
    { value: 'new', label: 'New user' },
    ...(isManager ? [{ value: 'invite' as const, label: 'Invite by email' }] : []),
  ];
  const [mode, setMode] = useState<Mode>(modes[0]!.value);
  const [key, setKey] = useState(0);
  useEffect(() => {
    if (open) {
      setMode(modes[0]!.value);
      setKey((k) => k + 1);
    }
  }, [open]);
  const done = (msg: string) => {
    onDone(msg);
    onClose();
  };
  const props = { portfolioId, canSetRoles, onClose, onDone: done };
  return (
    <Modal open={open} onClose={onClose} title="Add member" wide>
      <div className="space-y-4" key={key}>
        {modes.length > 1 && <SegmentedControl<Mode> label="How to add" value={mode} onChange={setMode} options={modes} />}
        {mode === 'existing' && <ExistingUser {...props} />}
        {mode === 'new' && <NewUser {...props} direct={direct} />}
        {mode === 'invite' && <InviteByEmail {...props} />}
      </div>
    </Modal>
  );
}
