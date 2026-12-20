// Fetches an artist's whole catalog, dedupes it and sorts it least popular first.
// For now (2026-12-20) the result is only logged to the browser console, to study real data.
//
// Calls: /artists/{id}/albums (10 per page) -> /albums (20 ids) [-> /albums/{id}/tracks for
// albums over 50 tracks] -> /tracks (50 ids, for popularity + ISRC).
import type { Artist } from '../spotify/api'
import { SpotifyClient } from '../spotify/client'
import { dedupeTracks, normalizeName, type DedupeResult } from './dedupe'
import type { AlbumGroup, DiscographyAlbum, FullAlbum, FullTrack, Paging, SimplifiedTrack, Song } from './types'

export interface FetchOptions {
  includeGroups: AlbumGroup[]
  concurrency: number // max requests in flight
}

export const DEFAULT_OPTIONS: FetchOptions = {
  includeGroups: ['album', 'single'], // compilations / appears_on off by default (2026-12-20)
  concurrency: 4,
}

export interface ArtistTracksResult {
  artist: Artist
  albums: DiscographyAlbum[]
  tracks: FullTrack[] // every playable track by the artist, before dedupe
  dedupe: DedupeResult
  songs: Song[] // deduped, least popular first
}

// In-memory only: Spotify Terms allow temporary caching, not stored copies. Cleared on reload.
const CACHE_TTL_MS = 60 * 60 * 1000
const cache = new Map<string, { at: number; result: ArtistTracksResult }>()

const MARKET = 'from_token' // the user's own country; enables is_playable and relinking

function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size))
  return out
}

export async function fetchArtistTracks(
  artist: Artist,
  options: FetchOptions = DEFAULT_OPTIONS,
): Promise<ArtistTracksResult> {
  const cacheKey = `${artist.id}|${options.includeGroups.join(',')}`
  const hit = cache.get(cacheKey)
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) {
    console.info(`[TrueFan] cache hit for ${artist.name} (fetched ${Math.round((Date.now() - hit.at) / 1000)}s ago)`)
    logResult(hit.result, null, 0)
    return hit.result
  }

  const started = performance.now()
  const client = new SpotifyClient(options.concurrency)
  const phases: Record<string, number> = {}
  const phase = async <T>(name: string, fn: () => Promise<T>): Promise<T> => {
    const t = performance.now()
    const out = await fn()
    phases[name] = Math.round(performance.now() - t)
    return out
  }

  // 1. Every release (paged, 10 at a time).
  const albums = await phase('1 releases', async () => {
    const params = { include_groups: options.includeGroups.join(','), market: MARKET, limit: 10 }
    const path = `/artists/${artist.id}/albums`
    const first = await client.get<Paging<DiscographyAlbum>>('/artists/{id}/albums', path, { ...params, offset: 0 })
    const offsets = []
    for (let o = first.items.length; o < first.total; o += 10) offsets.push(o)
    const rest = await Promise.all(
      offsets.map((offset) => client.get<Paging<DiscographyAlbum>>('/artists/{id}/albums', path, { ...params, offset })),
    )
    return [first, ...rest].flatMap((p) => p.items)
  })

  // 2. Album details with their track lists (20 albums per call).
  const fullAlbums = await phase('2 album tracks', async () => {
    const pages = await Promise.all(
      chunk(albums.map((a) => a.id), 20).map((ids) =>
        client.get<{ albums: (FullAlbum | null)[] }>('/albums', '/albums', { ids: ids.join(','), market: MARKET }),
      ),
    )
    const full = pages.flatMap((p) => p.albums).filter((a): a is FullAlbum => a !== null)
    // Albums over 50 tracks: fetch the remaining track pages.
    await Promise.all(
      full
        .filter((a) => a.tracks.items.length < a.tracks.total)
        .map(async (a) => {
          const offsets = []
          for (let o = a.tracks.items.length; o < a.tracks.total; o += 50) offsets.push(o)
          const more = await Promise.all(
            offsets.map((offset) =>
              client.get<Paging<SimplifiedTrack>>('/albums/{id}/tracks', `/albums/${a.id}/tracks`, {
                market: MARKET,
                limit: 50,
                offset,
              }),
            ),
          )
          console.info(`[TrueFan] "${a.name}" has ${a.tracks.total} tracks; fetched ${offsets.length} extra page(s)`)
          a.tracks.items.push(...more.flatMap((p) => p.items))
        }),
    )
    return full
  })

  // Keep only tracks the artist is credited on (any position, matched by ID).
  const notByArtist: { album: string; track: string; artists: string }[] = []
  const trackIds = new Set<string>()
  for (const album of fullAlbums) {
    for (const t of album.tracks.items) {
      if (t.artists.some((a) => a.id === artist.id)) trackIds.add(t.id)
      else notByArtist.push({ album: album.name, track: t.name, artists: t.artists.map((a) => a.name).join(', ') })
    }
  }

  // 3. Full track objects: popularity + ISRC (50 per call).
  const fetched = await phase('3 track details', async () => {
    const pages = await Promise.all(
      chunk([...trackIds], 50).map((ids) =>
        client.get<{ tracks: (FullTrack | null)[] }>('/tracks', '/tracks', { ids: ids.join(','), market: MARKET }),
      ),
    )
    return pages.flatMap((p) => p.tracks).filter((t): t is FullTrack => t !== null)
  })

  const unplayable = fetched.filter((t) => t.is_playable === false)
  const tracks = fetched.filter((t) => t.is_playable !== false)

  // 4. Dedupe and sort, least popular first.
  const dedupe = dedupeTracks(tracks)
  const songs = [...dedupe.songs].sort((a, b) => a.popularity - b.popularity || a.kept.name.localeCompare(b.kept.name))

  const result: ArtistTracksResult = { artist, albums, tracks, dedupe, songs }
  cache.set(cacheKey, { at: Date.now(), result })

  logResult(result, { client, phases, notByArtist, unplayable, options }, Math.round(performance.now() - started))
  return result
}

