import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button, Field, FormError, Input, Textarea } from '@/components/ui/Form';
import { Modal, PageHeader, Q, Table } from '@/components/ui/kit';
import { Code } from '@/components/ui/States';
import { PERM, useCan, useConsoleAction, usePermissions, useRoles } from '@/features/console';
import type { ConsolePermission, ConsoleRole } from '@/types';

const grouped = (perms: ConsolePermission[]) => {
  const map = new Map<string, ConsolePermission[]>();
  for (const p of perms) map.set(p.group, [...(map.get(p.group) ?? []), p]);
  return [...map.entries()];
};

function RoleModal({ role, permissions, open, onClose }: { role: ConsoleRole | null; permissions: ConsolePermission[]; open: boolean; onClose: () => void }) {
  const act = useConsoleAction();
  const [form, setForm] = useState({ name: '', description: '', permissions: new Set<string>() });
  useEffect(() => {
    if (open) setForm({ name: role?.name ?? '', description: role?.description ?? '', permissions: new Set(role?.permissions ?? []) });
  }, [open, role]);
  const toggle = (key: string) =>
    setForm((f) => {
      const next = new Set(f.permissions);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return { ...f, permissions: next };
    });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const body = { name: form.name, description: form.description || null, ...(role?.locked ? {} : { permissions: [...form.permissions] }) };
    act.mutate({ method: role ? 'PATCH' : 'POST', path: role ? `/roles/${role.id}` : '/roles', body }, { onSuccess: onClose });
  };
  return (
    <Modal open={open} onClose={onClose} title={role ? `Edit ${role.name}` : 'New role'} wide>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required minLength={2} maxLength={80} placeholder="e.g. Support staff" /></Field>
          <Field label="Key" hint={role ? 'Used in code; never changes.' : 'Made from the name.'}><Input value={role?.key ?? (form.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || '')} disabled /></Field>
        </div>
        <Field label="Description"><Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={255} className="min-h-14" /></Field>
        <fieldset className="space-y-3">
          <legend className="text-xs font-medium text-ink-2">Permissions {role?.locked && <span className="text-ink-3">(the admin role always has all of them)</span>}</legend>
          {grouped(permissions).map(([group, list]) => (
            <div key={group}>
              <p className="mb-1 text-[11px] font-semibold tracking-wide text-ink-3 uppercase">{group}</p>
              <div className="grid gap-1 sm:grid-cols-2">
                {list.map((p) => (
                  <label key={p.key} className="flex items-start gap-2 rounded-md px-2 py-1 text-sm hover:bg-surface-2">
                    <input type="checkbox" className="mt-0.5 accent-[var(--accent)]" checked={role?.locked || form.permissions.has(p.key)} disabled={role?.locked} onChange={() => toggle(p.key)} />
                    <span><span className="text-ink-1">{p.description ?? p.key}</span> <span className="block font-mono text-[11px] text-ink-3">{p.key}</span></span>
                  </label>
                ))}
              </div>
            </div>
          ))}
        </fieldset>
        <FormError error={act.error} />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" busy={act.isPending}>{role ? 'Save role' : 'Create role'}</Button>
        </div>
      </form>
    </Modal>
  );
}

function PermissionModal({ open, onClose, groups }: { open: boolean; onClose: () => void; groups: string[] }) {
  const act = useConsoleAction();
  const [form, setForm] = useState({ key: '', group: '', description: '' });
  useEffect(() => {
    if (open) setForm({ key: '', group: '', description: '' });
  }, [open]);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    act.mutate({ method: 'POST', path: '/permissions', body: { key: form.key, group: form.group, description: form.description || null } }, { onSuccess: onClose });
  };
  return (
    <Modal open={open} onClose={onClose} title="New permission">
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-ink-2">
          Custom permissions are labels you can grant to roles. The API only enforces the built-in ones, so a new permission takes effect once code checks it.
        </p>
        <Field label="Key" hint="Dotted lowercase words, e.g. reports.export">
          <Input value={form.key} onChange={(e) => setForm({ ...form, key: e.target.value.toLowerCase() })} required pattern="[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+" maxLength={80} className="font-mono" />
        </Field>
        <Field label="Group" hint="Heading it's listed under.">
          <Input value={form.group} onChange={(e) => setForm({ ...form, group: e.target.value })} required maxLength={60} list="permission-groups" />
          <datalist id="permission-groups">{groups.map((g) => <option key={g} value={g} />)}</datalist>
        </Field>
        <Field label="Description"><Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={255} /></Field>
        <FormError error={act.error} />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" busy={act.isPending}>Create permission</Button>
        </div>
      </form>
    </Modal>
  );
}

