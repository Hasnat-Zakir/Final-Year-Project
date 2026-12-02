import { useEffect, useState } from 'react'
import client from '../../api/client'
import useFetch from '../../hooks/useFetch'
import useDebounce from '../../hooks/useDebounce'
import Input from '../../components/ui/Input'
import Pagination from '../../components/ui/Pagination'
import Skeleton from '../../components/ui/Skeleton'
import { useToast } from '../../components/ui/Toast'
import { useAuth } from '../../context/AuthContext'

export default function UsersPage() {
  const { user: me, can } = useAuth()
  const toast = useToast()
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const dq = useDebounce(q)
  useEffect(() => setPage(1), [dq])
  const { data, meta, loading, error, reload } = useFetch('/users', { q: dq || undefined, page, limit: 15 })
  const { data: roles } = useFetch('/users/roles')
  const canWrite = can('user:write')

  const act = async (fn, msg) => { try { await fn(); toast(msg); reload() } catch (e) { toast(e.message, 'error') } }

  return (
    <div>
      <h1 className="mb-4 text-2xl">Users</h1>
      <Input aria-label="Search users" placeholder="Search name or email" value={q} onChange={(e) => setQ(e.target.value)} className="mb-4 max-w-sm" />
      {error && <p role="alert" className="text-red-700">{error}</p>}
      <div className="card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-sand/50"><tr><th className="p-3">Name</th><th className="p-3">Email</th><th className="p-3">Role</th><th className="p-3">Status</th><th className="p-3" /></tr></thead>
          <tbody>
            {loading && <tr><td colSpan={5} className="p-3"><Skeleton className="h-6" /></td></tr>}
            {data?.map((u) => (
              <tr key={u._id} className="border-t border-sand">
                <td className="p-3">{u.name}</td><td className="p-3">{u.email}</td>
                <td className="p-3">
                  {canWrite && u._id !== me._id ? (
                    <select aria-label={`Role for ${u.name}`} value={u.role.name} className="rounded border border-sand bg-white p-1"
                      onChange={(e) => act(() => client.patch(`/users/${u._id}`, { role: e.target.value }), 'Role updated')}>
                      {roles?.map((r) => <option key={r._id} value={r.name}>{r.label}</option>)}
                    </select>
                  ) : u.role.label}
                </td>
                <td className="p-3"><span className={u.status === 'active' ? 'text-primary' : 'text-red-700'}>{u.status}</span></td>
                <td className="p-3 text-right">
                  {canWrite && u._id !== me._id && (
                    <>
                      <button className="mr-3 text-secondary" onClick={() => act(() => client.patch(`/users/${u._id}`, { status: u.status === 'active' ? 'suspended' : 'active' }), 'Status updated')}>
                        {u.status === 'active' ? 'Suspend' : 'Activate'}
                      </button>
                      <button className="text-red-700" onClick={() => window.confirm(`Delete ${u.name}?`) && act(() => client.delete(`/users/${u._id}`), 'User deleted')}>Delete</button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination meta={meta} onChange={setPage} />
    </div>
  )
}
