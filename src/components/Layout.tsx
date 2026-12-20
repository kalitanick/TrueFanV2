import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import SpotifyLogo from './SpotifyLogo'
import styles from './Layout.module.css'

/** TrueFan's own logo. Must not be green or circular (Spotify guidelines). */
export function TrueFanLogo() {
  return (
    <Link to="/" className={styles.brand}>
      <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
        <rect x="1" y="1" width="26" height="26" rx="7" fill="#F4F1EA" />
        <path d="M8.5 9h11M14 9v11" fill="none" stroke="#17120F" strokeWidth="3.2" strokeLinecap="round" />
      </svg>
      <span>TrueFan</span>
    </Link>
  )
}

/** Page frame: header, main content, footer. */
export default function Layout({ children, showAffiliation = false }: { children: ReactNode; showAffiliation?: boolean }) {
  const { status, displayName, disconnect } = useAuth()
  const loggedIn = status === 'loggedIn'

  return (
    <>
      <header className={`${styles.header} ${loggedIn ? styles.headerDivided : ''}`}>
        <TrueFanLogo />
        {loggedIn && (
          <div className={styles.account}>
            <span>
              Logged in as <strong>{displayName}</strong>
            </span>
            <button type="button" className={styles.linkButton} onClick={disconnect}>
              Disconnect Spotify
            </button>
          </div>
        )}
      </header>

      {children}

      <footer className={styles.footer}>
        <div className={styles.footerLogo}>
          <SpotifyLogo />
        </div>
        <nav className={styles.footerLinks}>
          <Link to="/privacy">Privacy</Link>
          <Link to="/terms">Terms</Link>
          {showAffiliation && <span>Not affiliated with Spotify</span>}
        </nav>
      </footer>
    </>
  )
}
