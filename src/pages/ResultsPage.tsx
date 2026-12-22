import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import ArtistArt from '../components/ArtistArt'
import Layout from '../components/Layout'
import NowPlaying from '../components/results/NowPlaying'
import RemoveDialog from '../components/results/RemoveDialog'
import { defaultPlaylistDescription, defaultPlaylistName } from '../components/results/playlistDefaults'
import SaveDialog from '../components/results/SaveDialog'
import type { SpotifyEmbedHandle } from '../components/results/SpotifyEmbed'
import TrackList from '../components/results/TrackList'
import UndoToast from '../components/results/UndoToast'
import DigView from '../components/results/DigView'
import { riseDelay } from '../components/flight/delay'
import FlightLayer from '../components/flight/FlightLayer'
import { useDigFlight } from '../hooks/useDigFlight'
import { useArtistTracks } from '../hooks/useArtistTracks'
import { useFilterSettings } from '../hooks/useFilterSettings'
import { useRemovableList } from '../hooks/useRemovableList'
import type { Artist } from '../spotify/api'
import styles from './ResultsPage.module.css'

/** "10 deepest cuts", "4 deepest cuts", "1 deepest cut". */
const headline = (n: number) => `${n} deepest cut${n === 1 ? '' : 's'}`

/**
 * "Don't ask me again" on the remove dialog. Kept in memory only (Nick, 2026-12-21): it lasts
 * across artists but a page reload asks again. Module scope outlives the page component.
 */
let skipRemoveConfirm = false

export default function ResultsPage() {
  const { id = '' } = useParams()
  // SearchPage passes the artist in router state; a reload or direct link fetches it.
  const passed = (useLocation().state as { artist?: Artist } | null)?.artist ?? null
  const { settings: filters } = useFilterSettings() // set on the Confirm card
  const data = useArtistTracks(id, passed, filters)
  // The visible top 10 with removals applied. Track #1 starts selected; a new list resets everything.
  const list = useRemovableList(data.status === 'done' ? data.songs : [], data.key)
  const songs = list.visible
  const selected = list.selected
  const [confirming, setConfirming] = useState(false)
  const [saveOpen, setSaveOpen] = useState(false)

  // The last saved playlist, and exactly which list it was saved from. If the list changes
  // (a removal, Undo, Restore, another artist or filters), the header shows "Save as playlist" again.
  const listSignature = `${data.key}|${songs.map((s) => s.kept.id).join(',')}`
  const [saved, setSaved] = useState<{ signature: string; url: string } | null>(null)
  const savedUrl = saved?.signature === listSignature ? saved.url : null

  const embed = useRef<SpotifyEmbedHandle>(null)
  // A click on a row selects it and plays it. The first track loads selected but waits for a click.
  const pick = (i: number) => {
    list.select(i)
    embed.current?.playUri(`spotify:track:${songs[i].kept.id}`)
  }

  const remove = () => {
    setConfirming(false)
    const gone = list.removeSelected()
    if (gone) console.info(`[TrueFan] Removed "${gone.kept.name}" from the list (not saved)`)
  }
  const askRemove = () => (skipRemoveConfirm ? remove() : setConfirming(true))

  const artist = data.artist

  // Card -> digging -> results transition. The digging view stays until the songs are in
  // and it has shown for a moment; then the list takes over.
  const main = useRef<HTMLElement>(null)
  const flight = useDigFlight(main, id, data.status === 'done')
  const showList = data.status === 'done' && flight.view === 'list'

  // When the results are at rest, move focus to the headline (design-transitions.md).
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (flight.settled) heading.current?.focus({ preventScroll: true })
  }, [flight.settled])

  return (
    <Layout>
      <main ref={main} className={styles.main} {...flight.mainProps}>
        {!showList && (
          <DigView
            artist={artist}
            stage={data.status === 'loading' ? (data.stage ?? 'grab') : 'keep'}
            failed={data.status === 'error'}
            onRetry={data.retry}
          />
        )}

        {showList && (
          <>
            <section className={styles.top}>
              <div className={styles.photo} data-fly="photo">
                <ArtistArt artist={data.artist} size="medium" />
              </div>
              <div className={styles.heading}>
                <span className={styles.eyebrow} data-rise="list" style={riseDelay(420)}>
                  Least popular on Spotify
                </span>
                <h1 className={styles.h1} ref={heading} tabIndex={-1} data-rise="list" style={riseDelay(470)}>
                  {songs.length === 0 ? 'No tracks found' : headline(songs.length)}
                </h1>
                <span className={styles.artistName} data-fly="name">
                  {data.artist.name}
                </span>
              </div>
              <div className={styles.actions}>
                <Link to="/search" className={styles.changeLink} data-rise="list" style={riseDelay(300)}>
                  Change artist
                </Link>
                {songs.length > 0 &&
                  (savedUrl ? (
                    <span className={styles.savedPill}>
                      <span className={styles.savedText}>
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M5 12.5l4.5 4.5L19 7.5" />
                        </svg>
                        Saved to Spotify
                      </span>
                      <a className={styles.savedOpen} href={savedUrl} target="_blank" rel="noopener noreferrer" aria-label="Open the saved playlist on Spotify">
                        OPEN SPOTIFY
                      </a>
                    </span>
                  ) : (
                    <button type="button" className={styles.primary} onClick={() => setSaveOpen(true)} data-fly="save">
                      Save as playlist
                    </button>
                  ))}
              </div>
            </section>

            {songs.length === 0 ? (
              <p className={styles.empty} data-rise="list" style={riseDelay(320)}>We couldn’t find any tracks for {data.artist.name} on Spotify.</p>
            ) : (
              <>
                <section className={styles.columns}>
                  <TrackList
                    songs={songs}
                    selected={selected}
                    onSelect={pick}
                    justAdded={list.justAdded}
                    removedCount={list.removedCount}
                    onRestore={list.restoreAll}
                  />
                  <NowPlaying song={songs[selected]} rank={selected + 1} artistName={data.artist.name} embedRef={embed} onRemove={askRemove} />
                </section>
                <a className={styles.endLink} data-rise="list" style={riseDelay(700)} href={data.artist.external_urls.spotify} target="_blank" rel="noopener noreferrer">
                  <span className={styles.endText}>See all of {data.artist.name} on Spotify</span>
                  <span className={styles.endCta}>OPEN SPOTIFY</span>
                </a>
                {confirming && (
                  <RemoveDialog
                    title={songs[selected].kept.name}
                    onCancel={() => setConfirming(false)}
                    onConfirm={(dontAsk) => {
                      if (dontAsk) skipRemoveConfirm = true
                      remove()
                    }}
                  />
                )}
                {saveOpen && (
                  <SaveDialog
                    defaultName={defaultPlaylistName(data.artist.name)}
                    defaultDescription={defaultPlaylistDescription(data.artist.name, filters)}
                    uris={songs.map((s) => `spotify:track:${s.kept.id}`)}
                    onSaved={(playlist) => setSaved({ signature: listSignature, url: playlist.external_urls.spotify })}
                    onClose={() => setSaveOpen(false)}
                  />
                )}
                <UndoToast title={list.toast?.title ?? null} onUndo={list.undo} />
              </>
            )}
          </>
        )}
      </main>
      <FlightLayer poses={flight.poses} animate={flight.animate} />
    </Layout>
  )
}
