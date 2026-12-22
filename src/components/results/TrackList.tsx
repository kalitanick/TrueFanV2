import type { Song } from '../../tracks/types'
import { riseDelay } from '../flight/delay'
import OpenSpotifyLink from '../OpenSpotifyLink'
import SpotifyLogo from '../SpotifyLogo'
import ExplicitBadge from './ExplicitBadge'
import { formatDuration, releaseYear } from './format'
import styles from './TrackList.module.css'

interface Props {
  songs: Song[]
  selected: number // index into songs
  onSelect: (index: number) => void
  justAdded: string | null // track id of the song pulled in by the latest removal
  removedCount: number
  onRestore: () => void
}

/** The numbered list. Ranks are 1-N only: no popularity numbers (Policy III.13). */
export default function TrackList({ songs, selected, onSelect, justAdded, removedCount, onRestore }: Props) {
  return (
    <div className={styles.wrap}>
      <div className={styles.head} data-rise="list" style={riseDelay(320)}>
        <div className={styles.headLeft}>
          <h2 className={styles.caption}>Least to most popular · tap a track to play it</h2>
          {removedCount > 0 && (
            <span className={styles.removed}>
              {removedCount === 1 ? '1 song removed' : `${removedCount} songs removed`} ·
              <button type="button" className={styles.restore} onClick={onRestore}>
                Restore
              </button>
            </span>
          )}
        </div>
        <SpotifyLogo />
      </div>
      <ol className={styles.list}>
        {songs.map((song, i) => {
          const t = song.kept
          const isSel = i === selected
          return (
            <li key={t.id} className={styles.item} data-rise="row" style={riseDelay(260 + 65 * i)}>
              <button
                type="button"
                className={`${styles.row} ${isSel ? styles.selected : ''}`}
                onClick={() => onSelect(i)}
                aria-current={isSel ? 'true' : undefined}
                aria-label={t.id === justAdded ? `${t.name}, just added` : t.name}
              >
                <span className={styles.rank} aria-hidden="true">
                  {i + 1}
                </span>
                <span className={styles.text}>
                  <span className={styles.titleLine}>
                    <span className={styles.title}>{t.name}</span>
                    {t.explicit && <ExplicitBadge />}
                    {t.id === justAdded && <span className={styles.justAdded}>Just added</span>}
                  </span>
                  <span className={styles.meta}>
                    {t.album.name} · {releaseYear(t.album.release_date)} · {formatDuration(t.duration_ms)}
                  </span>
                </span>
              </button>
              <OpenSpotifyLink href={t.external_urls.spotify} label={`Open ${t.name} on Spotify`} />
            </li>
          )
        })}
      </ol>
    </div>
  )
}
