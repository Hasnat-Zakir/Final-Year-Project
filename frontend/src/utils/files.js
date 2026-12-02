import client from '../api/client'

// Opens an authenticated private file (e.g. a verification document) in a new tab.
export async function openPrivateFile(url) {
  const blob = await client.get(url, { responseType: 'blob' })
  const href = URL.createObjectURL(blob)
  window.open(href, '_blank', 'noopener')
  setTimeout(() => URL.revokeObjectURL(href), 60000)
}
