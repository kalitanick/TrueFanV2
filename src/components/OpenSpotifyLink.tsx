import styles from './OpenSpotifyLink.module.css'

/** The "OPEN SPOTIFY" link Spotify's guidelines require next to its content. */
export default function OpenSpotifyLink({ href, icon = false, label }: { href: string; icon?: boolean; label?: string }) {
  return (
    <a className={styles.link} href={href} target="_blank" rel="noopener noreferrer" aria-label={label}>
      OPEN SPOTIFY
      {icon && (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
        </svg>
      )}
    </a>
  )
}
