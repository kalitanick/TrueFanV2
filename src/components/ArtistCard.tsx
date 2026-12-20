import type { Artist } from '../spotify/api'
import ArtistArt from './ArtistArt'
import OpenSpotifyLink from './OpenSpotifyLink'
import SpotifyLogo from './SpotifyLogo'
import styles from './ArtistCard.module.css'

interface Props {
  artist: Artist
  onConfirm: (artist: Artist) => void
  hasOthers: boolean
  othersOpen: boolean
  onToggleOthers: () => void
  /** While true, Confirm shows progress and can't be pressed again. */
  busy?: boolean
}

/** The "Top match" card. Name and genres are shown exactly as Spotify returns them. */
export default function ArtistCard({ artist, onConfirm, hasOthers, othersOpen, onToggleOthers, busy = false }: Props) {
  return (
    <section className={styles.card} aria-labelledby="artist-name">
      <div className={styles.top}>
        <span className={styles.label}>Top match</span>
        <SpotifyLogo />
      </div>

      <ArtistArt artist={artist} size="large" />

      <div className={styles.meta}>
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

      <button type="button" className={styles.confirm} onClick={() => onConfirm(artist)} disabled={busy}>
        {busy ? 'Fetching tracks\u2026' : 'Confirm artist'}
      </button>

      <div className={styles.bottom}>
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
