import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import type { Artist } from '../../spotify/api'
import type { LoadStage } from '../../tracks/fetchArtistTracks'
import ArtistArt from '../ArtistArt'
import { riseDelay, syncedSpin } from '../flight/delay'
import RecordGrooves from '../flight/RecordGrooves'
import SpotifyLogo from '../SpotifyLogo'
import styles from './DigView.module.css'

const LINES: Record<LoadStage, string> = {
  grab: 'Grabbing every album and single\u2026',
  filter: 'Filtering and combining versions\u2026',
  keep: 'Keeping the bottom ten\u2026',
}
const ORDER: LoadStage[] = ['grab', 'filter', 'keep']
const READ_MS = 700 // a line stays at least this long, so it can be read; loading is never slowed for it

/** Follows the real stage, but moves on at most one line per READ_MS. */
function useReadableStage(stage: LoadStage) {
  const [shown, setShown] = useState<LoadStage>('grab')
  const target = ORDER.indexOf(stage)
  const current = ORDER.indexOf(shown)
  useEffect(() => {
    if (target <= current) return
    const t = window.setTimeout(() => setShown(ORDER[current + 1]), READ_MS)
    return () => clearTimeout(t)
  }, [target, current])
  return target < current ? stage : shown // a retry starts over at the first line
}

interface Props {
  artist: Artist | null
  stage: LoadStage
  failed: boolean
  onRetry: () => void
}

/**
 * "Digging" (design-transitions.md): the artist photo as a record sleeve with TrueFan's record
 * spinning out from behind it, the name, and a status line tied to real loading progress.
 * The [data-fly] parts are what the flight overlay lands on and takes off from.
 */
export default function DigView({ artist, stage, failed, onRetry }: Props) {
  const line = LINES[useReadableStage(stage)]
  const [spin] = useState(() => syncedSpin(1800)) // same angle as the flying copy it replaces

  return (
    <section className={styles.dig} aria-label="Loading songs">
      <div className={styles.group}>
        <div className={`${styles.disc} ${failed ? styles.stopped : ''}`} data-fly="disc" aria-hidden="true">
          <div className={styles.label} data-fly="label" />
          <RecordGrooves stroke="#38344A" style={spin} />
        </div>
        {/* The photo only moves and resizes; the record comes out from behind it (Spotify rules). */}
        <div className={styles.sleeve} data-fly="sleeve" key={artist?.id ?? 'none'}>
          {artist && <ArtistArt artist={artist} size="large" />}
        </div>
      </div>

      <p className={styles.name} data-fly="name">
        {artist?.name ?? '\u00a0'}
      </p>

      {failed ? (
        <div className={styles.error} role="alert">
          <p>Something went wrong loading {artist ? `${artist.name}\u2019s` : 'these'} tracks.</p>
          <div className={styles.actions}>
            <button type="button" className={styles.retry} onClick={onRetry}>
              Try again
            </button>
            <Link to="/search" className={styles.change}>
              Change artist
            </Link>
          </div>
        </div>
      ) : (
        <p className={styles.status} aria-live="polite" data-rise="dig" style={riseDelay(200)}>
          {line}
        </p>
      )}
      {/* The artist's name and photo are showing, so Spotify's logo stays in view. */}
      <div className={styles.logo} data-rise="dig" style={riseDelay(260)}>
        <SpotifyLogo />
      </div>
    </section>
  )
}
