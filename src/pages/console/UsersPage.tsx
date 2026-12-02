import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button, Field, FormError, Input, Select, Textarea } from '@/components/ui/Form';
import { Modal, PageHeader, Q, Table } from '@/components/ui/kit';
import { EmptyState } from '@/components/ui/States';
import { useMe } from '@/features/api';
import { GROUP_ROLE_LABEL, PERM, useAssignableRoles, useCan, useConsoleAction, useConsoleUser, useConsoleUsers, useRoles, type UserFilter } from '@/features/console';
import { cn } from '@/lib/cn';
import { formatDateNpt, formatInstantNpt } from '@/lib/format';
import type { ConsoleUser, UserStatus } from '@/types';
import { RoleChip, UserStatusBadge } from './shared';

const TABS: { value: UserStatus | ''; label: string }[] = [
  { value: 'PENDING', label: 'Pending' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'SUSPENDED', label: 'Suspended' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: '', label: 'All' },
];

const STATUSES = new Set<string>(['PENDING', 'ACTIVE', 'SUSPENDED', 'REJECTED']);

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
        </dl>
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
        <p className="text-sm text-ink-2">They won't be able to log in. They see the reason when they try. You can still approve them later from the Rejected tab.</p>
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

function EditUserModal({ user, open, onClose }: { user: ConsoleUser; open: boolean; onClose: () => void }) {
  const roles = useAssignableRoles();
  const act = useConsoleAction();
  const [form, setForm] = useState({ name: user.name, phone: user.phone ?? '', roleId: user.role?.id ?? 0 });
  useEffect(() => {
    if (open) setForm({ name: user.name, phone: user.phone ?? '', roleId: user.role?.id ?? 0 });
  }, [open, user]);
  const options = roles.data && user.role && !roles.data.some((r) => r.id === user.role!.id) ? [...roles.data, { ...user.role, description: null }] : (roles.data ?? []);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    act.mutate(
      { method: 'PATCH', path: `/users/${user.id}`, body: { name: form.name, phone: form.phone || null, ...(form.roleId && form.roleId !== user.role?.id ? { roleId: form.roleId } : {}) } },
      { onSuccess: onClose },
    );
  };
  return (
    <Modal open={open} onClose={onClose} title={`Edit ${user.name}`}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Name"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required maxLength={120} /></Field>
        <Field label="Phone"><Input type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} maxLength={30} /></Field>
        <Field label="Role" hint="Takes effect on their next click; no need to log out.">
          <Select value={form.roleId} onChange={(e) => setForm({ ...form, roleId: Number(e.target.value) })}>
            {!user.role && <option value={0}>No role</option>}
            {options.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </Select>
        </Field>
        <FormError error={act.error} />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" busy={act.isPending}>Save</Button>
        </div>
      </form>
    </Modal>
  );
}

function UserActions({ user, onDeleted }: { user: ConsoleUser; onDeleted?: () => void }) {
  const me = useMe().data!;
  const can = useCan();
  const act = useConsoleAction();
  const [editing, setEditing] = useState(false);
  if (user.id === me.id) return <span className="text-xs text-ink-3">You</span>;

  if (user.status === 'PENDING' || user.status === 'REJECTED') return can(PERM.USERS_APPROVE) ? <ApproveButtons user={user} /> : null;

  const setStatus = (status: 'ACTIVE' | 'SUSPENDED') => {
    if (status === 'SUSPENDED' && !confirm(`Suspend ${user.name}? They are signed out everywhere and can't log in until reactivated.`)) return;
    act.mutate({ method: 'PATCH', path: `/users/${user.id}`, body: { status } });
  };
  const remove = () => {
    if (!confirm(`Delete ${user.email}? This can't be undone. If they have deposit history it's kept, under "Deleted user".`)) return;
    act.mutate({ method: 'DELETE', path: `/users/${user.id}` }, { onSuccess: onDeleted });
  };
  return (
    <span className="inline-flex flex-wrap items-center justify-end gap-1.5">
      {can(PERM.USERS_UPDATE) && (
        <>
          <Button variant="secondary" onClick={() => setEditing(true)}>Edit</Button>
          {user.status === 'ACTIVE' ? (
            <Button variant="ghost" busy={act.isPending} onClick={() => setStatus('SUSPENDED')}>Suspend</Button>
          ) : (
            <Button variant="secondary" busy={act.isPending} onClick={() => setStatus('ACTIVE')}>Reactivate</Button>
          )}
        </>
      )}
      {can(PERM.USERS_DELETE) && onDeleted && <Button variant="danger" busy={act.isPending} onClick={remove}>Delete</Button>}
      {act.error && <span className="basis-full"><FormError error={act.error} /></span>}
      <EditUserModal user={user} open={editing} onClose={() => setEditing(false)} />
    </span>
  );
}

