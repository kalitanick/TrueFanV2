import { useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import ArtistCard from '../components/ArtistCard'
import Layout from '../components/Layout'
import OtherMatches from '../components/OtherMatches'
import SearchBar from '../components/SearchBar'
import { useArtistSearch } from '../hooks/useArtistSearch'
import { AuthError, type Artist } from '../spotify/api'
import { fetchArtistTracks } from '../tracks/fetchArtistTracks'
import styles from './SearchPage.module.css'


export default function SearchPage() {
  const { query, setQuery, searchNow, results, searchedQuery, status, promote } = useArtistSearch()
  // "Other matches" stays open only for the search it was opened on.
  const [othersOpenFor, setOthersOpenFor] = useState<string | null>(null)
  const othersOpen = othersOpenFor === searchedQuery
  const { disconnect } = useAuth()
  const [fetchingId, setFetchingId] = useState<string | null>(null)

  /**
   * Fetches the artist's catalog and logs it to the console (2026-12-20: data study).
   * TODO(next phase): hand the result to the deep-cuts / reveal flow. Not designed yet.
   */
  const onConfirm = async (artist: Artist) => {
    setFetchingId(artist.id)
    try {
      await fetchArtistTracks(artist)
    } catch (e) {
      if (e instanceof AuthError) return disconnect()
      console.error('[TrueFan] fetching tracks failed', e)
    } finally {
      setFetchingId(null)
    }
  }

  const hero = results === null
  const top = results?.[0]
  const others = results?.slice(1) ?? []

  const statusText =
    status === 'loading' ? 'Searching\u2026'
    : status === 'error' ? 'Search failed. Try again.'
    : results?.length === 0 ? `No artists found for \u201c${searchedQuery}\u201d.`
    : ''

  // Elements keep the same position in the tree in both modes, so the
  // input isn't remounted (and doesn't lose focus) when results arrive.
  return (
    <Layout>
      <main className={hero ? styles.hero : styles.results}>
        {hero && (
          <svg className={styles.rings} width="760" height="760" viewBox="0 0 760 760" aria-hidden="true">
            <circle cx="380" cy="380" r="370" />
            <circle cx="380" cy="380" r="310" />
            <circle cx="380" cy="380" r="250" />
          </svg>
        )}
        {hero && <h1 className={styles.headline}>Search for an artist</h1>}
        <SearchBar query={query} onQueryChange={setQuery} onSubmit={searchNow} variant={hero ? 'hero' : 'compact'} />
        <p className={styles.status} role="status">
          {statusText}
        </p>
        {top && (
          <ArtistCard
            artist={top}
            onConfirm={onConfirm}
            busy={fetchingId === top.id}
            hasOthers={others.length > 0}
            othersOpen={othersOpen}
            onToggleOthers={() => setOthersOpenFor(othersOpen ? null : searchedQuery)}
          />
        )}
        {top && othersOpen && <OtherMatches query={searchedQuery} artists={others} onPick={(i) => promote(i + 1)} />}
      </main>
    </Layout>
  )
}
