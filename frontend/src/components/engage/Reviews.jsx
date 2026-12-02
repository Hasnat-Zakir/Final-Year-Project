import { useState } from 'react'
import client from '../../api/client'
import useFetch from '../../hooks/useFetch'
import { useAuth } from '../../context/AuthContext'
import Button from '../ui/Button'
import Pagination from '../ui/Pagination'
import { useToast } from '../ui/Toast'

export const Stars = ({ value }) => <span aria-label={`${value} out of 5`} className="text-amber-500">{'★'.repeat(Math.round(value))}<span className="text-ink/20">{'★'.repeat(5 - Math.round(value))}</span></span>

// Reviews for a property or agency. Only travellers with a completed stay/tour can write one.
export default function Reviews({ targetType, target }) {
  const { user } = useAuth()
  const toast = useToast()
  const [page, setPage] = useState(1)
  const { data, meta, reload } = useFetch('/reviews', { targetType, target, page, limit: 5 })
  const tourist = user?.role?.name === 'tourist'
  const { data: elig, reload: reloadElig } = useFetch(tourist ? '/reviews/eligibility' : null, { targetType, target })
  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)
  const s = meta?.summary

  const submit = async (e) => {
    e.preventDefault(); setBusy(true)
    try { await client.post('/reviews', { targetType, target, rating, comment }); toast('Thanks for your review'); setComment(''); reload(); reloadElig() } catch (er) { toast(er.message, 'error') } finally { setBusy(false) }
  }
  const remove = async (id) => { if (window.confirm('Delete your review?')) try { await client.delete(`/reviews/${id}`); reload(); reloadElig() } catch (er) { toast(er.message, 'error') } }

  return (
    <section className="mt-10" aria-labelledby="reviews-h">
      <h2 id="reviews-h" className="text-2xl">Reviews</h2>
      {s?.count > 0 ? <p className="mt-1 flex items-center gap-2"><Stars value={s.avg} /> <strong>{s.avg}</strong> <span className="text-sm text-ink/60">({s.count} review{s.count > 1 ? 's' : ''}, from verified guests)</span></p> : <p className="mt-1 text-sm text-ink/60">No reviews yet.</p>}
      <ul className="mt-4 space-y-3">
        {data?.map((r) => (
          <li key={r._id} className="card p-4">
            <p><Stars value={r.rating} /> <span className="ml-2 text-sm font-medium">{r.author}</span> <span className="text-xs text-ink/50">{new Date(r.createdAt).toLocaleDateString()}</span></p>
            {r.comment && <p className="mt-1 text-sm">{r.comment}</p>}
            {user && r.authorId === user._id && <button className="mt-1 text-xs text-red-700" onClick={() => remove(r._id)}>Delete my review</button>}
          </li>))}
      </ul>
      <Pagination meta={meta} onChange={setPage} />
      {tourist && elig?.canReview && (
        <form onSubmit={submit} className="mt-4 max-w-lg space-y-2 rounded-xl border border-sand p-4">
          <h3 className="text-lg">Write a review</h3>
          <label className="block text-sm">Rating <select value={rating} onChange={(e) => setRating(Number(e.target.value))} className="ml-2 rounded border border-sand px-2 py-1">{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} ★</option>)}</select></label>
          <textarea rows={3} maxLength={1500} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Share your experience" aria-label="Your review" className="w-full rounded-lg border border-sand px-3 py-2 text-sm" />
          <Button type="submit" loading={busy}>Post review</Button>
        </form>)}
      {tourist && elig && !elig.canReview && elig.reason && <p className="mt-3 text-sm text-ink/60">{elig.reason}</p>}
    </section>
  )
}
