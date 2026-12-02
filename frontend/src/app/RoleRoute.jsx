import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import Skeleton from '../components/ui/Skeleton'

// roles: allowed role names; perm: required permission. Omit both to require any logged-in user.
export default function RoleRoute({ roles, perm }) {
  const { user, loading, can } = useAuth()
  const loc = useLocation()
  if (loading) return <div className="container-page py-10"><Skeleton className="h-32 w-full" /></div>
  if (!user) return <Navigate to="/login" state={{ from: loc.pathname }} replace />
  if ((roles && !roles.includes(user.role.name)) || (perm && !can(perm))) return <Navigate to="/" replace />
  return <Outlet />
}