export function UsersPage() {
  const can = useCan();
  const [params, setParams] = useSearchParams();
  const statusParam = params.get('status');
  const status = (statusParam === null ? 'PENDING' : STATUSES.has(statusParam) ? statusParam : '') as UserStatus | '';
  const roleId = Number(params.get('roleId')) || ('' as const);
  const [search, setSearch] = useState(params.get('search') ?? '');
  const [offset, setOffset] = useState(0);
  const filter: UserFilter = { status: roleId && statusParam === null ? '' : status, search: params.get('search') ?? '', roleId, offset };
  const q = useConsoleUsers(filter);
  const roles = useRoles(can(PERM.ROLES_VIEW));

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) (v === null ? next.delete(k) : next.set(k, v));
    setParams(next, { replace: true });
    setOffset(0);
  };
  useEffect(() => {
    const t = setTimeout(() => {
      if (search !== (params.get('search') ?? '')) update({ search: search || null });
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const counts = q.data?.meta.counts ?? {};
  return (
    <div className="space-y-4">
      <PageHeader title="Users" subtitle="Approve new sign-ups, give people a role, or suspend an account." />
      <div className="flex flex-wrap items-center gap-2">
        <div role="tablist" aria-label="Status" className="inline-flex rounded-lg border border-line bg-surface-2 p-0.5">
          {TABS.map((t) => {
            const active = filter.status === t.value;
            const n = t.value ? counts[t.value] : undefined;
            return (
              <button
                key={t.label}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => update({ status: t.value })}
                className={cn('rounded-md px-3 py-1 text-sm', active ? 'bg-surface-1 font-medium text-ink-1 shadow-sm' : 'text-ink-2 hover:text-ink-1')}
              >
                {t.label}
                {n !== undefined && n > 0 && <span className={cn('tabular ml-1.5 rounded-full px-1.5 text-[11px]', t.value === 'PENDING' ? 'bg-warning font-semibold text-black' : 'bg-surface-2 text-ink-2')}>{n}</span>}
              </button>
            );
          })}
        </div>
        <Input type="search" aria-label="Search users" placeholder="Search name, email or phone" value={search} onChange={(e) => setSearch(e.target.value)} className="w-64" />
        {roles.data && (
          <Select aria-label="Role" value={roleId} onChange={(e) => update({ roleId: e.target.value || null })} className="w-44">
            <option value="">Any role</option>
            {roles.data.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </Select>
        )}
      </div>

      <Card>
        <Q q={q}>
          {(r) =>
            r.data.length === 0 ? (
              <EmptyState title={filter.status === 'PENDING' ? 'No sign-ups waiting' : 'No users match'}>
                {filter.status === 'PENDING' ? 'People who register on the member site appear here for approval.' : 'Try another tab or search.'}
              </EmptyState>
            ) : (
              <>
                <Table>
                  <thead><tr><th>Name</th><th>Contact</th><th>Role</th><th>Status</th><th>Groups</th><th>{filter.status === 'PENDING' ? 'Signed up' : 'Last login'}</th><th /></tr></thead>
                  <tbody>
                    {r.data.map((u) => (
                      <tr key={u.id}>
                        <td><Link to={`/users/${u.id}`} className="font-medium text-ink-1 hover:underline">{u.name}</Link></td>
                        <td className="text-xs text-ink-2">{u.email}<br />{u.phone ?? '—'}</td>
                        <td><RoleChip role={u.role} /></td>
                        <td><UserStatusBadge status={u.status} /></td>
                        <td className="tabular text-sm">{u.groups}{u.managedGroups > 0 && <span className="text-xs text-ink-3"> ({u.managedGroups} managed)</span>}</td>
                        <td className="text-xs whitespace-nowrap text-ink-2">{filter.status === 'PENDING' ? formatInstantNpt(u.createdAt) : u.lastLoginAt ? formatInstantNpt(u.lastLoginAt) : 'Never'}</td>
                        <td className="text-right"><UserActions user={u} /></td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
                <div className="flex items-center justify-between border-t border-line p-3 text-xs text-ink-3">
                  <span>{r.meta.offset + 1}–{r.meta.offset + r.data.length} of {r.meta.total}</span>
                  <span className="flex gap-2">
                    <Button variant="secondary" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - r.meta.limit))}>Previous</Button>
                    <Button variant="secondary" disabled={r.meta.offset + r.data.length >= r.meta.total} onClick={() => setOffset(offset + r.meta.limit)}>Next</Button>
                  </span>
                </div>
              </>
            )
          }
        </Q>
      </Card>
    </div>
  );
}

export function UserDetailPage() {
  const id = Number(useParams().userId);
  const q = useConsoleUser(id);
  const navigate = useNavigate();
  const canOpenGroups = useCan()(PERM.GROUPS_VIEW_ALL);
  return (
    <div className="space-y-4">
      <p className="text-sm"><Link to="/users" className="text-accent underline">← Users</Link></p>
      <Q q={q} height="h-96">
        {(u) => (
          <>
            <PageHeader
              title={u.name}
              subtitle={<span className="inline-flex flex-wrap items-center gap-2"><RoleChip role={u.role} /><UserStatusBadge status={u.status} /></span>}
              actions={<UserActions user={u} onDeleted={() => navigate('/users?status=', { replace: true })} />}
            />
            {u.status === 'REJECTED' && u.rejectionReason && <p className="text-sm text-ink-2">Rejected: {u.rejectionReason}</p>}
            <div className="grid gap-4 lg:grid-cols-3">
              <Card>
                <CardHeader title="Account" />
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 p-4 text-sm">
                  <dt className="text-ink-3">Email</dt><dd className="break-all text-ink-1">{u.email}</dd>
                  <dt className="text-ink-3">Phone</dt><dd className="text-ink-1">{u.phone ?? '—'}</dd>
                  <dt className="text-ink-3">Signed up</dt><dd className="text-ink-1">{formatInstantNpt(u.createdAt)}</dd>
                  <dt className="text-ink-3">Approved</dt><dd className="text-ink-1">{u.approvedAt ? formatInstantNpt(u.approvedAt) : '—'}</dd>
                  <dt className="text-ink-3">Last login</dt><dd className="text-ink-1">{u.lastLoginAt ? formatInstantNpt(u.lastLoginAt) : 'Never'}</dd>
                </dl>
              </Card>
              <Card className="lg:col-span-2">
                <CardHeader title={`Groups (${u.memberships.filter((m) => m.status === 'ACTIVE').length})`} subtitle="One person can manage some groups and invest in others; each group has its own role." />
                {u.memberships.length === 0 ? (
                  <EmptyState title="Not in any group yet">A group's manager can invite them by email from the group's Members page.</EmptyState>
                ) : (
                  <Table>
                    <thead><tr><th>Group</th><th>Their role there</th><th>Status</th><th>Joined</th></tr></thead>
                    <tbody>
                      {u.memberships.map((m) => (
                        <tr key={m.portfolioId}>
                          <td>
                            {canOpenGroups ? <Link to={`/portfolios/${m.portfolioId}`} className="text-ink-1 hover:underline">{m.name}</Link> : <span className="text-ink-1">{m.name}</span>}{' '}
                            <span className="text-xs text-ink-3">{m.type.toLowerCase()}</span>
                          </td>
                          <td className="text-sm">{GROUP_ROLE_LABEL[m.role]}</td>
                          <td className="text-xs">{m.status.toLowerCase()}</td>
                          <td className="text-xs">{formatDateNpt(m.joinedAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                )}
              </Card>
            </div>
            <Card>
              <CardHeader title="History" subtitle="Changes to this account." />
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
          </>
        )}
      </Q>
    </div>
  );
}
