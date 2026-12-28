import { Link, useLocation, useNavigate } from 'react-router-dom'
import AuthShell from '../../components/layout/AuthShell'
import Input from '../../components/ui/Input'
import Button from '../../components/ui/Button'
import useForm from '../../hooks/useForm'
import { homeFor, useAuth } from '../../context/AuthContext'

export default function Login() {
  const { login } = useAuth()
  const nav = useNavigate()
  const from = useLocation().state?.from
  const f = useForm({ email: '', password: '' }, async (v) => { const u = await login(v); nav(from || homeFor(u), { replace: true }) })
  return (
    <AuthShell title="Welcome back" subtitle="Log in to manage your trips and bookings.">
      <form onSubmit={f.onSubmit} className="space-y-4" noValidate>
        <Input label="Email" name="email" type="email" autoComplete="email" value={f.values.email} onChange={f.onChange} error={f.errors.email} required />
        <Input label="Password" name="password" type="password" autoComplete="current-password" value={f.values.password} onChange={f.onChange} error={f.errors.password} required />
        {f.formError && <p role="alert" className="text-sm text-red-700">{f.formError}</p>}
        <Button type="submit" loading={f.submitting} className="w-full">Log in</Button>
      </form>
      <div className="mt-4 flex justify-between text-sm">
        <Link to="/forgot-password" className="text-secondary">Forgot password?</Link>
        <Link to="/register" state={{ from }} className="text-secondary">Create account</Link>
      </div>
    </AuthShell>
  )
}
