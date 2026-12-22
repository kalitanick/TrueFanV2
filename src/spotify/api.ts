import { apiBase } from '../config'
import { getAccessToken, logout } from './auth'
import { MOCK, mockAddPlaylistItems, mockCreatePlaylist, mockGetArtist, mockSearch, mockUser } from './mock'

export interface SpotifyImage {
  url: string
  width: number | null
  height: number | null
}

/** The fields TrueFan uses from Spotify's artist object. */
export interface Artist {
  id: string
  name: string
  genres: string[]
  images: SpotifyImage[]
  external_urls: { spotify: string }
}

export interface SpotifyUser {
  id: string
  display_name: string | null
}

export class AuthError extends Error {}

const MAX_RETRIES = 4
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/**
 * Call a Spotify Web API path. On 429 (rate limited) waits for Retry-After and retries.
 * GETs also retry 502/503 with backoff; writes don't, since the first try may have gone
 * through (a retried create could make two playlists). `onRetry` lets callers count retries.
 */
async function spotifyFetch<T>(
  method: 'GET' | 'POST',
  path: string,
  { body, signal, onRetry }: { body?: unknown; signal?: AbortSignal; onRetry?: (status: number, waitMs: number) => void } = {},
): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    const token = await getAccessToken()
    if (!token) throw new AuthError('Not logged in')
    const res = await fetch(`${apiBase}${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    })
    if (res.status === 401) {
      logout()
      throw new AuthError('Spotify session expired')
    }
    const retryable = res.status === 429 || (method === 'GET' && (res.status === 502 || res.status === 503))
    if (retryable && attempt < MAX_RETRIES) {
      const retryAfter = Number(res.headers.get('Retry-After'))
      const waitMs = retryAfter > 0 ? retryAfter * 1000 : 500 * 2 ** attempt
      onRetry?.(res.status, waitMs)
      await sleep(waitMs)
      continue
    }
    if (!res.ok) throw new Error(`Spotify ${method} ${path} failed: ${res.status}`)
    return res.json() as Promise<T>
  }
}

/** GET a Spotify Web API path (see spotifyFetch for retries). */
export function spotifyGet<T>(path: string, signal?: AbortSignal, onRetry?: (status: number, waitMs: number) => void): Promise<T> {
  return spotifyFetch<T>('GET', path, { signal, onRetry })
}

export function getMe(signal?: AbortSignal): Promise<SpotifyUser> {
  if (MOCK) return Promise.resolve(mockUser)
  return spotifyGet('/me', signal)
}

/** One call: the top match plus 5 alternates (limit keeps calls modest, Terms IV.2.4.2). */
export async function searchArtists(query: string, signal?: AbortSignal): Promise<Artist[]> {
  if (MOCK) return mockSearch(query)
  const params = new URLSearchParams({ q: query, type: 'artist', limit: '6' })
  const data = await spotifyGet<{ artists: { items: Artist[] } }>(`/search?${params}`, signal)
  return data.artists.items
}

/** One artist by ID: used when the results page is opened directly (no router state). */
export function getArtist(id: string, signal?: AbortSignal): Promise<Artist> {
  if (MOCK) return mockGetArtist(id)
  return spotifyGet(`/artists/${encodeURIComponent(id)}`, signal)
}

export interface Playlist {
  id: string
  external_urls: { spotify: string }
}

/**
 * Create an empty playlist in the user's account: POST /me/playlists (replaces the deprecated
 * POST /users/{id}/playlists; checked against Spotify's docs 2026-12-21).
 * `public` defaults to true on Spotify's side, so it's always sent.
 */
export function createPlaylist(details: { name: string; description: string; public: boolean }): Promise<Playlist> {
  if (MOCK) return mockCreatePlaylist(details.name)
  return spotifyFetch('POST', '/me/playlists', { body: { ...details, collaborative: false } })
}

/**
 * Append tracks in order: POST /playlists/{id}/items (replaces the deprecated /tracks).
 * Spotify takes at most 100 URIs per call.
 */
export async function addPlaylistItems(playlistId: string, uris: string[]): Promise<void> {
  if (MOCK) return mockAddPlaylistItems()
  for (let i = 0; i < uris.length; i += 100) {
    await spotifyFetch('POST', `/playlists/${encodeURIComponent(playlistId)}/items`, { body: { uris: uris.slice(i, i + 100) } })
  }
}

/** Largest image, for the main card (~640px). */
export function largestImage(images: SpotifyImage[]): SpotifyImage | undefined {
  return [...images].sort((a, b) => (b.width ?? 0) - (a.width ?? 0))[0]
}

/** Smallest image at least `min` px wide, else the largest. For alternate cards (~160px). */
export function smallImage(images: SpotifyImage[], min = 160): SpotifyImage | undefined {
  const bigEnough = images.filter((i) => (i.width ?? 0) >= min)
  return bigEnough.sort((a, b) => (a.width ?? 0) - (b.width ?? 0))[0] ?? largestImage(images)
}

/** Spotify web search for the query (artists tab). URL format not verified against docs. */
export function spotifySearchUrl(query: string): string {
  return `https://open.spotify.com/search/${encodeURIComponent(query)}/artists`
}
