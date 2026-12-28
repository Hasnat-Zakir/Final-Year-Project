import { BrowserRouter } from 'react-router-dom'
import { SettingsProvider } from './context/SettingsContext'
import { AuthProvider } from './context/AuthContext'
import { ToastProvider } from './components/ui/Toast'
import AppRouter from './app/router'
import RouteSeo from './components/RouteSeo'
import ScrollToTop from './components/ScrollToTop'
import LiveAlerts from './components/engage/LiveAlerts'

export default function App() {
  return (
    <BrowserRouter>
      <RouteSeo />
      <ScrollToTop />
      <SettingsProvider>
        <AuthProvider>
          <ToastProvider>
            <LiveAlerts />
            <AppRouter />
          </ToastProvider>
        </AuthProvider>
      </SettingsProvider>
    </BrowserRouter>
  )
}
