import type { Ref } from 'react'
import { largestImage } from '../../spotify/api'
import type { Song } from '../../tracks/types'
import OpenSpotifyLink from '../OpenSpotifyLink'
import SpotifyLogo from '../SpotifyLogo'
import SpotifyEmbed, { type SpotifyEmbedHandle } from './SpotifyEmbed'
import styles from './NowPlaying.module.css'

/** Sticky panel: album art, names, and Spotify's embed player for the selected track. */
interface Props {
  song: Song
  rank: number
  artistName: string
  embedRef?: Ref<SpotifyEmbedHandle>
  onRemove: () => void
}

export default function NowPlaying({ song, rank, artistName, embedRef, onRemove }: Props) {
  const t = song.kept
  const art = largestImage(t.album.images)
  return (
    <aside className={styles.panel} aria-label="Now playing">
      <div className={styles.top}>
        <span className={styles.label}>Now playing · No. {rank}</span>
        <SpotifyLogo />
      </div>

      {art ? (
        <img className={styles.art} src={art.url} width={art.width ?? undefined} height={art.height ?? undefined} alt={`${t.album.name} cover`} />
      ) : (
        <div className={styles.artMissing} aria-hidden="true" />
      )}

      <div className={styles.names}>
        <span className={styles.title}>{t.name}</span>
        <span className={styles.sub}>
          {artistName} · {t.album.name}
        </span>
      </div>

      {/* Loads the selected track. It only plays when the user clicks a row (or the embed's own button). */}
      <SpotifyEmbed ref={embedRef} uri={`spotify:track:${t.id}`} title={`Spotify player: ${t.name}`} />

      <div className={styles.footer}>
        <OpenSpotifyLink href={t.external_urls.spotify} label={`Open ${t.name} on Spotify`} />
        <button type="button" className={styles.remove} onClick={onRemove}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <circle cx="12" cy="12" r="9" />
            <path d="M8 12h8" />
          </svg>
          Remove song from list
        </button>
      </div>
    </aside>
  )
}
