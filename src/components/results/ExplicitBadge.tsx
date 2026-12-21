import styles from './ExplicitBadge.module.css'

/** Spotify's "E" marker. Must stay visible whenever a track is explicit. */
export default function ExplicitBadge() {
  return (
    <span className={styles.badge} role="img" aria-label="Explicit" title="Explicit">
      E
    </span>
  )
}
