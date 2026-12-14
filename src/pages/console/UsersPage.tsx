import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { Card } from '@/components/ui/Card';
import { DataTable, CellMain, Pager } from '@/components/ui/DataTable';
import { Button, Field, FormError, Input, PasswordInput, Select, Textarea } from '@/components/ui/Form';
import { Modal, Q } from '@/components/ui/kit';
import { EmptyState } from '@/components/ui/States';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { Tabs } from '@/components/ui/Tabs';
import { useMe } from '@/features/api';
import { GROUP_ROLE_LABEL, PERM, useAssignableRoles, useCan, useConsoleAction, useConsoleUser, useConsoleUsers, useRoles, type UserFilter } from '@/features/console';
import { formatDateNpt, formatInstantNpt } from '@/lib/format';
import type { ConsoleUser, UserStatus } from '@/types';
import { RoleChip, UserStatusBadge } from './shared';

export const STATUS_ORDER: UserStatus[] = ['PENDING', 'ACTIVE', 'SUSPENDED', 'REJECTED'];
export const STATUS_LABEL: Record<UserStatus, string> = { PENDING: 'Pending', ACTIVE: 'Active', SUSPENDED: 'Suspended', REJECTED: 'Rejected' };
const STATUSES = new Set<string>(STATUS_ORDER);

export const joinSummary = (u: ConsoleUser) =>
  u.joinRequests.length ? `Added by ${u.joinRequests[0]!.requestedBy ?? 'a manager'} to ${u.joinRequests.map((r) => r.portfolioName).join(', ')}` : undefined;

function ApproveModal({ user, open, onClose }: { user: ConsoleUser; open: boolean; onClose: () => void }) {
  const roles = useAssignableRoles();
  const act = useConsoleAction();
  const [roleId, setRoleId] = useState<number | ''>('');
  useEffect(() => {
    if (roleId === '' && roles.data) setRoleId(roles.data.find((r) => r.key === 'user')?.id ?? roles.data[0]?.id ?? '');
  }, [roles.data, roleId]);
  const chosen = roles.data?.find((r) => r.id === roleId);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    act.mutate({ method: 'POST', path: `/users/${user.id}/approve`, body: roleId ? { roleId } : {} }, { onSuccess: onClose });
  };
  return (
    <Modal open={open} onClose={onClose} title={`Approve ${user.name}`}>
      <form onSubmit={submit} className="space-y-4">
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
          <dt className="text-ink-3">Email</dt><dd className="text-ink-1">{user.email}</dd>
          <dt className="text-ink-3">Phone</dt><dd className="text-ink-1">{user.phone ?? '—'}</dd>
          <dt className="text-ink-3">Signed up</dt><dd className="text-ink-1">{formatInstantNpt(user.createdAt)}</dd>
          {user.joinRequests.length > 0 && <><dt className="text-ink-3">Requested by</dt><dd className="text-ink-1">{[...new Set(user.joinRequests.map((r) => r.requestedBy ?? 'a manager'))].join(', ')}</dd></>}
        </dl>
        {user.joinRequests.length > 0 && (
          <p className="rounded-md border border-accent/40 bg-accent/10 px-3 py-2 text-sm text-ink-1">
            Approving also adds them to {user.joinRequests.map((r) => r.portfolioName).join(', ')} as an investor.
          </p>
        )}
        <Field label="Role" hint={chosen?.description ?? undefined}>
          <Select value={roleId} onChange={(e) => setRoleId(Number(e.target.value))} disabled={!roles.data} required>
            {roles.data?.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </Select>
        </Field>
        <FormError error={roles.error ?? act.error} />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" busy={act.isPending} disabled={!roleId}>Approve as {chosen?.name ?? '…'}</Button>
        </div>
      </form>
    </Modal>
  );
}

function RejectModal({ user, open, onClose }: { user: ConsoleUser; open: boolean; onClose: () => void }) {
  const act = useConsoleAction();
  const [reason, setReason] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    act.mutate({ method: 'POST', path: `/users/${user.id}/reject`, body: { reason: reason || undefined } }, { onSuccess: onClose });
  };
  return (
    <Modal open={open} onClose={onClose} title={`Reject ${user.name}?`}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-ink-2">They won't be able to log in. They see the reason when they try.{user.joinRequests.length > 0 && ` They also won't be added to ${user.joinRequests.map((r) => r.portfolioName).join(', ')}, and the manager is told.`} You can still approve them later from the Rejected list.</p>
        <Field label="Reason (optional)">
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} placeholder="e.g. We couldn't verify who you are" />
        </Field>
        <FormError error={act.error} />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="danger" busy={act.isPending}>Reject sign-up</Button>
        </div>
      </form>
    </Modal>
  );
}

