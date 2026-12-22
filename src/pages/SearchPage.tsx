import { useRef, useState } from 'react'
import ArtistCard from '../components/ArtistCard'
import { riseDelay } from '../components/flight/delay'
import FlightLayer from '../components/flight/FlightLayer'
import Layout from '../components/Layout'
import OtherMatches from '../components/OtherMatches'
import SearchBar from '../components/SearchBar'
import { useArtistSearch } from '../hooks/useArtistSearch'
import { useFilterSettings } from '../hooks/useFilterSettings'
import { reduceMotion, useSearchFlight } from '../hooks/useSearchFlight'
import { useLocation, useNavigate } from 'react-router'
import { leaveCard, viewportBox } from '../components/flight/handoff'
import type { Artist } from '../spotify/api'
import styles from './SearchPage.module.css'


export default function SearchPage() {
  const search = useArtistSearch()
  const { query, setQuery, searchNow, status, promote } = search
  // The search -> card transition. While the record spins it holds the old page steady.
  const main = useRef<HTMLElement>(null)
  const flight = useSearchFlight(main, search)
  const { results, searchedQuery } = flight.shown
  // "Other matches" stays open only for the search it was opened on.
  const [othersOpenFor, setOthersOpenFor] = useState<string | null>(null)
  const othersOpen = othersOpenFor === searchedQuery
  const navigate = useNavigate()
  const { settings: filters, toggle: toggleFilter } = useFilterSettings()

  /** Opens the results page. The artist rides along in router state to skip a refetch;
   * the results page reads the filter settings from the same saved preference. */
  const leaving = useRef(false) // a second click on Confirm during the transition is ignored
  const onConfirm = (artist: Artist) => {
    if (leaving.current) return
    leaving.current = true
    const root = main.current
    if (root && !reduceMotion()) {
      // Measure the card for the results page's flight (it crosses the route change), then go
      // to the top so the digging step starts there (design-transitions.md, "Scroll").
      const img = root.querySelector<HTMLImageElement>("[data-fly='photo'] img")
      const photo = viewportBox(root, 'photo')
      const card = viewportBox(root, 'card')
      const nameEl = root.querySelector<HTMLElement>('#artist-name')
      const name = nameEl?.getBoundingClientRect()
      if (card) {
        leaveCard({
          artistId: artist.id,
          at: performance.now(),
          card,
          confirm: viewportBox(root, 'confirm'),
          photo: photo && img ? { ...photo, src: img.currentSrc || img.src } : null,
          name: name && nameEl ? { x: name.left, y: name.top, w: name.width, h: name.height, text: nameEl.textContent ?? '', size: parseFloat(getComputedStyle(nameEl).fontSize) } : null,
        })
      }
    }
    window.scrollTo(0, 0)
    navigate(`/artist/${encodeURIComponent(artist.id)}`, { state: { artist } })
  }
  // Back from the results page (or "Change artist"): a quick fade, not the sequence backwards.
  const arrivedByNavigation = useLocation().key !== 'default'

  const hero = results === null
  const top = results?.[0]
  const others = results?.slice(1) ?? []

  const statusText =
    status === 'loading' ? 'Searching\u2026' // read out; shown only when the record isn't standing in
    : status === 'error' ? 'Search failed. Try again.'
    : results?.length === 0 ? `No artists found for \u201c${searchedQuery}\u201d.`
    : ''

  // Elements keep the same position in the tree in both modes, so the
  // input isn't remounted (and doesn't lose focus) when results arrive.
  return (
    <Layout>
      <main ref={main} className={hero ? styles.hero : styles.results} data-enter={arrivedByNavigation ? 'fade' : undefined} {...flight.mainProps}>
        {hero && (
          <svg data-fly="rings" className={styles.rings} width="760" height="760" viewBox="0 0 760 760" aria-hidden="true">
            <circle cx="380" cy="380" r="370" />
            <circle cx="380" cy="380" r="310" />
            <circle cx="380" cy="380" r="250" />
          </svg>
        )}
        {hero && (
          <h1 className={styles.headline} data-fade-out="up" data-rise="hero up" style={riseDelay(120)}>
            Search for an artist
          </h1>
        )}
        <SearchBar query={query} onQueryChange={setQuery} onSubmit={searchNow} variant={hero ? 'hero' : 'compact'} />
        <p className={`${styles.status} ${flight.seeking ? 'visually-hidden' : ''}`} role="status" data-rise="status" style={riseDelay(200)}>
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
      <FlightLayer poses={flight.poses} animate={flight.animate} />
    </Layout>
  )
}
