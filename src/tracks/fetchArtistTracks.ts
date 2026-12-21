// Fetches an artist's whole catalog, dedupes it and sorts it least popular first.
// Filters: unplayable, commentary, <=30s, dedupe, demo/karaoke/instrumental variants, spoken tracks.
// For now (2026-12-20) the result is only logged to the browser console, to study real data.
//
// Calls: /artists/{id}/albums (10 per page) -> /albums (20 ids) [-> /albums/{id}/tracks for
// albums over 50 tracks] -> /tracks (50 ids, for popularity + ISRC).
import type { Artist } from '../spotify/api'
import { SpotifyClient } from '../spotify/client'
import { dropVariants, type VariantDrop } from './variants'
import { FALLBACK_CUTOFF, FLOOR, MIN_SAMPLE, MIN_SCORE, judgeSpeech, speechStats, type SpeechStats } from './speech'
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
  songs: Song[] // deduped, variants removed, least popular first
  variants: VariantDrop[] // demo / karaoke / instrumental versions dropped
  /** Track ID -> speechiness (0-1) from /audio-features. Empty if the call failed. */
  speechiness: Record<string, number | null>
  speech: {
    available: boolean // false if /audio-features failed: no speech filter ran
    stats: SpeechStats | null
    dropped: Song[] // songs whose kept version is far more spoken than the artist's norm
  }
}

// In-memory only: Spotify Terms allow temporary caching, not stored copies. Cleared on reload.
const CACHE_TTL_MS = 60 * 60 * 1000
const cache = new Map<string, { at: number; result: ArtistTracksResult }>()

// Spoken commentary versions of songs (e.g. "Song - Commentary Version"). Decided 2026-12-20.
const COMMENTARY_TITLE = /\bcommentary\b/i

// Tracks this short are almost always interludes or transitions. Decided 2026-12-20.
const MIN_DURATION_MS = 30_000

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
  const playable = fetched.filter((t) => t.is_playable !== false)
  const commentary = playable.filter((t) => COMMENTARY_TITLE.test(t.name))
  const short = playable.filter((t) => !COMMENTARY_TITLE.test(t.name) && t.duration_ms <= MIN_DURATION_MS)
  const tracks = playable.filter((t) => !COMMENTARY_TITLE.test(t.name) && t.duration_ms > MIN_DURATION_MS)

  // 3b. Speechiness from /audio-features (100 per call), to study spoken-word tracks.
  // Deprecated + restricted endpoint: if it fails, log and carry on without it.
  const speechiness: Record<string, number | null> = {}
  let speechAvailable = true
  await phase('3b audio features', async () => {
    try {
      const pages = await Promise.all(
        chunk(tracks.map((t) => t.id), 100).map((ids) =>
          client.get<{ audio_features: ({ id: string; speechiness: number } | null)[] }>(
            '/audio-features',
            '/audio-features',
            { ids: ids.join(',') },
          ),
        ),
      )
      for (const f of pages.flatMap((p) => p.audio_features)) if (f) speechiness[f.id] = f.speechiness
    } catch (e) {
      speechAvailable = false
      console.warn('[TrueFan] /audio-features failed: speech filter SKIPPED, spoken tracks may remain', e)
    }
  })

  // 4. Dedupe and sort, least popular first.
  const dedupe = dedupeTracks(tracks)
  // 5. Drop demo / karaoke / instrumental versions of songs we already have.
  const { kept: nonVariants, dropped: variants } = dropVariants(dedupe.songs)
  // 6. Drop songs far more spoken than this artist's norm. Baseline uses every version of the
  // remaining songs (variants excluded: instrumentals would drag a rapper's baseline down).
  const stats = speechStats(
    nonVariants.flatMap((x) => x.versions).map((t) => speechiness[t.id]).filter((v): v is number => v != null),
  )
  const spoken = new Set(nonVariants.filter((x) => judgeSpeech(speechiness[x.kept.id], stats).flag))
  const songs = nonVariants
    .filter((x) => !spoken.has(x))
    .sort((a, b) => a.popularity - b.popularity || a.kept.name.localeCompare(b.kept.name))

  const speech = { available: speechAvailable, stats, dropped: [...spoken] }
  const result: ArtistTracksResult = { artist, albums, tracks, dedupe, songs, variants, speechiness, speech }
  cache.set(cacheKey, { at: Date.now(), result })

  logResult(result, { client, phases, notByArtist, unplayable, commentary, short, options }, Math.round(performance.now() - started))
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
  commentary: FullTrack[]
  short: FullTrack[]
  options: FetchOptions
}

type SpeechMap = Record<string, number | null>

/** speechiness, relative score and dry-run flag columns for one track. */
function speechCols(id: string, sp: SpeechMap, stats: SpeechStats | null) {
  const v = sp[id]
  const { score, flag } = judgeSpeech(v, stats)
  return {
    speechiness: v == null ? 'n/a' : Math.round(v * 100) / 100,
    speechBaseline: stats ? Math.round(stats.baseline * 1000) / 1000 : 'n/a', // artist median, same on every row
    speechScore: score == null ? 'n/a' : Math.round(score * 10) / 10,
    speechFlag: flag ? 'SPOKEN' : '', // over the cutoff; songs drop if their kept version is
  }
}