export function ApproveButtons({ user }: { user: ConsoleUser }) {
  const [open, setOpen] = useState<'approve' | 'reject' | null>(null);
  return (
    <span className="inline-flex gap-1.5">
      <Button onClick={() => setOpen('approve')}>Approve</Button>
      {user.status === 'PENDING' && <Button variant="secondary" onClick={() => setOpen('reject')}>Reject</Button>}
      <ApproveModal user={user} open={open === 'approve'} onClose={() => setOpen(null)} />
      <RejectModal user={user} open={open === 'reject'} onClose={() => setOpen(null)} />
    </span>
  );
}

function RoleSelect({ value, onChange, current, allowNone }: { value: number; onChange: (id: number) => void; current?: ConsoleUser['role']; allowNone?: boolean }) {
  const roles = useAssignableRoles();
  const options = roles.data && current && !roles.data.some((r) => r.id === current.id) ? [...roles.data, { ...current, description: null }] : (roles.data ?? []);
  return (
    <Select value={value} onChange={(e) => onChange(Number(e.target.value))} disabled={!roles.data}>
      {allowNone && <option value={0}>No role</option>}
      {options.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
    </Select>
  );
}

function PasswordInputs({ value, confirm, onChange, autoFocus }: { value: string; confirm: string; onChange: (v: { password: string; confirm: string }) => void; autoFocus?: boolean }) {
  const [show, setShow] = useState(false);
  const generate = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
    const bytes = crypto.getRandomValues(new Uint8Array(12));
    const pw = [...bytes].map((b) => chars[b % chars.length]).join('');
    onChange({ password: pw, confirm: pw });
    setShow(true);
  };
  const mismatch = confirm.length > 0 && confirm !== value;
  return (
    <>
      <Field label="Password" hint="At least 8 characters">
        <div className="flex gap-2">
          <PasswordInput visible={show} onVisibleChange={setShow} value={value} onChange={(e) => onChange({ password: e.target.value, confirm })} minLength={8} maxLength={200} required autoComplete="new-password" autoFocus={autoFocus} className="font-mono" />
          <Button variant="secondary" onClick={generate}>Generate</Button>
        </div>
      </Field>
      <Field label="Confirm password" hint={mismatch ? <span className="text-critical">Passwords don't match</span> : undefined}>
        <PasswordInput visible={show} onVisibleChange={setShow} value={confirm} onChange={(e) => onChange({ password: value, confirm: e.target.value })} required autoComplete="new-password" className="font-mono" />
      </Field>
    </>
  );
}

function CreateUserModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const roles = useAssignableRoles();
  const act = useConsoleAction();
  const navigate = useNavigate();
  const blank = { name: '', email: '', phone: '', password: '', confirm: '', roleId: 0, status: 'ACTIVE' as 'ACTIVE' | 'PENDING' };
  const [form, setForm] = useState(blank);
  useEffect(() => {
    if (open) {
      act.reset();
      setForm({ ...blank, roleId: roles.data?.find((r) => r.key === 'user')?.id ?? roles.data?.[0]?.id ?? 0 });
    }
  }, [open, roles.data]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (form.password !== form.confirm) return;
    act.mutate(
      {
        method: 'POST',
        path: '/users',
        body: { name: form.name, email: form.email, phone: form.phone || null, password: form.password, status: form.status, ...(form.status === 'ACTIVE' && form.roleId ? { roleId: form.roleId } : {}) },
      },
      {
        onSuccess: (res) => {
          onClose();
          const id = (res as { data?: { id?: number } } | undefined)?.data?.id;
          if (id) navigate(`/users/${id}`);
        },
      },
    );
  };
  return (
    <Modal open={open} onClose={onClose} title="New user" wide>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required maxLength={120} autoFocus /></Field>
          <Field label="Email"><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required maxLength={255} autoComplete="off" /></Field>
          <Field label="Phone (optional)"><Input type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} maxLength={30} /></Field>
          <Field label="Status">
            <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as 'ACTIVE' | 'PENDING' })}>
              <option value="ACTIVE">Active (can log in now)</option>
              <option value="PENDING">Pending approval</option>
            </Select>
          </Field>
          {form.status === 'ACTIVE' && (
            <Field label="Role">
              <RoleSelect value={form.roleId} onChange={(roleId) => setForm({ ...form, roleId })} />
            </Field>
          )}
        </div>
        <div className="grid gap-4 border-t border-line pt-4">
          <PasswordInputs value={form.password} confirm={form.confirm} onChange={(v) => setForm({ ...form, ...v })} />
        </div>
        <FormError error={roles.error ?? act.error} />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" busy={act.isPending} disabled={form.password !== form.confirm}>Create user</Button>
        </div>
      </form>
    </Modal>
  );
}

