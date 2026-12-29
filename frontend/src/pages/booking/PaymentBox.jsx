import { useState } from 'react'
import client from '../../api/client'
import useFetch from '../../hooks/useFetch'
import Input from '../../components/ui/Input'
import Button from '../../components/ui/Button'
import { useToast } from '../../components/ui/Toast'
import { METHOD_LABEL } from '../../constants/booking'
import { money } from '../../constants/accommodation'

// Shows where to send money, then collects transaction ID + receipt screenshot. Never asks for PINs/OTPs/cards.
export default function PaymentBox({ booking, onDone }) {
  const toast = useToast()
  const { data: methods, loading } = useFetch('/payment-methods')
  const [method, setMethod] = useState('')
  const [ref, setRef] = useState('')
  const [file, setFile] = useState(null)
  const [busy, setBusy] = useState(false)
  const m = methods?.find((x) => x.type === method)

  const submit = async (e) => {
    e.preventDefault(); setBusy(true)
    const fd = new FormData(); fd.append('method', method); fd.append('transactionRef', ref); fd.append('file', file)
    try { await client.post(`/bookings/${booking._id}/payments`, fd); toast('Payment submitted for verification'); onDone() } catch (er) { toast(er.message, 'error') } finally { setBusy(false) }
  }

  if (loading) return <p className="text-sm">Loading payment options…</p>
  if (!methods?.length) return <p className="text-sm text-red-700">No payment method is available right now. Please contact the agency.</p>
  return (
    <form onSubmit={submit} className="mt-3 space-y-3 rounded-lg bg-sand/40 p-4">
      <p className="text-sm">Send exactly <strong>{money(booking.totalAmount)}</strong> using one of the accounts below, then enter the transaction ID and upload a screenshot of your receipt. <strong>Never share your PIN, OTP or card details.</strong></p>
      <div className="flex flex-wrap gap-4">{methods.map((x) => (
        <label key={x.type} className="flex items-center gap-2 text-sm"><input type="radio" name="method" value={x.type} checked={method === x.type} onChange={() => setMethod(x.type)} required />{METHOD_LABEL[x.type]}</label>))}</div>
      {m && (
        <div className="rounded-lg bg-white p-3 text-sm">
          <p>Account title: <strong>{m.accountTitle}</strong></p>
          <p>{m.type === 'bank_transfer' ? 'Account number' : 'Mobile number'}: <strong>{m.accountNumber}</strong></p>
          {m.bankName && <p>Bank: {m.bankName}{m.branch ? `, ${m.branch}` : ''}</p>}
          {m.iban && <p>IBAN: {m.iban}</p>}
          {m.instructions && <p className="mt-1 whitespace-pre-line text-ink/70">{m.instructions}</p>}
          {m.qrImage && <img src={m.qrImage} alt={`${METHOD_LABEL[m.type]} QR code`} className="mt-2 h-32 w-32" />}
        </div>
      )}
      <Input label="Transaction ID" value={ref} onChange={(e) => setRef(e.target.value)} required placeholder="e.g. 12345678901" />
      <div><label className="mb-1 block text-sm font-medium">Receipt screenshot (image or PDF, max 8 MB)</label>
        <input type="file" accept="image/*,application/pdf" required onChange={(e) => setFile(e.target.files[0])} className="text-sm" /></div>
      <Button type="submit" loading={busy} disabled={!method || !file}>Submit payment</Button>
      {(!method || !file) && <p className="text-xs text-ink/60">To continue: {[!method && 'choose a payment method', !file && 'upload your receipt'].filter(Boolean).join(' and ')}.</p>}
    </form>
  )
}
