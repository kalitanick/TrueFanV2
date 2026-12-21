import { useRef, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import ArtistArt from '../components/ArtistArt'
import Layout from '../components/Layout'
import NowPlaying from '../components/results/NowPlaying'
import type { SpotifyEmbedHandle } from '../components/results/SpotifyEmbed'
import TrackList from '../components/results/TrackList'
import Vinyl from '../components/Vinyl'
import { useArtistTracks } from '../hooks/useArtistTracks'
import { useFilterSettings } from '../hooks/useFilterSettings'
import type { Artist } from '../spotify/api'
import styles from './ResultsPage.module.css'

/** "10 deepest cuts", "4 deepest cuts", "1 deepest cut". */
const headline = (n: number) => `${n} deepest cut${n === 1 ? '' : 's'}`

export default function ResultsPage() {
  const { id = '' } = useParams()
  // SearchPage passes the artist in router state; a reload or direct link fetches it.
  const passed = (useLocation().state as { artist?: Artist } | null)?.artist ?? null
  const { settings: filters } = useFilterSettings() // set on the Confirm card
  const data = useArtistTracks(id, passed, filters)
  const [selected, setSelected] = useState(0)
  const [selectedFor, setSelectedFor] = useState(id)
  // Track #1 is selected whenever the artist changes.
  if (selectedFor !== id) {
    setSelectedFor(id)
    setSelected(0)
  }

  const embed = useRef<SpotifyEmbedHandle>(null)
  // A click on a row selects it and plays it. The first track loads selected but waits for a click.
  const pick = (i: number) => {
    if (data.status !== 'done') return
    setSelected(i)
    embed.current?.playUri(`spotify:track:${data.songs[i].kept.id}`)
  }

  const artist = data.artist

  return (
    <Layout>
      <main className={styles.main}>
        {data.status === 'loading' && (
          <div className={styles.loading} role="status">
            <div className={styles.vinyl}>
              <Vinyl />
            </div>
            <p>Digging through {artist ? `${artist.name}\u2019s` : 'their'} catalog…</p>
          </div>
        )}

        {data.status === 'error' && (
          <div className={styles.message} role="alert">
            <p>Something went wrong loading {artist ? `${artist.name}\u2019s` : 'these'} tracks.</p>
            <div className={styles.actions}>
              <button type="button" className={styles.primary} onClick={data.retry}>
                Try again
              </button>
              <Link to="/search" className={styles.changeLink}>
                Change artist
              </Link>
            </div>
          </div>
        )}

        {data.status === 'done' && (
          <>
            <section className={styles.top}>
              <div className={styles.photo}>
                <ArtistArt artist={data.artist} size="medium" />
              </div>
              <div className={styles.heading}>
                <span className={styles.eyebrow}>Least popular on Spotify</span>
                <h1 className={styles.h1}>{data.songs.length === 0 ? 'No tracks found' : headline(data.songs.length)}</h1>
                <span className={styles.artistName}>{data.artist.name}</span>
              </div>
              <div className={styles.actions}>
                <Link to="/search" className={styles.changeLink}>
                  Change artist
                </Link>
                {data.songs.length > 0 && (
                  // TODO(placeholder, 2026-12-20): playlist saving isn't designed yet; Nick may drop it.
                  <button type="button" className={styles.primary} onClick={() => console.info('[TrueFan] Save as playlist: not built yet')}>
                    Save as playlist
                  </button>
                )}
              </div>
            </section>

            {data.songs.length === 0 ? (
              <p className={styles.empty}>We couldn’t find any tracks for {data.artist.name} on Spotify.</p>
            ) : (
              <>
                <section className={styles.columns}>
                  <TrackList songs={data.songs} selected={selected} onSelect={pick} />
                  <NowPlaying song={data.songs[selected]} rank={selected + 1} artistName={data.artist.name} embedRef={embed} />
                </section>
                <a className={styles.endLink} href={data.artist.external_urls.spotify} target="_blank" rel="noopener noreferrer">
                  <span className={styles.endText}>See all of {data.artist.name} on Spotify</span>
                  <span className={styles.endCta}>OPEN SPOTIFY</span>
                </a>
              </>
            )}
          </>
        )}
      </main>
    </Layout>
  )
}