function EditUserModal({ user, open, onClose }: { user: ConsoleUser; open: boolean; onClose: () => void }) {
  const act = useConsoleAction();
  const initial = () => ({ name: user.name, email: user.email, phone: user.phone ?? '', roleId: user.role?.id ?? 0 });
  const [form, setForm] = useState(initial);
  useEffect(() => {
    if (open) {
      act.reset();
      setForm(initial());
    }
  }, [open, user]);
  const canRole = user.status === 'ACTIVE' || user.status === 'SUSPENDED';

  const submit = (e: FormEvent) => {
    e.preventDefault();
    act.mutate(
      {
        method: 'PATCH',
        path: `/users/${user.id}`,
        body: { name: form.name, email: form.email, phone: form.phone || null, ...(canRole && form.roleId && form.roleId !== user.role?.id ? { roleId: form.roleId } : {}) },
      },
      { onSuccess: onClose },
    );
  };
  return (
    <Modal open={open} onClose={onClose} title={`Edit ${user.name}`}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Name"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required maxLength={120} /></Field>
        <Field label="Email"><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required maxLength={255} /></Field>
        <Field label="Phone"><Input type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} maxLength={30} /></Field>
        {canRole && (
          <Field label="Role">
            <RoleSelect value={form.roleId} onChange={(roleId) => setForm({ ...form, roleId })} current={user.role} allowNone={!user.role} />
          </Field>
        )}
        <FormError error={act.error} />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" busy={act.isPending}>Save</Button>
        </div>
      </form>
    </Modal>
  );
}

function PasswordModal({ user, open, onClose }: { user: ConsoleUser; open: boolean; onClose: () => void }) {
  const act = useConsoleAction();
  const [pw, setPw] = useState({ password: '', confirm: '' });
  useEffect(() => {
    if (open) {
      act.reset();
      setPw({ password: '', confirm: '' });
    }
  }, [open]);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (pw.password !== pw.confirm) return;
    act.mutate({ method: 'POST', path: `/users/${user.id}/password`, body: { password: pw.password } }, { onSuccess: onClose });
  };
  return (
    <Modal open={open} onClose={onClose} title={`Change password for ${user.name}`}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-ink-2">{user.email} is signed out everywhere and must use the new password next time.</p>
        <PasswordInputs value={pw.password} confirm={pw.confirm} onChange={setPw} autoFocus />
        <FormError error={act.error} />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" busy={act.isPending} disabled={pw.password !== pw.confirm}>Change password</Button>
        </div>
      </form>
    </Modal>
  );
}

type Dialog = 'edit' | 'password' | 'approve' | 'reject' | null;

function UserActions({ user, onDeleted, showView }: { user: ConsoleUser; onDeleted?: () => void; showView?: boolean }) {
  const me = useMe().data!;
  const can = useCan();
  const act = useConsoleAction();
  const navigate = useNavigate();
  const [dialog, setDialog] = useState<Dialog>(null);
  if (user.id === me.id) return <span className="text-xs text-ink-3">You</span>;

  const decided = user.status === 'ACTIVE' || user.status === 'SUSPENDED';
  const setStatus = (status: 'ACTIVE' | 'SUSPENDED') => {
    if (status === 'SUSPENDED' && !confirm(`Suspend ${user.name}? They are signed out everywhere and can't log in until reactivated.`)) return;
    act.mutate({ method: 'PATCH', path: `/users/${user.id}`, body: { status } });
  };
  const remove = () => {
    if (!confirm(`Delete ${user.email}? This can't be undone. If they have deposit history it's kept, under "Deleted user".`)) return;
    act.mutate({ method: 'DELETE', path: `/users/${user.id}` }, { onSuccess: onDeleted });
  };
  const close = () => setDialog(null);

  return (
    <span className="inline-flex flex-col items-end gap-1">
      <ActionMenu
        busy={act.isPending}
        items={[
          { label: 'View details', hidden: !showView, onSelect: () => navigate(`/users/${user.id}`) },
          { label: 'Approve…', hidden: decided || !can(PERM.USERS_APPROVE), onSelect: () => setDialog('approve') },
          { label: 'Reject…', hidden: user.status !== 'PENDING' || !can(PERM.USERS_APPROVE), onSelect: () => setDialog('reject') },
          { label: 'Edit details…', hidden: !can(PERM.USERS_UPDATE), onSelect: () => setDialog('edit') },
          { label: 'Change password…', hidden: !can(PERM.USERS_UPDATE), onSelect: () => setDialog('password') },
          { label: 'Suspend', hidden: user.status !== 'ACTIVE' || !can(PERM.USERS_UPDATE), onSelect: () => setStatus('SUSPENDED') },
          { label: 'Reactivate', hidden: user.status !== 'SUSPENDED' || !can(PERM.USERS_UPDATE), onSelect: () => setStatus('ACTIVE') },
          { label: 'Delete', tone: 'danger', divider: true, hidden: !can(PERM.USERS_DELETE), onSelect: remove },
        ]}
      />
      {act.error && <FormError error={act.error} />}
      <EditUserModal user={user} open={dialog === 'edit'} onClose={close} />
      <PasswordModal user={user} open={dialog === 'password'} onClose={close} />
      <ApproveModal user={user} open={dialog === 'approve'} onClose={close} />
      <RejectModal user={user} open={dialog === 'reject'} onClose={close} />
    </span>
  );
}

