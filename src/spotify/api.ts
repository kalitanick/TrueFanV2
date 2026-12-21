import { apiBase } from '../config'
import { getAccessToken, logout } from './auth'
import { MOCK, mockGetArtist, mockSearch, mockUser } from './mock'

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
 * GET a Spotify Web API path. On 429 (rate limited) waits for Retry-After and retries;
 * on 502/503 retries with backoff. `onRetry` lets callers count retries.
 */
export async function spotifyGet<T>(
  path: string,
  signal?: AbortSignal,
  onRetry?: (status: number, waitMs: number) => void,
): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    const token = await getAccessToken()
    if (!token) throw new AuthError('Not logged in')
    const res = await fetch(`${apiBase}${path}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal,
    })
    if (res.status === 401) {
      logout()
      throw new AuthError('Spotify session expired')
    }
    const retryable = res.status === 429 || res.status === 502 || res.status === 503
    if (retryable && attempt < MAX_RETRIES) {
      const retryAfter = Number(res.headers.get('Retry-After'))
      const waitMs = retryAfter > 0 ? retryAfter * 1000 : 500 * 2 ** attempt
      onRetry?.(res.status, waitMs)
      await sleep(waitMs)
      continue
    }
    if (!res.ok) throw new Error(`Spotify ${path} failed: ${res.status}`)
    return res.json() as Promise<T>
  }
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
