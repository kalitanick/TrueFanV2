// Filters the user turns on or off on the Confirm card (design-filters.md, 2026-12-20).
// Two kinds: 'drop' filters remove matching tracks before dedupe (live, remix);
// 'group' filters change how recordings merge into songs (remasters in dedupe.ts,
// alternate versions in versions.ts).
// The UI, the badge count and the fetch settings all come from FILTERS: a new filter is a new entry.
//
// Spotify has no live or remix flag (and `liveness` is deprecated), so detection reads tags:
// - Track title tags: "(...)", "[...]" and " - ..." suffixes. Plain title words never count,
//   so "Live and Let Die" or "Remix the Night" (as a title) are safe.
// - Album names: tags as above, plus album names in known patterns ("Live at ...", "The Remixes").
import { PLAIN_EDIT, nameTags as tags } from './dedupe'
import type { FullTrack } from './types'

export type FilterKey = 'live' | 'remix' | 'remaster' | 'versions'
export type FilterSettings = Record<FilterKey, boolean>

export interface FilterDef {
  key: FilterKey
  label: string
  description: string
  defaultOn: boolean
  kind: 'drop' | 'group'
  /** Drop filters: why this track matches (e.g. 'title tag "Live at Wembley"'), or null. */
  match?: (t: FullTrack) => string | null
}


function firstMatch(t: FullTrack, tagRe: { test: (s: string) => boolean }, albumRe: RegExp): string | null {
  const titleTag = tags(t.name).find((x) => tagRe.test(x))
  if (titleTag !== undefined) return `title tag "${titleTag}"`
  const albumTag = tags(t.album.name).find((x) => tagRe.test(x))
  if (albumTag !== undefined) return `album tag "${albumTag}"`
  if (albumRe.test(t.album.name)) return `album "${t.album.name}"`
  return null
}

// Live: "(Live)", "- Live at Wembley", "[Live from ...]", "(Recorded Live)", "MTV Unplugged", "in concert".
const LIVE_TAG = /\b(live|unplugged|in concert)\b/i
// Album names without a tag: "Live at Red Rocks", "Live in Paris", "Alive... Live!", "MTV Unplugged in New York".
// Not "Live Through This": a plain leading "Live" only counts with at/from/in/on after it, or as the whole name.
const LIVE_ALBUM = /(^live\s+(at|from|in|on)\b|^live!?$|\blive!?$|\bunplugged\b|\bin concert\b)/i

// Remix: remix, mix (except "Original Mix"), edit, rework, bootleg, flip, VIP, dub,
// extended (not "Extended Play"), club, rmx.
// Radio / single / short / album edits are NOT remixes: they group as alternate versions
// (changed 2026-12-20, see PLAIN_EDIT in dedupe.ts). "Club Edit" or "Skrillex Edit" still count.
const REMIX_WORDS = /\b(remix(es|ed)?|rmx|(?<!original )mix|edit|rework(ed)?|bootleg|flip|vip|dub|extended(?! play)|club)\b/i
const REMIX_TAG = { test: (tag: string) => REMIX_WORDS.test(tag.replace(PLAIN_EDIT, ' ')) }
// Remix albums: "The Remixes", "Remixed", "Reworked".
const REMIX_ALBUM = /\b(remix(es|ed)?|reworked)\b/i

export const FILTERS: FilterDef[] = [
  {
    key: 'live',
    label: 'Filter out live tracks',
    description: 'Concert recordings and \u201cLive at\u2026\u201d versions',
    defaultOn: true,
    kind: 'drop',
    match: (t) => firstMatch(t, LIVE_TAG, LIVE_ALBUM),
  },
  {
    key: 'remix',
    label: 'Filter out remixes',
    description: 'Remixes, edits and alternate mixes',
    defaultOn: true,
    kind: 'drop',
    match: (t) => firstMatch(t, REMIX_TAG, REMIX_ALBUM),
  },
  {
    // On: a remaster merges with its original (kept if it's the only version). Off: ranked separately.
    key: 'remaster',
    label: 'Filter out remasters',
    description: 'Remastered and anniversary re-releases of the same recording',
    defaultOn: true,
    kind: 'group',
  },
  {
    // On: acoustic, sessions, "X Version"... group into one song. Off: every recording ranks alone.
    key: 'versions',
    label: 'Filter out alternate versions',
    description: 'Acoustic, sessions and other versions of the same song count once',
    defaultOn: true,
    kind: 'group',
  },
]

export const DEFAULT_FILTERS = Object.fromEntries(FILTERS.map((f) => [f.key, f.defaultOn])) as FilterSettings

export const filterCacheKey = (s: FilterSettings) => FILTERS.map((f) => `${f.key}=${s[f.key] ? 1 : 0}`).join(',')

export interface FilterMatch {
  track: FullTrack
  filter: FilterKey
  reason: string
  dropped: boolean // false when the filter is off (logged only)
}

/**
 * Applies the user's filters to tracks (before dedupe). Returns kept tracks and every match,
 * including matches of filters that are off, so the log shows what each filter would catch.
 */
export function applyUserFilters(tracks: FullTrack[], settings: FilterSettings) {
  const kept: FullTrack[] = []
  const matches: FilterMatch[] = []
  for (const t of tracks) {
    let drop = false
    for (const f of FILTERS) {
      const reason = f.match?.(t)
      if (!reason) continue
      const on = settings[f.key]
      matches.push({ track: t, filter: f.key, reason, dropped: on })
      if (on) drop = true
    }
    if (!drop) kept.push(t)
  }
  return { kept, matches }
}
