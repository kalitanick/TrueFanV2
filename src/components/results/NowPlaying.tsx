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
}

export default function NowPlaying({ song, rank, artistName, embedRef }: Props) {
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

      <OpenSpotifyLink href={t.external_urls.spotify} label={`Open ${t.name} on Spotify`} />
    </aside>
  )
}
