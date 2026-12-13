import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { Card } from '@/components/ui/Card';
import { Button, Field, FormError, Input, Select, Textarea } from '@/components/ui/Form';
import { Modal, PageHeader, Q, Table } from '@/components/ui/kit';
import { EmptyState } from '@/components/ui/States';
import { Tabs } from '@/components/ui/Tabs';
import { useMe } from '@/features/api';
import { GROUP_ROLE_LABEL, PERM, useAssignableRoles, useCan, useConsoleAction, useConsoleUser, useConsoleUsers, useRoles, type UserFilter } from '@/features/console';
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
        <Field label="Role">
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
      <PageHeader title="Users" />
      <Tabs<UserStatus | ''>
        label="Status"
        value={filter.status}
        onChange={(v) => update({ status: v })}
        tabs={TABS.map((t) => ({ ...t, count: t.value ? counts[t.value] : undefined, tone: t.value === 'PENDING' ? ('warning' as const) : undefined }))}
        actions={
          <>
            <Input type="search" aria-label="Search users" placeholder="Search name, email or phone" value={search} onChange={(e) => setSearch(e.target.value)} className="h-8 w-60 py-1" />
            {roles.data && (
              <Select aria-label="Role" value={roleId} onChange={(e) => update({ roleId: e.target.value || null })} className="h-8 w-36 py-1">
                <option value="">Any role</option>
                {roles.data.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </Select>
            )}
          </>
        }
      >
        <Card>
          <Q q={q}>
            {(r) =>
              r.data.length === 0 ? (
                <EmptyState title={filter.status === 'PENDING' ? 'No sign-ups waiting' : 'No users match'}>
                  {filter.status === 'PENDING' ? null : 'Try another tab or search.'}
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
      </Tabs>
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
                <UserActions user={u} onDeleted={() => navigate('/users?status=', { replace: true })} />
              </div>
              {u.status === 'REJECTED' && u.rejectionReason && <p className="mt-2 text-sm text-ink-2">Rejected: {u.rejectionReason}</p>}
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
                  {u.memberships.length === 0 ? (
                    <EmptyState title="Not in any group yet">A group manager can invite them from the group's Members tab.</EmptyState>
                  ) : (
                    <Table>
                      <thead><tr><th>Group</th><th>Role</th><th>Status</th><th>Joined</th></tr></thead>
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
