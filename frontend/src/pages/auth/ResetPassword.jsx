import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import AuthShell from '../../components/layout/AuthShell'
import Input from '../../components/ui/Input'
import Button from '../../components/ui/Button'
import useForm from '../../hooks/useForm'
import client from '../../api/client'

export default function ResetPassword() {
  const token = useSearchParams()[0].get('token') || ''
  const [done, setDone] = useState(false)
  const f = useForm({ password: '', confirmPassword: '' }, async (v) => {
    if (v.confirmPassword !== v.password) throw Object.assign(new Error('The two passwords do not match'), { details: [{ field: 'confirmPassword', message: 'The two passwords do not match' }] })
    await client.post('/auth/reset-password', { token, password: v.password }); setDone(true) })
  return (
    <AuthShell title="Set a new password">
      {done ? <p className="text-sm">Password updated. <Link to="/login" className="text-secondary">Log in</Link></p> : (
        <form onSubmit={f.onSubmit} className="space-y-4" noValidate>
          <Input label="New password" name="password" type="password" autoComplete="new-password" value={f.values.password} onChange={f.onChange} error={f.errors.password} required />
          <Input label="Confirm new password" name="confirmPassword" type="password" autoComplete="new-password" value={f.values.confirmPassword} onChange={f.onChange} error={f.errors.confirmPassword} required />
          {f.formError && <p role="alert" className="text-sm text-red-700">{f.formError}</p>}
          <Button type="submit" loading={f.submitting} disabled={!token} className="w-full">Update password</Button>
          {!token && <p role="alert" className="text-sm text-red-700">This reset link is incomplete or expired. Please request a new password reset email.</p>}
        </form>
      )}
    </AuthShell>
  )
}
