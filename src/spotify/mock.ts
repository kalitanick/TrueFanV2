// Dev-only fake Spotify data. Enable with `npm run dev:mock`.
// Fictional artists only: never put real Spotify API responses here (Terms IV.4.1).
import type { Artist, SpotifyImage, SpotifyUser } from './api'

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

export async function mockSearch(query: string): Promise<Artist[]> {
  await new Promise((r) => setTimeout(r, 300))
  if (query.toLowerCase().includes('nothing')) return []
  return ARTISTS
}
