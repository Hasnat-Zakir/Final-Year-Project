import Input from '../components/ui/Input'
import Button from '../components/ui/Button'
import { useToast } from '../components/ui/Toast'
import useForm from '../hooks/useForm'
import client from '../api/client'
import { useAuth } from '../context/AuthContext'

export default function ProfilePage() {
  const { user, setUser, logout } = useAuth()
  const toast = useToast()
  const profile = useForm({
    name: user.name, phone: user.phone || '', ecName: user.emergencyContact?.name || '', ecPhone: user.emergencyContact?.phone || '',
  }, async (v) => {
    const r = await client.patch('/auth/me', { name: v.name, phone: v.phone, emergencyContact: { name: v.ecName, phone: v.ecPhone } })
    setUser(r.data); toast('Profile updated')
  })
  const pw = useForm({ currentPassword: '', newPassword: '', confirmPassword: '' }, async (v) => {
    if (v.confirmPassword !== v.newPassword) throw Object.assign(new Error('The two passwords do not match'), { details: [{ field: 'confirmPassword', message: 'The two passwords do not match' }] })
    await client.post('/auth/change-password', { currentPassword: v.currentPassword, newPassword: v.newPassword }); toast('Password changed. Please log in again.'); await logout()
  })
  return (
    <div className="max-w-xl space-y-8">
      <form onSubmit={profile.onSubmit} className="card space-y-4 p-6" noValidate>
        <h1 className="text-2xl">Profile</h1>
        <p className="text-sm text-ink/70">{user.email} · {user.role.label}</p>
        <Input label="Full name" name="name" value={profile.values.name} onChange={profile.onChange} error={profile.errors.name} />
        <Input label="Phone" name="phone" value={profile.values.phone} onChange={profile.onChange} error={profile.errors.phone} />
        <fieldset className="grid gap-4 sm:grid-cols-2">
          <legend className="mb-1 text-sm font-medium">Emergency contact (used only for SOS, with your permission)</legend>
          <Input label="Name" name="ecName" value={profile.values.ecName} onChange={profile.onChange} />
          <Input label="Phone" name="ecPhone" value={profile.values.ecPhone} onChange={profile.onChange} />
        </fieldset>
        {profile.formError && <p role="alert" className="text-sm text-red-700">{profile.formError}</p>}
        <Button type="submit" loading={profile.submitting}>Save profile</Button>
      </form>
      <form onSubmit={pw.onSubmit} className="card space-y-4 p-6" noValidate>
        <h2 className="text-xl">Change password</h2>
        <Input label="Current password" name="currentPassword" type="password" autoComplete="current-password" value={pw.values.currentPassword} onChange={pw.onChange} />
        <Input label="New password" name="newPassword" type="password" autoComplete="new-password" value={pw.values.newPassword} onChange={pw.onChange} error={pw.errors.newPassword} />
        <Input label="Confirm new password" name="confirmPassword" type="password" autoComplete="new-password" value={pw.values.confirmPassword} onChange={pw.onChange} error={pw.errors.confirmPassword} />
        {pw.formError && <p role="alert" className="text-sm text-red-700">{pw.formError}</p>}
        <Button type="submit" loading={pw.submitting}>Change password</Button>
      </form>
    </div>
  )
}
