import { useState } from 'react'
import client from '../../api/client'
import useFetch from '../../hooks/useFetch'
import Input from '../../components/ui/Input'
import Button from '../../components/ui/Button'
import { useToast } from '../../components/ui/Toast'

export default function RolesPage() {
  const toast = useToast()
  const { data: roles, reload } = useFetch('/users/roles')
  const { data: perms } = useFetch('/users/permissions')
  const [draft, setDraft] = useState({ name: '', label: '' })

  const run = async (fn, msg) => { try { await fn(); toast(msg); reload() } catch (e) { toast(e.message, 'error') } }
  const toggle = (role, p) => {
    const next = role.permissions.includes(p) ? role.permissions.filter((x) => x !== p) : [...role.permissions, p]
    run(() => client.patch(`/users/roles/${role._id}`, { permissions: next }), 'Permissions updated')
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl">Roles &amp; permissions</h1>
      {roles?.map((r) => (
        <section key={r._id} className="card p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg">{r.label} <span className="text-xs text-ink/50">({r.name})</span></h2>
            {!r.isSystem && <button className="text-sm text-red-700" onClick={() => run(() => client.delete(`/users/roles/${r._id}`), 'Role deleted')}>Delete</button>}
          </div>
          {r.permissions.includes('*') ? <p className="mt-2 text-sm">Full access (cannot be edited).</p> : (
            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {perms?.map((p) => (
                <label key={p} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={r.permissions.includes(p)} onChange={() => toggle(r, p)} /> {p}
                </label>
              ))}
            </div>
          )}
        </section>
      ))}
      <form className="card flex flex-wrap items-end gap-3 p-4" onSubmit={(e) => { e.preventDefault(); run(async () => { await client.post('/users/roles', { ...draft, permissions: [] }); setDraft({ name: '', label: '' }) }, 'Role created') }}>
        <Input label="Key (a-z, _)" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} required />
        <Input label="Label" value={draft.label} onChange={(e) => setDraft({ ...draft, label: e.target.value })} required />
        <Button type="submit">Add role</Button>
      </form>
    </div>
  )
}
