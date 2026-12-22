import type { ReactElement } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import { useAuth } from './auth/AuthContext'
import HowItWorksPage from './pages/HowItWorksPage'
import LoginPage from './pages/LoginPage'
import PlaceholderPage from './pages/PlaceholderPage'
import ResultsPage from './pages/ResultsPage'
import SearchPage from './pages/SearchPage'
import { HOW_PATH } from './routes'

/** Shows `page` only when the auth status matches; otherwise redirects. */
function Gate({ need, page }: { need: 'loggedIn' | 'loggedOut'; page: ReactElement }) {
  const { status } = useAuth()
  if (status === 'loading') return null
  if (status !== need) return <Navigate to={need === 'loggedIn' ? '/' : '/search'} replace />
  return page
}

export default function App() {
  return (
    <Routes>
      {/* "/" is also the Spotify redirect URI; AuthProvider handles ?code= there. */}
      <Route path="/" element={<Gate need="loggedOut" page={<LoginPage />} />} />
      <Route path="/search" element={<Gate need="loggedIn" page={<SearchPage />} />} />
      <Route path="/artist/:id" element={<Gate need="loggedIn" page={<ResultsPage />} />} />
      {/* Open to everyone, logged in or not (Nick). */}
      <Route path={HOW_PATH} element={<HowItWorksPage />} />
      <Route path="/privacy" element={<PlaceholderPage title="Privacy Policy" />} />
      <Route path="/terms" element={<PlaceholderPage title="Terms of Use" />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
