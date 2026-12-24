import { useEffect, useState } from 'react'

// A media item is an image URL or a YouTube link (pasted in the admin image picker).
const YT = /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/
export const youtubeId = (url) => String(url || '').match(YT)?.[1] || null
export const isVideo = (url) => !!youtubeId(url)
// Picture to show for any media item: the image itself, or the YouTube thumbnail for a video.
export const thumbOf = (url) => (isVideo(url) ? `https://img.youtube.com/vi/${youtubeId(url)}/hqdefault.jpg` : url)

// Full-width slideshow for detail pages. One item shows as a plain banner; several slide every
// few seconds, pause on hover/focus or while a video is showing, and can be moved with arrows or dots.
export default function Slideshow({ items = [], alt = '', className = 'h-72 sm:h-96', interval = 5000 }) {
  const media = [...new Set(items.filter(Boolean))]
  const [i, setI] = useState(0)
  const [paused, setPaused] = useState(false)
  const n = media.length
  const current = media[i % (n || 1)]

  useEffect(() => {
    if (n < 2 || paused || isVideo(current) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    const t = setTimeout(() => setI((x) => (x + 1) % n), interval)
    return () => clearTimeout(t)
  }, [i, n, paused, current, interval])

  if (!n) return null
  const go = (d) => setI((x) => (x + d + n) % n)
  return (
    <div className={`relative w-full overflow-hidden bg-ink/90 ${className}`} role="region" aria-roledescription="carousel" aria-label={alt || 'Photos'}
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      {media.map((src, k) => (
        <div key={src} className={`absolute inset-0 transition-opacity duration-700 ${k === i ? 'opacity-100' : 'pointer-events-none opacity-0'}`} aria-hidden={k !== i}>
          {isVideo(src)
            ? (k === i && <iframe title={`${alt} video`} src={`https://www.youtube-nocookie.com/embed/${youtubeId(src)}`} className="h-full w-full" allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen />)
            : <img src={src} alt={k === 0 ? alt : ''} loading={k === 0 ? 'eager' : 'lazy'} className="h-full w-full object-cover" />}
        </div>
      ))}
      {n > 1 && <>
        <button type="button" onClick={() => go(-1)} aria-label="Previous" className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-black/40 px-3 py-1.5 text-xl text-white hover:bg-black/60">‹</button>
        <button type="button" onClick={() => go(1)} aria-label="Next" className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-black/40 px-3 py-1.5 text-xl text-white hover:bg-black/60">›</button>
        <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-2">
          {media.map((src, k) => (
            <button key={src} type="button" onClick={() => setI(k)} aria-label={`Show ${isVideo(src) ? 'video' : 'photo'} ${k + 1} of ${n}`}
              className={`h-2.5 rounded-full transition-all ${k === i ? 'w-6 bg-white' : 'w-2.5 bg-white/60 hover:bg-white/90'}`} />
          ))}
        </div>
      </>}
    </div>
  )
}
