import { Link, NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import NotificationBell from '../engage/NotificationBell'
import { useSettings } from '../../context/SettingsContext'

// links: [{ to, label, perm? }]; links with `perm` show only to users holding that permission.
export default function DashboardLayout({ title, links }) {
  const { can } = useAuth()
  const { settings } = useSettings()
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="border-b border-sand bg-white p-4 md:sticky md:top-0 md:h-screen md:w-60 md:shrink-0 md:self-start md:overflow-y-auto md:border-b-0 md:border-r">
        <Link to="/" aria-label="Back to the website" className="mb-3 block"><img src={settings.logo || '/logo.png'} alt="GB Tourism, Gilgit-Baltistan" className="h-16 w-auto object-contain" /></Link>
        <h2 className="mb-4 font-serif text-lg text-primary">{title}</h2>
        <nav className="flex gap-2 overflow-x-auto md:flex-col" aria-label={title}>
          {links.filter((l) => !l.perm || can(l.perm)).map((l) => (
            <NavLink key={l.to} to={l.to} end className={({ isActive }) => `whitespace-nowrap rounded-lg px-3 py-2 text-sm ${isActive ? 'bg-primary text-white' : 'hover:bg-sand/60'}`}>{l.label}</NavLink>
          ))}
        </nav>
      </aside>
      <main className="min-w-0 flex-1 p-4 sm:p-6">
        <div className="mb-2 flex justify-end"><NotificationBell basePath={links[0].to} /></div>
        <Outlet />
      </main>
    </div>
  )
}
