import { Link } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import CreatorFavorites from '../components/how/CreatorFavorites'
import HowChart from '../components/how/HowChart'
import Layout from '../components/Layout'
import styles from './HowItWorksPage.module.css'

/**
 * "How it works" (design-how-it-works.md). Open to everyone: logged out, the header and the
 * bottom button offer login instead of search. Nick wants it kept this simple.
 * Steps 2–3 describe the default filters; if track-pipeline.md changes, check the wording.
 */
export default function HowItWorksPage() {
  const { status, login } = useAuth()
  const loggedIn = status === 'loggedIn'

  return (
    <Layout>
      <main className={styles.main}>
        <section className={styles.intro}>
          <p className={styles.eyebrow}>How it works</p>
          <h1 className={styles.h1}>
            TrueFan searches for an artist’s least popular tracks using{' '}
            <a href="https://developer.spotify.com/documentation/web-api" className={styles.apiLink} target="_blank" rel="noopener noreferrer">
              Spotify’s Web API
            </a>
            .
          </h1>
        </section>

        <HowChart />

        <CreatorFavorites />

        <section className={styles.closing}>
          <h2 className={styles.h2}>Ready to discover hidden gems?</h2>
          {loggedIn ? (
            <Link to="/search" className={styles.cta}>
              Search for an artist
            </Link>
          ) : (
            <button type="button" className={styles.cta} onClick={login}>
              Log in with Spotify
            </button>
          )}
        </section>
      </main>
    </Layout>
  )
}
