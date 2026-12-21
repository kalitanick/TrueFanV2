// Merges duplicate versions of the same song (album vs single vs deluxe vs remaster).
// Pass 1: same ISRC = same recording.
// Pass 2 (fallback, for re-issues with a new ISRC): same normalized name and
// duration within DURATION_TOLERANCE_MS.
import type { FullTrack, Song } from './types'

export const DURATION_TOLERANCE_MS = 3000

export type MergeReason = 'isrc' | 'name+duration'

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
const PACKAGING = /\b(feat\.?|ft\.?|featuring|with|remaster(ed)?|mono|stereo|single|album|version|edit|bonus|deluxe|explicit|clean)\b/
// ...unless they also say it's a different recording.
const DIFFERENT_RECORDING = /\b(commentary|live|remix|mix|acoustic|demo|instrumental|unplugged|session|cover|rework|reprise|a ?cappella|karaoke|sped up|slowed)\b/

const isPackaging = (tag: string) => PACKAGING.test(tag) && !DIFFERENT_RECORDING.test(tag)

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

export function dedupeTracks(tracks: FullTrack[]): DedupeResult {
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
  const byName = new Map<string, FullTrack[][]>()
  for (const g of groups) {
    const key = normalizeName(pickKept(g).name)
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
    if (clusters.length > 1) nearMisses.push({ name, versions: clusters.map(pickKept) })
    groups.push(...clusters)
  }

  const songs = groups.map((versions) => {
    const kept = pickKept(versions)
    return { kept, versions, popularity: Math.max(...versions.map((v) => v.popularity)) }
  })
  return { songs, merges, nearMisses, missingIsrc }
}
