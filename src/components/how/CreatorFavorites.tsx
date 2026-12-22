import { CREATOR_FAVORITES } from '../../content/creatorFavorites'
import styles from './CreatorFavorites.module.css'

/**
 * Dev only: preview picks without editing the list, e.g. /how-it-works?favorites=ID1,ID2,ID3
 * (track IDs or full open.spotify.com links).
 */
function previewIds(): string[] | null {
  if (!import.meta.env.DEV) return null
  const raw = new URLSearchParams(location.search).get('favorites')
  if (!raw) return null
  return raw
    .split(',')
    .map((s) => s.trim().match(/(?:track\/)?([A-Za-z0-9]{22})/)?.[1])
    .filter((id): id is string => !!id)
}

/**
 * Three Spotify embed players. Plain iframes: the page is public, so no Web API calls, and
 * nothing here needs to be controlled. They load lazily and never play by themselves.
 */
export default function CreatorFavorites() {
  const ids = previewIds() ?? CREATOR_FAVORITES
  if (ids.length === 0) return null

  return (
    <section aria-labelledby="favorites" className={styles.section}>
      <h2 id="favorites" className={styles.h2}>
        Creator Favorites
      </h2>
      <ul className={styles.list}>
        {ids.map((id, i) => (
          <li key={id}>
            <iframe
              className={styles.player}
              src={`https://open.spotify.com/embed/track/${encodeURIComponent(id)}`}
              title={`Spotify player: creator favorite ${i + 1} of ${ids.length}`}
              width="100%"
              height="152"
              loading="lazy"
              // No "autoplay": nothing plays until the visitor presses play.
              allow="clipboard-write; encrypted-media; fullscreen; picture-in-picture"
            />
          </li>
        ))}
      </ul>
    </section>
  )
}
