import { Link } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import Layout from '../components/Layout'
import Vinyl from '../components/Vinyl'
import styles from './LoginPage.module.css'

export default function LoginPage() {
  const { login } = useAuth()

  return (
    <Layout showAffiliation>
      <main className={styles.main}>
        <div className={styles.copy}>
          <h1 className={styles.headline}>
            You know the hits, but are you really a <span className={styles.accent}>True Fan?</span>
          </h1>
          <p className={styles.lede}>Pick any artist and dig into their least-played tracks on Spotify.</p>
          <div className={styles.cta}>
            <button type="button" className={styles.loginButton} onClick={login}>
              Log in with Spotify
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </button>
            <p className={styles.legal}>
              By logging in, you agree to TrueFan's <Link to="/terms">Terms of Use</Link> and{' '}
              <Link to="/privacy">Privacy Policy</Link>. You can disconnect Spotify at any time.
            </p>
          </div>
        </div>
        <div className={styles.art}>
          <Vinyl />
        </div>
      </main>
    </Layout>
  )
}
