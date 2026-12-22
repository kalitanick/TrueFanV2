import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { HOW_PATH } from '../routes'
import SpotifyLogo from './SpotifyLogo'
import styles from './Layout.module.css'

/** TrueFan's own logo. Must not be green or circular (Spotify guidelines). Links to the start page. */
export function TrueFanLogo() {
  const loggedIn = useAuth().status === 'loggedIn'
  return (
    <Link to={loggedIn ? '/search' : '/'} className={styles.brand}>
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
  const { status, displayName, login, disconnect } = useAuth()
  const loggedIn = status === 'loggedIn'
  const onHowPage = useLocation().pathname === HOW_PATH
  const current = onHowPage ? ('page' as const) : undefined // aria-current on the page's own link

  return (
    <>
      <header className={`${styles.header} ${loggedIn || onHowPage ? styles.headerDivided : ''}`}>
        <TrueFanLogo />
        {loggedIn ? (
          <div className={styles.account}>
            <Link to={HOW_PATH} className={styles.howLink} aria-current={current}>
              How it works
            </Link>
            <span>
              Logged in as <strong>{displayName}</strong>
            </span>
            <button type="button" className={styles.linkButton} onClick={disconnect}>
              Disconnect Spotify
            </button>
          </div>
        ) : onHowPage ? (
          <div className={styles.account}>
            <Link to={HOW_PATH} className={styles.howLink} aria-current="page">
              How it works
            </Link>
            <button type="button" className={styles.loginPill} onClick={login}>
              Log in with Spotify
            </button>
          </div>
        ) : (
          // Login page: a plain link; "Log in with Spotify" stays the page's only button.
          <Link to={HOW_PATH} className={styles.howLinkLarge}>
            How it works
          </Link>
        )}
      </header>

      {children}

      <footer className={styles.footer}>
        <div className={styles.footerLogo}>
          <SpotifyLogo />
        </div>
        <nav className={styles.footerLinks}>
          <Link to={HOW_PATH}>How it works</Link>
          <Link to="/privacy">Privacy</Link>
          <Link to="/terms">Terms</Link>
          {showAffiliation && <span>Not affiliated with Spotify</span>}
        </nav>
      </footer>
    </>
  )
}
