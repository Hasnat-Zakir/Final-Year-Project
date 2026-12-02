import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Input from '../../components/ui/Input'
import Button from '../../components/ui/Button'

export default function AdminTracking() {
  const [code, setCode] = useState('')
  const nav = useNavigate()
  return (
    <form onSubmit={(e) => { e.preventDefault(); nav(`/admin/trips/${code.trim().toUpperCase()}`) }} className="card max-w-md space-y-3 p-5">
      <h1 className="text-2xl">Live trip viewer</h1>
      <p className="text-sm text-ink/70">Enter a Trip ID to watch a trip. Only positions travellers have consented to share are shown.</p>
      <Input label="Trip ID" value={code} onChange={(e) => setCode(e.target.value)} placeholder="GB-2026-ABC234" required />
      <Button type="submit">Open</Button>
    </form>
  )
}
