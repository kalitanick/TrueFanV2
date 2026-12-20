import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { getMe } from '../spotify/api'
import { getAccessToken, login, logout } from '../spotify/auth'

type Status = 'loading' | 'loggedIn' | 'loggedOut'

interface AuthValue {
  status: Status
  displayName: string | null
  login: () => void
  disconnect: () => void
}

const AuthContext = createContext<AuthValue | null>(null)

/**
 * Holds login state for the whole app.
 * On load it finishes a Spotify redirect (?code=) or reuses a stored token,
 * then fetches the user's display name from GET /me.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading')
  const [displayName, setDisplayName] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const token = await getAccessToken()
        if (!token) {
          if (!cancelled) setStatus('loggedOut')
          return
        }
        const me = await getMe()
        if (cancelled) return
        setDisplayName(me.display_name ?? me.id)
        setStatus('loggedIn')
      } catch (e) {
        console.warn(e)
        if (!cancelled) setStatus('loggedOut')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const disconnect = useCallback(() => {
    logout()
    setDisplayName(null)
    setStatus('loggedOut')
  }, [])

  return (
    <AuthContext.Provider value={{ status, displayName, login: () => void login(), disconnect }}>
      {children}
    </AuthContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