// ---------------------------------------------------------------------------
// Logging. Output stays in the user's own browser console.
// ---------------------------------------------------------------------------

interface FetchDiagnostics {
  client: SpotifyClient
  phases: Record<string, number>
  notByArtist: { album: string; track: string; artists: string }[]
  unplayable: FullTrack[]
  options: FetchOptions
}

const trackRow = (t: FullTrack) => ({
  popularity: t.popularity,
  name: t.name,
  album: t.album.name,
  type: t.album.album_type,
  released: t.album.release_date,
  duration: formatDuration(t.duration_ms),
  isrc: t.external_ids?.isrc ?? '(none)',
  id: t.id,
})

function formatDuration(ms: number): string {
  const s = Math.round(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

function logResult(r: ArtistTracksResult, diag: FetchDiagnostics | null, totalMs: number) {
  const { dedupe } = r
  const title = `[TrueFan] ${r.artist.name}: ${r.albums.length} releases, ${r.tracks.length} tracks, ${r.songs.length} songs after dedupe`
  console.group(title)

  if (diag) {
    const calls = Object.values(diag.client.stats.calls).reduce((a, b) => a + b, 0)
    console.groupCollapsed(`Calls: ${calls} in ${totalMs}ms, ${diag.client.stats.retries.length} retries`)
    console.info('options', diag.options)
    console.table(diag.client.stats.calls)
    console.info('time per phase (ms)', diag.phases)
    if (diag.client.stats.retries.length) console.table(diag.client.stats.retries)
    console.groupEnd()
  }

  console.groupCollapsed(`Releases fetched (${r.albums.length})`)
  console.table(
    r.albums.map((a) => ({
      name: a.name,
      group: a.album_group,
      type: a.album_type,
      released: a.release_date,
      tracks: a.total_tracks,
      artists: a.artists.map((x) => x.name).join(', '),
      id: a.id,
    })),
  )
  console.groupEnd()

  console.groupCollapsed(`Tracks fetched (${r.tracks.length}, before dedupe)`)
  console.table(r.tracks.map(trackRow))
  console.groupEnd()

  if (diag?.notByArtist.length) {
    console.groupCollapsed(`Skipped: ${diag.notByArtist.length} tracks on these releases not credited to ${r.artist.name}`)
    console.table(diag.notByArtist)
    console.groupEnd()
  }
  if (diag?.unplayable.length) {
    console.groupCollapsed(`Skipped: ${diag.unplayable.length} tracks not playable in your market`)
    console.table(diag.unplayable.map(trackRow))
    console.groupEnd()
  }

  const byReason = (reason: string) => dedupe.merges.filter((m) => m.reason === reason)
  console.groupCollapsed(
    `Dedupe: ${dedupe.merges.length} merges (${byReason('isrc').length} by ISRC, ${byReason('name+duration').length} by name+duration)`,
  )
  for (const m of dedupe.merges) {
    console.groupCollapsed(
      `[${m.reason}] kept "${m.kept.name}" from "${m.kept.album.name}" (pop ${m.kept.popularity}); dropped ${m.dropped.length}`,
    )
    console.info(m.reason === 'isrc' ? `ISRC ${m.key}` : `normalized name "${m.key}"`)
    console.table([{ status: 'KEPT', ...trackRow(m.kept) }, ...m.dropped.map((t) => ({ status: 'dropped', ...trackRow(t) }))])
    console.groupEnd()
  }
  console.groupEnd()

  if (dedupe.nearMisses.length) {
    console.groupCollapsed(`Possible duplicates NOT merged (${dedupe.nearMisses.length}): same name, durations differ >3s`)
    for (const n of dedupe.nearMisses) {
      console.info(`"${n.name}"`)
      console.table(n.versions.map(trackRow))
    }
    console.groupEnd()
  }
  if (dedupe.missingIsrc.length) {
    console.groupCollapsed(`Tracks with no ISRC (${dedupe.missingIsrc.length}): only name+duration dedupe applies`)
    console.table(dedupe.missingIsrc.map(trackRow))
    console.groupEnd()
  }

  const zero = r.songs.filter((s) => s.popularity === 0).length
  console.info(`Popularity: ${zero} of ${r.songs.length} songs score 0 (ties at 0 are sorted by name)`)

  console.groupCollapsed(`All songs after dedupe (${r.songs.length}), least popular first`)
  console.table(r.songs.map(songRow))
  console.groupEnd()

  console.info('Top 10 least popular:')
  console.table(r.songs.slice(0, 10).map(songRow))

  console.info('Full result is on window.__truefan for poking around.')
  console.groupEnd()
  ;(window as unknown as { __truefan: ArtistTracksResult }).__truefan = r
}

const songRow = (s: Song) => ({
  popularity: s.popularity,
  name: s.kept.name,
  album: s.kept.album.name,
  type: s.kept.album.album_type,
  versions: s.versions.length,
  versionPops: s.versions.map((v) => v.popularity).join('/'),
  normalized: normalizeName(s.kept.name),
  id: s.kept.id,
})
