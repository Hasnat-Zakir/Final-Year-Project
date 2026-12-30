export default function AuthShell({ title, subtitle, children }) {
  return (
    <section className="container-page flex justify-center py-12">
      <div className="card w-full max-w-md p-6 sm:p-8">
        <img src="/logo.png" alt="Gilgit-Baltistan Tourism" className="mb-3 h-20 w-auto object-contain" />
        <h1 className="text-2xl text-primary">{title}</h1>
        {subtitle && <p className="mt-1 mb-5 text-sm text-ink/70">{subtitle}</p>}
        {children}
      </div>
    </section>
  )
}
