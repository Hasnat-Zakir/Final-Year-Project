import { useAuth } from '../context/AuthContext'

export default function DashboardHome({ blurb }) {
  const { user } = useAuth()
  return (
    <div>
      <h1 className="text-2xl">Welcome, {user.name}</h1>
      <p className="mt-2 max-w-xl text-sm text-ink/70">{blurb}</p>
    </div>
  )
}
