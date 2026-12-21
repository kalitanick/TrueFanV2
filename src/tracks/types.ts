// The fields TrueFan uses from Spotify's album and track objects.
import type { SpotifyImage } from '../spotify/api'

export interface ArtistRef {
  id: string
  name: string
}

export type AlbumGroup = 'album' | 'single' | 'compilation' | 'appears_on'

/** Item from GET /artists/{id}/albums. */
export interface DiscographyAlbum {
  id: string
  name: string
  album_type: string
  album_group?: AlbumGroup
  release_date: string
  total_tracks: number
  artists: ArtistRef[]
}

/** Track as listed inside an album (no popularity, no ISRC). */
export interface SimplifiedTrack {
  id: string
  name: string
  artists: ArtistRef[]
  duration_ms: number
  is_playable?: boolean
}

export interface Paging<T> {
  items: T[]
  total: number
  next: string | null
}

/** Item from GET /albums?ids=. */
export interface FullAlbum extends Omit<DiscographyAlbum, 'album_group'> {
  tracks: Paging<SimplifiedTrack>
}

/** Item from GET /tracks?ids=. */
export interface FullTrack {
  id: string
  name: string
  artists: ArtistRef[]
  duration_ms: number
  popularity: number
  explicit: boolean
  external_ids?: { isrc?: string }
  external_urls: { spotify: string }
  is_playable?: boolean
  linked_from?: { id: string }
  album: { id: string; name: string; album_type: string; release_date: string; images: SpotifyImage[] }
}

/** One song after dedupe: all its versions, and the one we keep. */
export interface Song {
  kept: FullTrack
  versions: FullTrack[] // includes `kept`
  /** Provisional score: max popularity across versions (decision pending). */
  popularity: number
  /**
   * Set when "Filter out alternate versions" grouped several recordings (acoustic, sessions, ...)
   * into this one song: every member song, including the shown one. Kept for a future
   * "see all versions" view.
   */
  grouped?: Song[]
}