export function RolesPage() {
  const can = useCan();
  const manage = can(PERM.ROLES_MANAGE);
  const roles = useRoles();
  const permissions = usePermissions();
  const act = useConsoleAction();
  const [editing, setEditing] = useState<ConsoleRole | 'new' | null>(null);
  const [newPermission, setNewPermission] = useState(false);
  const groups = useMemo(() => [...new Set(permissions.data?.map((p) => p.group) ?? [])], [permissions.data]);

  const toggle = (role: ConsoleRole, key: string) => {
    const next = role.permissions.includes(key) ? role.permissions.filter((k) => k !== key) : [...role.permissions, key];
    act.mutate({ method: 'PATCH', path: `/roles/${role.id}`, body: { permissions: next } });
  };
  const removeRole = (r: ConsoleRole) => confirm(`Delete the ${r.name} role?`) && act.mutate({ method: 'DELETE', path: `/roles/${r.id}` });
  const removePermission = (p: ConsolePermission) => confirm(`Delete the permission ${p.key}? It is taken away from every role.`) && act.mutate({ method: 'DELETE', path: `/permissions/${p.id}` });

  return (
    <div className="space-y-5">
      <PageHeader
        title="Roles & permissions"
        subtitle="A role is a set of permissions. Each user has one role; changes apply right away."
        actions={manage && (
          <>
            <Button variant="secondary" onClick={() => setNewPermission(true)}>New permission</Button>
            <Button onClick={() => setEditing('new')}>New role</Button>
          </>
        )}
      />
      <FormError error={act.error} />

      <Q q={roles}>
        {(list) => (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {list.map((r) => (
              <Card key={r.id} className="flex flex-col p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-semibold text-ink-1">{r.name}</h2>
                    <p className="font-mono text-[11px] text-ink-3">{r.key}{r.isSystem && ' · built in'}</p>
                  </div>
                  {can(PERM.USERS_VIEW) ? (
                    <Link to={`/users?roleId=${r.id}`} className="tabular text-sm text-accent underline">{r.userCount} user{r.userCount === 1 ? '' : 's'}</Link>
                  ) : (
                    <span className="tabular text-sm text-ink-2">{r.userCount} user{r.userCount === 1 ? '' : 's'}</span>
                  )}
                </div>
                {r.description && <p className="mt-2 text-sm text-ink-2">{r.description}</p>}
                <p className="mt-2 text-xs text-ink-3">{r.locked ? 'Every permission' : r.permissions.length === 0 ? 'No console permissions: joins groups by invitation.' : `${r.permissions.length} permission${r.permissions.length === 1 ? '' : 's'}`}</p>
                {manage && (
                  <div className="mt-auto flex gap-2 pt-3">
                    <Button variant="secondary" onClick={() => setEditing(r)}>Edit</Button>
                    {!r.isSystem && <Button variant="ghost" onClick={() => removeRole(r)}>Delete</Button>}
                  </div>
                )}
              </Card>
            ))}
          </div>
        )}
      </Q>

      <Card>
        <CardHeader title="Permission matrix" subtitle={manage ? 'Tick a box to grant a permission to a role. The admin role always has everything.' : 'Which role can do what.'} />
        <Q
          q={{
            isPending: permissions.isPending || roles.isPending,
            error: permissions.error ?? roles.error,
            data: permissions.data && roles.data ? { perms: permissions.data, roles: roles.data } : undefined,
            refetch: () => Promise.all([permissions.refetch(), roles.refetch()]),
          }}
        >
          {({ perms, roles: rs }) => (
            <Table>
              <thead>
                <tr>
                  <th>Permission</th>
                  {rs.map((r) => <th key={r.id} className="text-center!">{r.name}</th>)}
                  {manage && <th />}
                </tr>
              </thead>
              <tbody>
                {grouped(perms).map(([group, list]) => [
                  <tr key={`g-${group}`} className="bg-surface-2/60">
                    <td colSpan={rs.length + 2} className="text-[11px] font-semibold tracking-wide text-ink-3 uppercase">{group}</td>
                  </tr>,
                  ...list.map((p) => (
                    <tr key={p.key}>
                      <td>
                        <span className="text-ink-1">{p.description ?? p.key}</span>
                        <span className="block font-mono text-[11px] text-ink-3">{p.key}{!p.isSystem && ' · custom'}</span>
                      </td>
                      {rs.map((r) => {
                        const on = r.permissions.includes(p.key);
                        if (!manage || r.locked) {
                          return (
                            <td key={r.id} className="text-center">
                              {on ? <span className="font-semibold text-good" aria-label={`${r.name} has ${p.key}`}>✓</span> : <span className="text-ink-3" aria-label={`${r.name} lacks ${p.key}`}>–</span>}
                            </td>
                          );
                        }
                        return (
                          <td key={r.id} className="text-center">
                            <input
                              type="checkbox"
                              aria-label={`${r.name}: ${p.key}`}
                              className="size-4 accent-[var(--accent)]"
                              checked={on}
                              disabled={act.isPending}
                              onChange={() => toggle(r, p.key)}
                            />
                          </td>
                        );
                      })}
                      {manage && <td className="text-right">{!p.isSystem && <Button variant="ghost" onClick={() => removePermission(p)}>Delete</Button>}</td>}
                    </tr>
                  )),
                ])}
              </tbody>
            </Table>
          )}
        </Q>
      </Card>
      <p className="text-xs text-ink-3">
        Group roles are separate: inside a group, its manager is the group's <Code>admin</Code> and investors are <Code>members</Code>. Those are set from each group's Members page.
      </p>

      {permissions.data && (
        <RoleModal role={editing === 'new' ? null : editing} permissions={permissions.data} open={editing !== null} onClose={() => setEditing(null)} />
      )}
      <PermissionModal open={newPermission} onClose={() => setNewPermission(false)} groups={groups} />
    </div>
  );
}
