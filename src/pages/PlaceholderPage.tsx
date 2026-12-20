import { Link } from 'react-router'
import Layout from '../components/Layout'
import styles from './PlaceholderPage.module.css'

/** Stand-in for Privacy and Terms until the real text is written (see spotify-terms.md). */
export default function PlaceholderPage({ title }: { title: string }) {
  return (
    <Layout>
      <main className={styles.main}>
        <h1>{title}</h1>
        <p>Coming soon.</p>
        <Link to="/">Back to TrueFan</Link>
      </main>
    </Layout>
  )
}
