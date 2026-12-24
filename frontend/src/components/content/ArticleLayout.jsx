import Slideshow from './Slideshow'

// Magazine-style detail page used everywhere on the site: the story is on the left,
// the pictures stay in view on the right. `below` holds full-width extras (cards, maps, booking...).
export default function ArticleLayout({ eyebrow, title, lead, chips, images = [], alt, side, below, children }) {
  const pics = images.filter(Boolean)
  return (
    <article className="container-page py-8 sm:py-12">
      <div className="grid items-start gap-8 lg:grid-cols-12 lg:gap-12">
        <div className="order-2 min-w-0 lg:order-1 lg:col-span-7">
          {eyebrow && <div className="text-sm text-secondary">{eyebrow}</div>}
          <h1 className="mt-1 text-3xl leading-tight text-primary sm:text-4xl lg:text-5xl">{title}</h1>
          {lead && <p className="mt-4 text-lg leading-relaxed text-ink/80">{lead}</p>}
          {chips}
          <div className="mt-6 space-y-6 [&_h2]:mt-6 [&_h2]:text-2xl [&_img]:rounded-xl [&_ul]:list-disc [&_ul]:pl-5">{children}</div>
        </div>
        {(pics.length > 0 || side) && (
          <aside className="order-1 space-y-4 lg:order-2 lg:col-span-5 lg:sticky lg:top-24">
            {pics.length > 0 && <Slideshow items={pics} alt={alt || title} className="aspect-[4/3] rounded-2xl shadow-xl" />}
            {side}
          </aside>
        )}
      </div>
      {below && <div className="mt-12 border-t border-sand pt-2">{below}</div>}
    </article>
  )
}

export const Body = ({ html }) => html ? <div className="space-y-4 leading-relaxed" dangerouslySetInnerHTML={{ __html: html }} /> : null
export const Facts = ({ items }) => {
  const rows = items.filter((f) => f.value)
  return rows.length ? <dl className="grid gap-4 rounded-xl bg-sand/40 p-5 sm:grid-cols-2">{rows.map((f) => <div key={f.label}><dt className="text-xs uppercase tracking-wide text-ink/60">{f.label}</dt><dd className="mt-0.5">{f.value}</dd></div>)}</dl> : null
}
