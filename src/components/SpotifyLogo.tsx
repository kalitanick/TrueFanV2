import logoUrl from '../assets/spotify-logo-white.svg'
import styles from './SpotifyLogo.module.css'

/**
 * The official full Spotify logo (icon + wordmark), white version for our dark background.
 * Source: "Download Full Logo" at https://developer.spotify.com/documentation/design (2024 pack).
 * Rules: at least 70px wide, never recolored or altered, clear space of half the icon height.
 */
export default function SpotifyLogo() {
  return <img className={styles.logo} src={logoUrl} width={90} height={25} alt="Spotify" />
}
