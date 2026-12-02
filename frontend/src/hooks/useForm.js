import { useState } from 'react'

// Minimal form helper: values, field errors from API `details`, submit state.
export default function useForm(initial, submitFn) {
  const [values, setValues] = useState(initial)
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const onChange = (e) => setValues((v) => ({ ...v, [e.target.name]: e.target.value }))
  const onSubmit = async (e) => {
    e.preventDefault()
    setErrors({}); setFormError(''); setSubmitting(true)
    try { await submitFn(values) } catch (err) {
      setFormError(err.message)
      if (err.details) setErrors(Object.fromEntries(err.details.map((d) => [d.field, d.message])))
    } finally { setSubmitting(false) }
  }
  return { values, errors, formError, submitting, onChange, onSubmit, setValues }
}
