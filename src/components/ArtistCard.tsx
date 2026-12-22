import { largestImage, type Artist } from '../spotify/api'
import type { FilterKey, FilterSettings } from '../tracks/userFilters'
import ArtistArt from './ArtistArt'
import FiltersPanel from './FiltersPanel'
import OpenSpotifyLink from './OpenSpotifyLink'
import SpotifyLogo from './SpotifyLogo'
import { riseDelay } from './flight/delay'
import styles from './ArtistCard.module.css'

interface Props {
  artist: Artist
  onConfirm: (artist: Artist) => void
  hasOthers: boolean
  othersOpen: boolean
  onToggleOthers: () => void
  filters: FilterSettings
  onToggleFilter: (key: FilterKey) => void
  /** While true, Confirm shows progress and can't be pressed again. */
  busy?: boolean
}

/** The "Top match" card. Name and genres are shown exactly as Spotify returns them. */
export default function ArtistCard({ artist, onConfirm, hasOthers, othersOpen, onToggleOthers, filters, onToggleFilter, busy = false }: Props) {
  return (
    <section className={styles.card} aria-labelledby="artist-name" data-fly="card">
      <div className={styles.top} data-rise="card" style={riseDelay(260)}>
        <span className={styles.label}>Top match</span>
        <SpotifyLogo />
      </div>

      {/* With a photo, the overlay flies a copy into place; the drawn fallback just rises in. */}
      <div {...(largestImage(artist.images) ? { 'data-fly': 'photo' } : { 'data-rise': 'card', style: riseDelay(260) })}>
        <ArtistArt artist={artist} size="large" />
      </div>

      <div className={styles.meta} data-rise="card" style={riseDelay(380)}>
        <h1 id="artist-name" className={styles.name}>
          {artist.name}
        </h1>
        {artist.genres.length > 0 && (
          <ul className={styles.genres}>
            {artist.genres.map((g) => (
              <li key={g}>{g}</li>
            ))}
          </ul>
        )}
      </div>

      <div data-rise="card" style={riseDelay(440)}>
        <FiltersPanel settings={filters} onToggle={onToggleFilter} />
      </div>

      <button type="button" className={styles.confirm} onClick={() => onConfirm(artist)} disabled={busy} data-fly="confirm">
        {busy ? 'Fetching tracks\u2026' : 'Confirm artist'}
      </button>

      <div className={styles.bottom} data-rise="card" style={riseDelay(520)}>
        {hasOthers ? (
          <button type="button" className={styles.toggle} onClick={onToggleOthers} aria-expanded={othersOpen} aria-controls="other-matches">
            {othersOpen ? 'Hide other matches' : 'Not them? See other matches'}
          </button>
        ) : (
          <span />
        )}
        <OpenSpotifyLink href={artist.external_urls.spotify} icon label={`Open ${artist.name} on Spotify`} />
      </div>
    </section>
  )
}
