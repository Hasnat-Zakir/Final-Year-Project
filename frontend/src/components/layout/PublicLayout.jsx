import { Outlet, useLocation } from 'react-router-dom'
import Navbar from './Navbar'
import Footer from './Footer'
import ScrollProgress from './ScrollProgress'
import useScrollReveal from '../../hooks/useScrollReveal'

export default function PublicLayout() {
  const { pathname } = useLocation()
  useScrollReveal('#main', pathname !== '/map')
  return (
    <div className="public-fx flex min-h-screen flex-col">
      <ScrollProgress />
      <Navbar />
      <main id="main" className="flex-1"><div key={pathname} className="page-fade"><Outlet /></div></main>
      <Footer />
    </div>
  )
}
