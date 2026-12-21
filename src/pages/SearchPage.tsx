import { useState } from 'react'
import ArtistCard from '../components/ArtistCard'
import Layout from '../components/Layout'
import OtherMatches from '../components/OtherMatches'
import SearchBar from '../components/SearchBar'
import { useArtistSearch } from '../hooks/useArtistSearch'
import { useFilterSettings } from '../hooks/useFilterSettings'
import { useNavigate } from 'react-router'
import type { Artist } from '../spotify/api'
import styles from './SearchPage.module.css'


export default function SearchPage() {
  const { query, setQuery, searchNow, results, searchedQuery, status, promote } = useArtistSearch()
  // "Other matches" stays open only for the search it was opened on.
  const [othersOpenFor, setOthersOpenFor] = useState<string | null>(null)
  const othersOpen = othersOpenFor === searchedQuery
  const navigate = useNavigate()
  const { settings: filters, toggle: toggleFilter } = useFilterSettings()

  /** Opens the results page. The artist rides along in router state to skip a refetch;
   * the results page reads the filter settings from the same saved preference. */
  const onConfirm = (artist: Artist) => navigate(`/artist/${encodeURIComponent(artist.id)}`, { state: { artist } })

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
            hasOthers={others.length > 0}
            othersOpen={othersOpen}
            onToggleOthers={() => setOthersOpenFor(othersOpen ? null : searchedQuery)}
            filters={filters}
            onToggleFilter={toggleFilter}
          />
        )}
        {top && othersOpen && <OtherMatches query={searchedQuery} artists={others} onPick={(i) => promote(i + 1)} />}
      </main>
    </Layout>
  )
}
