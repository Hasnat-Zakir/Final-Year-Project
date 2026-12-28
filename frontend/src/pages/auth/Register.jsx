import { Link, useLocation, useNavigate } from 'react-router-dom'
import AuthShell from '../../components/layout/AuthShell'
import Input from '../../components/ui/Input'
import Button from '../../components/ui/Button'
import useForm from '../../hooks/useForm'
import { homeFor, useAuth } from '../../context/AuthContext'

const ROLES = [['tourist', 'Tourist'], ['agency', 'Travel agency'], ['hotel_owner', 'Hotel / resort owner']]

export default function Register() {
  const { register } = useAuth()
  const nav = useNavigate()
  const from = useLocation().state?.from // e.g. a trip the visitor was about to book
  const f = useForm({ name: '', email: '', phone: '', password: '', role: 'tourist' }, async (v) => {
    const body = { ...v }; if (!body.phone) delete body.phone
    { const u = await register(body); nav(from && u.role.name === 'tourist' ? from : homeFor(u), { replace: true }) }
  })
  return (
    <AuthShell title="Create your account" subtitle="Join to plan trips, book tours and explore the culture of Gilgit-Baltistan.">
      <form onSubmit={f.onSubmit} className="space-y-4" noValidate>
        <Input label="Full name" name="name" value={f.values.name} onChange={f.onChange} error={f.errors.name} required />
        <Input label="Email" name="email" type="email" autoComplete="email" value={f.values.email} onChange={f.onChange} error={f.errors.email} required />
        <Input label="Phone (optional)" name="phone" value={f.values.phone} onChange={f.onChange} error={f.errors.phone} />
        <Input label="Password" name="password" type="password" autoComplete="new-password" value={f.values.password} onChange={f.onChange} error={f.errors.password} required />
        <p className="-mt-2 text-xs text-ink/60">At least 8 characters, with letters and numbers.</p>
        <div>
          <label htmlFor="role" className="mb-1 block text-sm font-medium">I am a</label>
          <select id="role" name="role" value={f.values.role} onChange={f.onChange} className="w-full rounded-lg border border-sand bg-white px-3 py-2 text-sm">
            {ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        {f.formError && <p role="alert" className="text-sm text-red-700">{f.formError}</p>}
        <Button type="submit" loading={f.submitting} className="w-full">Register</Button>
      </form>
      <p className="mt-4 text-sm">Already registered? <Link to="/login" state={{ from }} className="text-secondary">Log in</Link></p>
    </AuthShell>
  )
}
