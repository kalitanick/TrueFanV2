import { largestImage, smallImage, type Artist } from '../spotify/api'
import styles from './ArtistArt.module.css'

/** First letter of the first two words, e.g. "Marlow Hollis" -> "MH". */
function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => Array.from(w)[0])
    .join('')
    .toUpperCase()
}

/**
 * Artist photo, shown untouched (no crop, overlay or filter, per Spotify's guidelines).
 * With no photo, shows TrueFan's own record graphic with the artist's initials.
 */
export default function ArtistArt({ artist, size }: { artist: Artist; size: 'large' | 'medium' | 'small' }) {
  // medium: ~320px image for the 96px results header (sharp on 2x screens)
  const image =
    size === 'large' ? largestImage(artist.images) : smallImage(artist.images, size === 'medium' ? 192 : 160)

  if (image) {
    return (
      <img
        key={image.url} // fresh element per photo, so the previous artist's never lingers while this one loads
        className={styles.image}
        src={image.url}
        width={image.width ?? undefined}
        height={image.height ?? undefined}
        alt={artist.name}
        loading={size === 'small' ? 'lazy' : undefined}
      />
    )
  }

  return (
    <div className={styles.fallback} aria-hidden="true">
      {size === 'large' ? (
        <svg viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="46" fill="none" stroke="#2E2A38" strokeWidth="1" />
          <circle cx="50" cy="50" r="40" fill="none" stroke="#2E2A38" strokeWidth="1" />
          <circle cx="50" cy="50" r="34" fill="none" stroke="#2E2A38" strokeWidth="1" />
          <circle cx="50" cy="50" r="22" fill="var(--accent)" />
          <text x="50" y="50" dy="0.35em" textAnchor="middle" className={styles.initials} fontSize="15" fill="#17120F">
            {initials(artist.name)}
          </text>
        </svg>
      ) : (
        <svg viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="46" fill="none" stroke="#2E2A38" strokeWidth="1.5" />
          <circle cx="50" cy="50" r="36" fill="none" stroke="#2E2A38" strokeWidth="1.5" />
          <circle cx="50" cy="50" r="26" fill="none" stroke="#2E2A38" strokeWidth="1.5" />
          <text x="50" y="50" dy="0.35em" textAnchor="middle" className={styles.initials} fontSize="28" fill="var(--accent)">
            {initials(artist.name)}
          </text>
        </svg>
      )}
    </div>
  )
}
