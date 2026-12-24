import { useState } from 'react'
import client from '../../api/client'
import useFetch from '../../hooks/useFetch'
import Input from '../../components/ui/Input'
import Button from '../../components/ui/Button'
import ImagePicker from '../../components/cms/ImagePicker'
import { useToast } from '../../components/ui/Toast'
import { METHOD_LABEL } from '../../constants/booking'

function MethodCard({ m, onSaved }) {
  const toast = useToast()
  const bank = m.type === 'bank_transfer'
  const [v, setV] = useState({ enabled: !!m.enabled, accountTitle: m.accountTitle || '', accountNumber: m.accountNumber || '', bankName: m.bankName || '', iban: m.iban || '', branch: m.branch || '', instructions: m.instructions || '', qrImage: m.qrImage || '' })
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setV({ ...v, [k]: e.target.value })
  const save = async (e) => {
    e.preventDefault(); setBusy(true)
    try { await client.put(`/payment-methods/${m.type}`, v); toast(`${METHOD_LABEL[m.type]} saved`); onSaved() } catch (er) { toast(er.message, 'error') } finally { setBusy(false) }
  }
  return (
    <form onSubmit={save} className="card space-y-3 p-4">
      <div className="flex items-center justify-between"><h2 className="text-lg">{METHOD_LABEL[m.type]}</h2>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={v.enabled} onChange={(e) => setV({ ...v, enabled: e.target.checked })} />Enabled for tourists</label></div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Input label="Account title" value={v.accountTitle} onChange={set('accountTitle')} />
        <Input label={bank ? 'Account number' : 'Mobile account number'} value={v.accountNumber} onChange={set('accountNumber')} placeholder={bank ? '' : '03001234567'} />
        {bank && <><Input label="Bank name" value={v.bankName} onChange={set('bankName')} /><Input label="Branch" value={v.branch} onChange={set('branch')} />
          <Input className="sm:col-span-2" label="IBAN (optional)" value={v.iban} onChange={set('iban')} placeholder="PK00XXXX0000000000000000" /></>}
      </div>
      <div><label className="mb-1 block text-sm font-medium">Instructions shown to tourists</label>
        <textarea rows={2} value={v.instructions} onChange={set('instructions')} className="w-full rounded-lg border border-sand bg-white px-3 py-2 text-sm" /></div>
      <ImagePicker label="QR code (optional)" value={v.qrImage} onChange={(url) => setV({ ...v, qrImage: url })} folder="payment-methods" />
      <Button type="submit" loading={busy}>Save</Button>
    </form>
  )
}

export default function PaymentMethodsPage() {
  const { data, loading, reload } = useFetch('/payment-methods/manage')
  return (
    <div className="max-w-3xl space-y-4">
      <h1 className="text-2xl">Payment methods</h1>
      <p className="text-sm text-ink/70">Accounts where tourists send manual payments. Only enabled methods are shown to tourists. Payments are never verified automatically.</p>
      {loading ? <p>Loading…</p> : data?.map((m) => <MethodCard key={m.type + (m.updatedAt || '')} m={m} onSaved={reload} />)}
    </div>
  )
}
