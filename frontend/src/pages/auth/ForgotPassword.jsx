import { useState } from 'react'
import { Link } from 'react-router-dom'
import AuthShell from '../../components/layout/AuthShell'
import Input from '../../components/ui/Input'
import Button from '../../components/ui/Button'
import useForm from '../../hooks/useForm'
import client from '../../api/client'

export default function ForgotPassword() {
  const [sent, setSent] = useState(false)
  const f = useForm({ email: '' }, async (v) => { await client.post('/auth/forgot-password', v); setSent(true) })
  return (
    <AuthShell title="Forgot password" subtitle="Enter your email and we will send a reset link.">
      {sent ? <p className="text-sm">If that email is registered, a reset link has been sent. It expires in 1 hour.</p> : (
        <form onSubmit={f.onSubmit} className="space-y-4" noValidate>
          <Input label="Email" name="email" type="email" value={f.values.email} onChange={f.onChange} error={f.errors.email} required />
          {f.formError && <p role="alert" className="text-sm text-red-700">{f.formError}</p>}
          <Button type="submit" loading={f.submitting} className="w-full">Send reset link</Button>
        </form>
      )}
      <p className="mt-4 text-sm"><Link to="/login" className="text-secondary">Back to login</Link></p>
    </AuthShell>
  )
}
