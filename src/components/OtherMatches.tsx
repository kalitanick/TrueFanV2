import { spotifySearchUrl, type Artist } from '../spotify/api'
import ArtistArt from './ArtistArt'
import OpenSpotifyLink from './OpenSpotifyLink'
import SpotifyLogo from './SpotifyLogo'
import styles from './OtherMatches.module.css'

interface Props {
  query: string
  artists: Artist[] // results 2-6
  onPick: (indexInArtists: number) => void
}

/** "Not them?" row: other search results that can be swapped into the main card. */
export default function OtherMatches({ query, artists, onPick }: Props) {
  return (
    <section id="other-matches" data-fly="others" className={styles.section} aria-labelledby="others-heading">
      <div className={styles.head}>
        <div className={styles.titles}>
          <h2 id="others-heading" className={styles.heading}>
            Other matches for {'\u201c'}
            {query}
            {'\u201d'}
          </h2>
          <span className={styles.sub}>Pick one to swap it into the main card</span>
        </div>
        <SpotifyLogo />
      </div>

      <ul className={styles.grid}>
        {artists.map((artist, i) => (
          <li key={artist.id} className={styles.alt}>
            <button type="button" className={styles.pick} onClick={() => onPick(i)} aria-label={`Choose ${artist.name}`}>
              <ArtistArt artist={artist} size="small" />
              <span className={styles.name}>{artist.name}</span>
              <span className={styles.genre}>{artist.genres[0] ?? 'no genres listed'}</span>
            </button>
            <div className={styles.open}>
              <OpenSpotifyLink href={artist.external_urls.spotify} label={`Open ${artist.name} on Spotify`} />
            </div>
          </li>
        ))}
        <li>
          <a className={styles.seeAll} href={spotifySearchUrl(query)} target="_blank" rel="noopener noreferrer">
            <span className={styles.seeAllText}>See every result on Spotify</span>
            <span className={styles.seeAllCta}>OPEN SPOTIFY</span>
          </a>
        </li>
      </ul>
    </section>
  )
}