export function UsersPage() {
  const can = useCan();
  const [params, setParams] = useSearchParams();
  const statusParam = params.get('status') ?? '';
  const status = (STATUSES.has(statusParam) ? statusParam : '') as UserStatus | '';
  const roleId = Number(params.get('roleId')) || ('' as const);
  const [search, setSearch] = useState(params.get('search') ?? '');
  const [offset, setOffset] = useState(0);
  const [creating, setCreating] = useState(false);
  const filter: UserFilter = { status, search: params.get('search') ?? '', roleId, offset };
  const q = useConsoleUsers(filter);
  const roles = useRoles(can(PERM.ROLES_VIEW));

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) (v ? next.set(k, v) : next.delete(k));
    setParams(next, { replace: true });
    setOffset(0);
  };
  useEffect(() => setOffset(0), [statusParam]);
  useEffect(() => {
    const t = setTimeout(() => {
      if (search !== (params.get('search') ?? '')) update({ search: search || null });
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const counts = q.data?.meta.counts ?? {};
  const total = Object.values(counts).reduce((a, b) => a + (b ?? 0), 0);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-2 text-xl font-semibold text-ink-1">{status ? `${STATUS_LABEL[status]} users` : 'All users'}</h1>
        <Select aria-label="Status" value={status} onChange={(e) => update({ status: e.target.value || null })} className="h-8 w-44 py-1">
          <option value="">All statuses{q.data ? ` (${total})` : ''}</option>
          {STATUS_ORDER.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}{q.data ? ` (${counts[s] ?? 0})` : ''}</option>)}
        </Select>
        {roles.data && (
          <Select aria-label="Role" value={roleId} onChange={(e) => update({ roleId: e.target.value || null })} className="h-8 w-36 py-1">
            <option value="">Any role</option>
            {roles.data.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </Select>
        )}
        <Input type="search" aria-label="Search users" placeholder="Search name, email or phone" value={search} onChange={(e) => setSearch(e.target.value)} className="h-8 w-64 py-1" />
        {can(PERM.USERS_CREATE) && <Button className="ml-auto" onClick={() => setCreating(true)}>New user</Button>}
      </div>
      <Card>
        <Q q={q}>
          {(r) => (
            <DataTable
              label="Users"
              rows={r.data}
              rowKey={(u) => u.id}
              empty={
                <EmptyState title={status === 'PENDING' && !filter.search ? 'No sign-ups waiting' : 'No users match'}>
                  {status === 'PENDING' && !filter.search ? null : 'Try another status, role or search.'}
                </EmptyState>
              }
              columns={[
                { key: 'name', header: 'Name', cell: (u) => <CellMain sub={joinSummary(u)}><Link to={`/users/${u.id}`} className="hover:underline">{u.name}</Link></CellMain> },
                { key: 'contact', header: 'Contact', meta: true, cell: (u) => <>{u.email}<br />{u.phone ?? '—'}</> },
                { key: 'role', header: 'Role', cell: (u) => <RoleChip role={u.role} /> },
                { key: 'status', header: 'Status', cell: (u) => <UserStatusBadge status={u.status} /> },
                { key: 'groups', header: 'Groups', numeric: true, cell: (u) => <>{u.groups}{u.managedGroups > 0 && <span className="text-xs text-ink-3"> ({u.managedGroups} managed)</span>}</> },
                {
                  key: 'seen',
                  header: status === 'PENDING' ? 'Signed up' : 'Last login',
                  meta: true,
                  cell: (u) => (status === 'PENDING' ? formatInstantNpt(u.createdAt) : u.lastLoginAt ? formatInstantNpt(u.lastLoginAt) : 'Never'),
                },
                { key: 'actions', actions: true, cell: (u) => <UserActions user={u} showView /> },
              ]}
              footer={
                <Pager
                  info={`${r.meta.offset + 1}–${r.meta.offset + r.data.length} of ${r.meta.total}`}
                  hasPrev={offset > 0}
                  hasNext={r.meta.offset + r.data.length < r.meta.total}
                  onPrev={() => setOffset(Math.max(0, offset - r.meta.limit))}
                  onNext={() => setOffset(offset + r.meta.limit)}
                />
              }
            />
          )}
        </Q>
      </Card>
      <CreateUserModal open={creating} onClose={() => setCreating(false)} />
    </div>
  );
}

export function UserDetailPage() {
  const id = Number(useParams().userId);
  const q = useConsoleUser(id);
  const navigate = useNavigate();
  const canOpenGroups = useCan()(PERM.GROUPS_VIEW_ALL);
  const [tab, setTab] = useState<'groups' | 'history'>('groups');
  return (
    <div className="space-y-5">
      <Q q={q} height="h-96">
        {(u) => (
          <>
            <Card className="px-5 py-4">
              <p className="text-xs"><Link to="/users" className="text-ink-3 hover:text-ink-1">← Users</Link></p>
              <div className="mt-1 flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h1 className="truncate text-xl font-semibold text-ink-1">{u.name}</h1>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2"><RoleChip role={u.role} /><UserStatusBadge status={u.status} /></div>
                </div>
                <UserActions user={u} onDeleted={() => navigate('/users', { replace: true })} />
              </div>
              {u.status === 'REJECTED' && u.rejectionReason && <p className="mt-2 text-sm text-ink-2">Rejected: {u.rejectionReason}</p>}
              {u.status === 'PENDING' && joinSummary(u) && <p className="mt-2 text-sm text-ink-2">{joinSummary(u)}. Approving adds them to the group.</p>}
              <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 border-t border-line pt-3 text-sm sm:grid-cols-3 lg:grid-cols-5">
                {([
                  ['Email', u.email],
                  ['Phone', u.phone ?? '—'],
                  ['Signed up', formatInstantNpt(u.createdAt)],
                  ['Approved', u.approvedAt ? formatInstantNpt(u.approvedAt) : '—'],
                  ['Last login', u.lastLoginAt ? formatInstantNpt(u.lastLoginAt) : 'Never'],
                ] as const).map(([k, v]) => (
                  <div key={k} className="min-w-0">
                    <dt className="text-[11px] text-ink-3">{k}</dt>
                    <dd className="mt-0.5 truncate text-ink-1" title={v}>{v}</dd>
                  </div>
                ))}
              </dl>
            </Card>
            <Tabs
              label="User sections"
              value={tab}
              onChange={setTab}
              tabs={[
                { value: 'groups', label: 'Groups', count: u.memberships.length },
                { value: 'history', label: 'History', count: u.history.length },
              ]}
            >
              {tab === 'groups' ? (
                <Card>
                  <DataTable
                    label="Groups"
                    rows={u.memberships}
                    rowKey={(m) => m.portfolioId}
                    empty={<EmptyState title="Not in any group yet">A group manager can invite them from the group's Members tab.</EmptyState>}
                    columns={[
                      {
                        key: 'group',
                        header: 'Group',
                        cell: (m) => <CellMain sub={m.type.toLowerCase()}>{canOpenGroups ? <Link to={`/portfolios/${m.portfolioId}`} className="hover:underline">{m.name}</Link> : m.name}</CellMain>,
                      },
                      { key: 'role', header: 'Role', cell: (m) => GROUP_ROLE_LABEL[m.role] },
                      { key: 'status', header: 'Status', meta: true, cell: (m) => m.status.toLowerCase() },
                      { key: 'joined', header: 'Joined', meta: true, cell: (m) => formatDateNpt(m.joinedAt) },
                    ]}
                  />
                </Card>
              ) : (
                <Card>
                  {u.history.length === 0 ? <EmptyState title="No history" /> : (
                    <ul className="divide-y divide-line">
                      {u.history.map((a) => (
                        <li key={a.id} className="flex flex-wrap gap-x-3 px-4 py-2 text-sm">
                          <span className="text-xs whitespace-nowrap text-ink-3">{formatInstantNpt(a.createdAt)}</span>
                          <span className="text-ink-2">{a.actorName ?? 'system'}</span>
                          <span className="min-w-0 flex-1 text-ink-1">{a.summary}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
              )}
            </Tabs>
          </>
        )}
      </Q>
    </div>
  );
}
