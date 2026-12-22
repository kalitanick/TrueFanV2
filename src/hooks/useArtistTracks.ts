import { useEffect, useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import { AuthError, getArtist, type Artist } from '../spotify/api'
import { DEFAULT_OPTIONS, fetchArtistTracks, type LoadStage } from '../tracks/fetchArtistTracks'
import type { Song } from '../tracks/types'
import { filterCacheKey, type FilterSettings } from '../tracks/userFilters'

type State =
  | { status: 'loading'; artist: Artist | null; stage?: LoadStage }
  | { status: 'error'; artist: Artist | null }
  | { status: 'done'; artist: Artist; songs: Song[] } // every song, least popular first

/**
 * Loads the artist (from router state, else GET /artists/{id}) and all their songs, least popular first.
 * The page shows the top 10; the rest back-fill removals (useRemovableList).
 * `retry()` re-runs it. fetchArtistTracks caches in memory, so going back and forth is cheap.
 */
export function useArtistTracks(artistId: string, initialArtist: Artist | null, filters: FilterSettings) {
  const { disconnect } = useAuth()
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState<State & { key: string }>({
    status: 'loading',
    artist: initialArtist,
    key: `${artistId}|${filterCacheKey(filters)}|0`,
  })

  // Reset to loading when the artist or attempt changes (set during render, React's
  // recommended alternative to setState in an effect).
  const key = `${artistId}|${filterCacheKey(filters)}|${attempt}`
  if (state.key !== key) setState({ status: 'loading', artist: state.artist?.id === artistId ? state.artist : initialArtist, key })

  useEffect(() => {
    const ctrl = new AbortController()
    let cancelled = false
    ;(async () => {
      try {
        const artist = initialArtist?.id === artistId ? initialArtist : await getArtist(artistId, ctrl.signal)
        if (cancelled) return
        setState((s) => ({ ...s, artist }))
        const result = await fetchArtistTracks(artist, filters, DEFAULT_OPTIONS, (stage) => {
          if (!cancelled) setState((s) => (s.status === 'loading' ? { ...s, stage } : s))
        })
        if (cancelled) return
        setState({ status: 'done', artist, songs: result.songs, key })
      } catch (e) {
        if (cancelled) return
        if (e instanceof AuthError) return disconnect()
        console.error('[TrueFan] loading tracks failed', e)
        setState((s) => ({ status: 'error', artist: s.artist, key: s.key }))
      }
    })()
    return () => {
      cancelled = true
      ctrl.abort()
    }
    // initialArtist only seeds the first load; key covers artistId, filters and attempt.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  return { ...state, retry: () => setAttempt((n) => n + 1) }
}
