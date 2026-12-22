// Dev-only fake Spotify data. Enable with `npm run dev:mock`.
// Fictional artists only: never put real Spotify API responses here (Terms IV.4.1).
import type { Artist, SpotifyImage, SpotifyUser } from './api'
import type { Catalog, LoadStage } from '../tracks/fetchArtistTracks'
import type { FullTrack } from '../tracks/types'

export const MOCK = import.meta.env.DEV && import.meta.env.VITE_MOCK_SPOTIFY === 'true'

// Flat-colour square standing in for a photo.
function fakeImages(hue: number): SpotifyImage[] {
  return [640, 320, 160].map((size) => ({
    url:
      'data:image/svg+xml,' +
      encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="100%" height="100%" fill="hsl(${hue} 35% 35%)"/></svg>`,
      ),
    width: size,
    height: size,
  }))
}

function artist(id: string, name: string, genres: string[], hue: number | null): Artist {
  return {
    id,
    name,
    genres,
    images: hue === null ? [] : fakeImages(hue),
    external_urls: { spotify: `https://open.spotify.com/artist/${id}` },
  }
}

const ARTISTS: Artist[] = [
  artist('mock1', 'The Quiet Tides', ['indie folk', 'chamber pop', 'slowcore'], 260),
  artist('mock2', 'Quiet Tide', ['ambient'], 200),
  artist('mock3', 'Quiet Tides (UK)', ['post-punk'], 20),
  artist('mock4', 'The Quiet Tides Tribute', [], null),
  artist('mock5', 'Marlow Hollis', ['bedroom pop'], null),
  artist('mock6', 'Tides of Quiet', ['shoegaze'], 320),
]

export const mockUser: SpotifyUser = { id: 'mock-user', display_name: 'Mock User' }

/** Search takes 300ms; `?mockSearchMs=N` changes it (0 = instant, 2500 = slow) to test the transition. */
export async function mockSearch(query: string): Promise<Artist[]> {
  const ms = Number(new URLSearchParams(location.search).get('mockSearchMs') ?? 300)
  await new Promise((r) => setTimeout(r, ms))
  if (query.toLowerCase().includes('nothing')) return []
  if (query.toLowerCase().includes('fail')) throw new Error('mock search failure')
  if (query.toLowerCase().includes('other')) return [...ARTISTS].reverse() // a different top match
  return ARTISTS
}

export async function mockGetArtist(id: string): Promise<Artist> {
  await new Promise((r) => setTimeout(r, 200))
  const found = ARTISTS.find((a) => a.id === id)
  if (!found) throw new Error(`No mock artist ${id}`)
  return found
}

/** Fake save: 1.2s like the design. Add `?mockSaveFail` to the URL to test the error message. */
export async function mockCreatePlaylist(name: string) {
  await new Promise((r) => setTimeout(r, 1200))
  if (new URLSearchParams(location.search).has('mockSaveFail')) throw new Error('mock save failure')
  console.info(`[TrueFan mock] created playlist "${name}"`)
  return { id: 'mockplaylist', external_urls: { spotify: 'https://open.spotify.com/' } }
}
export async function mockAddPlaylistItems() {}

// Fictional catalog for the results page (includes live / remix tracks to test the filters). `?mockTracks=N` in the URL limits it (try 0 or 4).
const MOCK_SONGS: [name: string, album: string, year: string, secs: number, explicit: boolean][] = [
  ['Lantern Room (Demo)', 'Low Water Sessions', '2019', 192, false],
  ['Weathervane - Live at the Harbor Hall', 'Low Water Sessions', '2019', 251, false],
  ['Slack Tide (Night Ferry Remix)', 'Paper Boats EP', '2016', 290, false],
  ['Breakwater - Radio Edit', 'The Long Drift', '2021', 201, false],
  ['Driftwood Hymn', 'Live at Pier Nine', '2022', 270, false],
  ['Cold Front Lullaby - Acoustic', 'Harbor Lights (Sessions)', '2018', 170, false],
  ['Fog Signal - Remastered 2020', 'Paper Boats EP (5th Anniversary Edition)', '2020', 166, false],
  ['Interlude for a Pier', 'Harbor Lights', '2017', 108, false],
  ['Salt in the Gears', 'Harbor Lights', '2017', 245, true],
  ['Undertow, Pt. II', 'The Long Drift', '2021', 331, false],
  ['Weathervane', 'Low Water Sessions', '2019', 224, false],
  ['Cold Front Lullaby', 'The Long Drift', '2021', 179, false],
  ['Driftwood Hymn', 'Harbor Lights', '2017', 262, false],
  ['Slack Tide', 'Paper Boats EP', '2015', 187, true],
  ['Breakwater', 'The Long Drift', '2021', 238, false],
  ['Fog Signal', 'Paper Boats EP', '2015', 161, false],
  ['A Very Long Song Title That Keeps Going To Test Wrapping In The List', 'Harbor Lights', '2017', 301, false],
  // Past #10 after filtering, so "Remove song from list" has songs to pull in.
  ['Harbor Clock', 'Low Water Sessions', '2019', 213, false],
  ['Gull Song', 'Harbor Lights', '2017', 178, false],
  ['Lighthouse Keeper', 'The Long Drift', '2021', 254, true],
]

/** Fake raw catalog: it goes through the real filters, dedupe and logging. */
/** A mock setting from the URL (`?name=value`), or from localStorage (`mock:name`) so it survives navigation. */
function mockSetting(name: string): string | null {
  return new URLSearchParams(location.search).get(name) ?? localStorage.getItem(`mock:${name}`)
}

/** Takes 1.2s; `mockDigMs` changes it (0 = instant). The last 40% reports the 'filter' stage. */
export async function mockCatalog(artist: Artist, onStage: (stage: LoadStage) => void = () => {}): Promise<Catalog> {
  const ms = Number(mockSetting('mockDigMs') ?? 1200)
  await new Promise((r) => setTimeout(r, ms * 0.6))
  onStage('filter')
  await new Promise((r) => setTimeout(r, ms * 0.4))
  if (mockSetting('mockDigFail') !== null) throw new Error('mock track loading failure')
  const limit = new URLSearchParams(location.search).get('mockTracks')
  const rows = limit === null ? MOCK_SONGS : MOCK_SONGS.slice(0, Number(limit))
  const albumHue: Record<string, number> = {}
  const fetched: FullTrack[] = rows.map(([name, album, year, secs, explicit], i) => {
    albumHue[album] ??= 40 + Object.keys(albumHue).length * 70
    return {
      id: `mocktrack${i}`,
      name,
      artists: [{ id: artist.id, name: artist.name }],
      duration_ms: secs * 1000,
      popularity: i,
      explicit,
      external_ids: { isrc: `MOCK${i}` },
      external_urls: { spotify: `https://open.spotify.com/track/mocktrack${i}` },
      album: { id: `mockalbum-${album}`, name: album, album_type: 'album', release_date: year, images: fakeImages(albumHue[album]) },
    }
  })
  return { albums: [], fetched, notByArtist: [], speechiness: {}, speechAvailable: true, diag: null }
}
