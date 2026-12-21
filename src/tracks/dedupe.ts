// Merges duplicate versions of the same song (album vs single vs deluxe vs remaster).
// Pass 1: same ISRC = same recording.
// Pass 2 (fallback, for re-issues with a new ISRC): same normalized name and
// duration within DURATION_TOLERANCE_MS.
// Remasters (the "Filter out remasters" toggle, decided 2026-12-20): when merging is on, a remaster
// joins its original even if the durations differ (if exactly one original matches). When off,
// remasters are kept as separate recordings. Same-ISRC tracks are identical audio and always merge.
import type { FullTrack, Song } from './types'

export const DURATION_TOLERANCE_MS = 3000

export type MergeReason = 'isrc' | 'name+duration' | 'remaster'

export interface MergeEvent {
  reason: MergeReason
  key: string
  kept: FullTrack
  dropped: FullTrack[]
}

/** Same normalized name, but durations too far apart to merge. Worth eyeballing. */
export interface NearMiss {
  name: string
  versions: FullTrack[]
}

// Bracketed tags or " - " suffixes with these words are packaging, not a different recording.
const PACKAGING = /\b(feat\.?|ft\.?|featuring|with|mono|stereo|single|album|version|edit|bonus|deluxe|explicit|clean)\b/
// Remaster tags ("Remastered 2011", "50th Anniversary Edition"). Stripped from names unless keepRemaster.
export const REMASTER = /\b(re-?master(ed)?|anniversary)\b/i
// ...unless they also say it's a different recording.
const DIFFERENT_RECORDING = /\b(commentary|live|remix|mix|acoustic|demo|instrumental|unplugged|session|cover|rework|reprise|a ?cappella|karaoke|sped up|slowed|stripped|piano|orchestral|symphonic|reimagined|alternate|reverb)\b/

// Shortened cuts of the same song: "Radio Edit", "Single Edit", "Short Edit", "Album Edit", or a bare "Edit".
// ("Club Edit" / "Skrillex Edit" are not plain edits: they stay remixes.)
// Alternate versions (grouped by versions.ts), not remixes (Nick, 2026-12-20: Da Funk's radio edit
// is its most popular version, so dropping it made the song look like a deep cut).
export const PLAIN_EDIT = /^\s*edit\s*$|\b(radio|single|short|album)\s+edit\b/gi

// Re-recordings such as "(Taylor's Version)" are new recordings and stay separate (Nick, 2026-12-20).
const RERECORDING = /['\u2019]s version\b/i

const isPackaging = (tag: string) =>
  (PACKAGING.test(tag) || REMASTER.test(tag)) && !DIFFERENT_RECORDING.test(tag) && !RERECORDING.test(tag)

/** Bracketed parts and a trailing " - ..." part of a name. */
export function nameTags(name: string): string[] {
  const out = [...name.matchAll(/[([]([^)\]]*)[)\]]/g)].map((m) => m[1].trim())
  const dash = name.match(/\s+-\s+(.*)$/)
  if (dash) out.push(dash[1].trim())
  return out
}

/** Why a track counts as a remaster (title tag, album tag or album name), or null. */
export function remasterReason(t: FullTrack): string | null {
  const titleTag = nameTags(t.name).find((x) => REMASTER.test(x))
  if (titleTag !== undefined) return `title tag "${titleTag}"`
  if (REMASTER.test(t.album.name)) return `album "${t.album.name}"`
  return null
}

/** "Song (feat. X) - Remastered 2011" -> "song". Exported for logging. */
export function normalizeName(name: string): string {
  let n = name.toLowerCase()
  n = n.replace(/[([]([^)\]]*)[)\]]/g, (whole, tag: string) => (isPackaging(tag) ? ' ' : whole))
  n = n.replace(/\s+-\s+(.*)$/, (whole, tag: string) => (isPackaging(tag) ? '' : whole))
  return n
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '') // accents
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

/** Which version represents a song: most popular, then album over single, then earliest release. */
function pickKept(versions: FullTrack[]): FullTrack {
  const typeRank = (t: FullTrack) => (t.album.album_type === 'album' ? 0 : t.album.album_type === 'single' ? 1 : 2)
  return [...versions].sort(
    (a, b) =>
      b.popularity - a.popularity ||
      typeRank(a) - typeRank(b) ||
      a.album.release_date.localeCompare(b.album.release_date),
  )[0]
}

export interface DedupeResult {
  songs: Song[]
  merges: MergeEvent[]
  nearMisses: NearMiss[]
  missingIsrc: FullTrack[]
}

export function dedupeTracks(tracks: FullTrack[], mergeRemasters = true): DedupeResult {
  const merges: MergeEvent[] = []
  const missingIsrc = tracks.filter((t) => !t.external_ids?.isrc)

  // Pass 1: group by ISRC. Tracks without one start as their own group.
  const byIsrc = new Map<string, FullTrack[]>()
  for (const t of tracks) {
    const key = t.external_ids?.isrc ?? `no-isrc:${t.id}`
    byIsrc.set(key, [...(byIsrc.get(key) ?? []), t])
  }
  let groups: FullTrack[][] = []
  for (const [isrc, versions] of byIsrc) {
    groups.push(versions)
    if (versions.length > 1) {
      const kept = pickKept(versions)
      merges.push({ reason: 'isrc', key: isrc, kept, dropped: versions.filter((v) => v !== kept) })
    }
  }

  // Pass 2: within the same normalized name, merge groups with close durations.
  // With remaster merging off, remasters get their own key so they never join an original.
  const isRemasterGroup = (g: FullTrack[]) => g.every((t) => remasterReason(t) !== null)
  const byName = new Map<string, FullTrack[][]>()
  for (const g of groups) {
    const key = normalizeName(pickKept(g).name) + (!mergeRemasters && isRemasterGroup(g) ? ' [remaster]' : '')
    byName.set(key, [...(byName.get(key) ?? []), g])
  }
  groups = []
  const nearMisses: NearMiss[] = []
  for (const [name, sameName] of byName) {
    const clusters: FullTrack[][] = []
    for (const g of sameName) {
      const dur = pickKept(g).duration_ms
      const match = clusters.find((c) => Math.abs(pickKept(c).duration_ms - dur) <= DURATION_TOLERANCE_MS)
      if (match) {
        match.push(...g)
        const kept = pickKept(match)
        // Lists every non-kept version in the merged group (may repeat ISRC drops).
        merges.push({ reason: 'name+duration', key: name, kept, dropped: match.filter((v) => v !== kept) })
      } else {
        clusters.push([...g])
      }
    }
    // Remaster pass: a remaster-only cluster joins the one original of the same name,
    // whatever its duration. With several originals it's ambiguous, so it stays apart.
    if (mergeRemasters) {
      const originals = clusters.filter((c) => !isRemasterGroup(c))
      if (originals.length === 1) {
        for (const c of clusters.filter(isRemasterGroup)) {
          originals[0].push(...c)
          clusters.splice(clusters.indexOf(c), 1)
          const kept = pickKept(originals[0])
          merges.push({ reason: 'remaster', key: name, kept, dropped: originals[0].filter((v) => v !== kept) })
        }
      }
    }
    if (clusters.length > 1) nearMisses.push({ name, versions: clusters.map(pickKept) })
    groups.push(...clusters)
  }

  const songs = groups.map((versions) => {
    const kept = pickKept(versions)
    return { kept, versions, popularity: Math.max(...versions.map((v) => v.popularity)) }
  })
  return { songs, merges, nearMisses, missingIsrc }
}
