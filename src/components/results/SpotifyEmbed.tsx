import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import { loadEmbedApi, type EmbedController } from '../../spotify/embedApi'
import styles from './SpotifyEmbed.module.css'

export interface SpotifyEmbedHandle {
  /** Loads `uri` and starts it. Call straight from a click handler so the browser allows playback. */
  playUri(uri: string): void
}

interface Props {
  uri: string // spotify:track:{id}; changes here load the track without playing it
  title: string
  ref?: Ref<SpotifyEmbedHandle>
}

const HEIGHT = 152

/**
 * One Spotify embed player, driven by Spotify's iFrame API.
 * If the API script can't load, falls back to a plain embed iframe (press play inside it).
 */
export default function SpotifyEmbed({ uri, title, ref }: Props) {
  const hostRef = useRef<HTMLDivElement>(null)
  const controller = useRef<EmbedController | null>(null)
  const loaded = useRef<string | null>(null) // URI currently in the player
  const latestUri = useRef(uri)
  const titleRef = useRef(title)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    latestUri.current = uri
  }, [uri])

  // Create the controller once. The API replaces the element we hand it with its iframe,
  // so we give it a div React doesn't manage.
  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    let cancelled = false
    let created: EmbedController | null = null
    const slot = document.createElement('div')
    host.appendChild(slot)
    // The API inserts its iframe asynchronously: give it our title and style when it appears.
    const observer = new MutationObserver(() => {
      const iframe = host.querySelector('iframe')
      if (iframe && !iframe.classList.contains(styles.frame)) {
        iframe.title = titleRef.current
        iframe.classList.add(styles.frame)
      }
    })
    observer.observe(host, { childList: true, subtree: true })

    loadEmbedApi().then(
      (api) => {
        if (cancelled) return
        const first = latestUri.current
        api.createController(slot, { uri: first, width: '100%', height: HEIGHT }, (c) => {
          created = c
          if (cancelled) return c.destroy()
          controller.current = c
          loaded.current = first
          // The track may have changed while the player was starting.
          if (latestUri.current !== first) {
            c.loadEntity(latestUri.current)
            loaded.current = latestUri.current
          }
        })
      },
      (e) => {
        if (cancelled) return
        console.warn('[TrueFan] falling back to a plain Spotify embed', e)
        setFailed(true)
      },
    )

    return () => {
      cancelled = true
      observer.disconnect()
      created?.destroy()
      controller.current = null
      loaded.current = null
      host.replaceChildren()
    }
    // Created once per mount; track changes are handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Selection changed without a click (e.g. first load): load, don't play.
  useEffect(() => {
    const c = controller.current
    if (c && loaded.current !== uri) {
      c.loadEntity(uri)
      loaded.current = uri
    }
  }, [uri])

  useEffect(() => {
    titleRef.current = title
    const iframe = hostRef.current?.querySelector('iframe')
    if (iframe) iframe.title = title
  }, [title])

  useImperativeHandle(ref, () => ({
    playUri(next: string) {
      const c = controller.current
      if (!c) return // player still starting: the track loads, the user presses play
      if (loaded.current === next) {
        c.resume() // same track: start it if it never started, otherwise leave it playing
        return
      }
      c.loadEntity(next)
      loaded.current = next
      c.play()
    },
  }))

  if (failed) {
    const id = uri.split(':').pop() ?? ''
    return (
      <iframe
        key={id}
        className={styles.frame}
        src={`https://open.spotify.com/embed/track/${encodeURIComponent(id)}`}
        title={title}
        height={HEIGHT}
        width="100%"
        allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
        loading="lazy"
      />
    )
  }

  return <div ref={hostRef} className={styles.host} />
}
