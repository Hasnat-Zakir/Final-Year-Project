import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import AuthShell from '../../components/layout/AuthShell'
import Input from '../../components/ui/Input'
import Button from '../../components/ui/Button'
import useForm from '../../hooks/useForm'
import { homeFor, useAuth } from '../../context/AuthContext'

const ROLES = [['tourist', 'Tourist'], ['agency', 'Travel agency'], ['hotel_owner', 'Hotel / resort owner']]
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const TYPOS = { 'gmial.com': 'gmail.com', 'gmai.com': 'gmail.com', 'gmal.com': 'gmail.com', 'gamil.com': 'gmail.com', 'gmail.con': 'gmail.com', 'gmail.co': 'gmail.com', 'hotmial.com': 'hotmail.com', 'hotmail.con': 'hotmail.com', 'yaho.com': 'yahoo.com', 'yahoo.con': 'yahoo.com', 'outlok.com': 'outlook.com' }

// Checks the form in the browser first (clear, instant messages); the server checks again, including whether the email's domain can receive mail.
function check(v) {
  const e = {}
  const email = v.email.trim()
  if (!email) e.email = 'Email is required'
  else if (!EMAIL_RE.test(email)) e.email = 'Wrong email address. Please check it and try again.'
  else { const d = email.split('@')[1].toLowerCase(); if (TYPOS[d]) e.email = `Wrong email address. Did you mean ${email.split('@')[0]}@${TYPOS[d]}?` }
  if (!e.email && v.confirmEmail.trim().toLowerCase() !== email.toLowerCase()) e.confirmEmail = 'The two email addresses do not match'
  if (!v.password) e.password = 'Password is required'
  else if (v.password.length < 8 || !/[A-Za-z]/.test(v.password) || !/\d/.test(v.password)) e.password = 'Password needs at least 8 characters, with letters and numbers'
  if (!e.password && v.confirmPassword !== v.password) e.confirmPassword = 'The two passwords do not match'
  return e
}

export default function Register() {
  const { register } = useAuth()
  const nav = useNavigate()
  const loc = useLocation()
  const from = loc.state?.from // e.g. the planner or a trip the visitor was about to book
  const [touched, setTouched] = useState({})
  const f = useForm({ name: '', email: '', confirmEmail: '', phone: '', password: '', confirmPassword: '', role: 'tourist' }, async (v) => {
    setTouched({ email: true, confirmEmail: true, password: true, confirmPassword: true })
    const problems = check(v)
    if (Object.keys(problems).length) throw Object.assign(new Error('Please fix the highlighted fields'), { details: Object.entries(problems).map(([field, message]) => ({ field, message })) })
    const { confirmEmail, confirmPassword, ...body } = v // eslint-disable-line no-unused-vars
    if (!body.phone) delete body.phone
    const u = await register({ ...body, email: body.email.trim() })
    nav(from && u.role.name === 'tourist' ? from : homeFor(u), { replace: true })
  })
  const live = check(f.values)
  const err = (k) => f.errors[k] || (touched[k] ? live[k] : '')
  const blur = (k) => () => setTouched((t) => ({ ...t, [k]: true }))
  const matches = f.values.confirmPassword && f.values.confirmPassword === f.values.password && !live.password

  return (
    <AuthShell title="Create your account" subtitle="Join to plan trips, book tours and explore the culture of Gilgit-Baltistan.">
      {loc.state?.reason === 'plan' && (
        <p role="status" className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-amber-200">To plan your trip we need a free account with a valid email address, so we can reach you about your plan and bookings.</p>
      )}
      <form onSubmit={f.onSubmit} className="space-y-4" noValidate>
        <Input label="Full name" name="name" value={f.values.name} onChange={f.onChange} error={f.errors.name} required />
        <Input label="Email" name="email" type="email" autoComplete="email" inputMode="email" value={f.values.email} onChange={f.onChange} onBlur={blur('email')} error={err('email')} required />
        <Input label="Confirm email" name="confirmEmail" type="email" autoComplete="off" inputMode="email" value={f.values.confirmEmail} onChange={f.onChange} onBlur={blur('confirmEmail')} error={err('confirmEmail')} required />
        <Input label="Phone (optional)" name="phone" value={f.values.phone} onChange={f.onChange} error={f.errors.phone} />
        <Input label="Password" name="password" type="password" autoComplete="new-password" value={f.values.password} onChange={f.onChange} onBlur={blur('password')} error={err('password')} required />
        <p className="-mt-2 text-xs text-ink/60">At least 8 characters, with letters and numbers. Use the eye icon to check what you typed.</p>
        <Input label="Confirm password" name="confirmPassword" type="password" autoComplete="new-password" value={f.values.confirmPassword} onChange={f.onChange} onBlur={blur('confirmPassword')} error={err('confirmPassword')} required />
        {matches && <p className="-mt-2 text-xs font-medium text-green-700">✓ Passwords match</p>}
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