const trackRow = (t: FullTrack, sp: SpeechMap, stats: SpeechStats | null) => ({
  popularity: t.popularity,
  ...speechCols(t.id, sp, stats),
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
  const sp = r.speechiness
  const stats = r.speech.stats
  const trackRowOf = (t: FullTrack) => trackRow(t, sp, stats)
  const songRowOf = (s: Song) => songRow(s, sp, stats)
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
  console.table(r.tracks.map(trackRowOf))
  console.groupEnd()

  if (diag?.notByArtist.length) {
    console.groupCollapsed(`Skipped: ${diag.notByArtist.length} tracks on these releases not credited to ${r.artist.name}`)
    console.table(diag.notByArtist)
    console.groupEnd()
  }
  if (diag?.unplayable.length) {
    console.groupCollapsed(`Skipped: ${diag.unplayable.length} tracks not playable in your market`)
    console.table(diag.unplayable.map(trackRowOf))
    console.groupEnd()
  }

  if (diag?.commentary.length) {
    console.groupCollapsed(`Skipped: ${diag.commentary.length} tracks with "commentary" in the title`)
    console.table(diag.commentary.map(trackRowOf))
    console.groupEnd()
  }

  if (diag?.short.length) {
    console.groupCollapsed(`Skipped: ${diag.short.length} tracks of ${MIN_DURATION_MS / 1000}s or less`)
    console.table(diag.short.map(trackRowOf))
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
    console.table([{ status: 'KEPT', ...trackRowOf(m.kept) }, ...m.dropped.map((t) => ({ status: 'dropped', ...trackRowOf(t) }))])
    console.groupEnd()
  }
  console.groupEnd()

  const variants = r.variants ?? []
  if (variants.length) {
    console.groupCollapsed(`Dropped: ${variants.length} demo / karaoke / instrumental versions of songs already in the list`)
    console.table(
      variants.map((v) => ({
        variant: v.variant.kept.name,
        variantPop: v.variant.popularity,
        album: v.variant.kept.album.name,
        original: v.original.kept.name,
        originalPop: v.original.popularity,
        matchedOn: v.base,
      })),
    )
    console.groupEnd()
  }

  if (dedupe.nearMisses.length) {
    console.groupCollapsed(`Possible duplicates NOT merged (${dedupe.nearMisses.length}): same name, durations differ >3s`)
    for (const n of dedupe.nearMisses) {
      console.info(`"${n.name}"`)
      console.table(n.versions.map(trackRowOf))
    }
    console.groupEnd()
  }
  if (dedupe.missingIsrc.length) {
    console.groupCollapsed(`Tracks with no ISRC (${dedupe.missingIsrc.length}): only name+duration dedupe applies`)
    console.table(dedupe.missingIsrc.map(trackRowOf))
    console.groupEnd()
  }

  const withSpeech = r.tracks.filter((t) => sp[t.id] != null).length
  if (!r.speech.available) {
    console.warn('Speech filter SKIPPED: /audio-features failed. Spoken tracks (interviews, skits) may be in the list.')
  } else {
    console.info(`Speechiness: available for ${withSpeech} of ${r.tracks.length} tracks (Spotify: >0.66 likely all speech, 0.33-0.66 mixed)`)
  }
  if (stats) {
    const r3 = (n: number) => Math.round(n * 1000) / 1000
    const how = stats.fallback
      ? `fixed cutoff ${FALLBACK_CUTOFF}: only ${stats.sampleSize} tracks, fewer than ${MIN_SAMPLE}`
      : `cutoff ${r3(stats.cutoff)} = max(${FLOOR}, baseline ${r3(stats.baseline)} + ${MIN_SCORE} x spread ${r3(stats.spread)})`
    console.groupCollapsed(`Dropped: ${r.speech.dropped.length} spoken songs (${how})`)
    console.info('stats', { ...stats, baseline: r3(stats.baseline), mad: r3(stats.mad), spread: r3(stats.spread), cutoff: r3(stats.cutoff) })
    console.table(r.speech.dropped.map(songRowOf))
    console.groupEnd()
  }

  const zero = r.songs.filter((s) => s.popularity === 0).length
  console.info(`Popularity: ${zero} of ${r.songs.length} songs score 0 (ties at 0 are sorted by name)`)

  console.groupCollapsed(`All songs after dedupe (${r.songs.length}), least popular first`)
  console.table(r.songs.map(songRowOf))
  console.groupEnd()

  console.info('Top 10 least popular:')
  console.table(r.songs.slice(0, 10).map(songRowOf))

  console.info('Full result is on window.__truefan for poking around.')
  console.groupEnd()
  ;(window as unknown as { __truefan: ArtistTracksResult }).__truefan = r
}

const songRow = (s: Song, sp: SpeechMap, stats: SpeechStats | null) => ({
  popularity: s.popularity,
  ...speechCols(s.kept.id, sp, stats),
  name: s.kept.name,
  album: s.kept.album.name,
  type: s.kept.album.album_type,
  versions: s.versions.length,
  versionPops: s.versions.map((v) => v.popularity).join('/'),
  normalized: normalizeName(s.kept.name),
  id: s.kept.id,
})
