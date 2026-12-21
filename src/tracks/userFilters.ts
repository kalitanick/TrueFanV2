// Filters the user turns on or off on the Confirm card (design-filters.md, 2026-12-20).
// The UI, the badge count and the fetch settings all come from FILTERS: a new filter is a new entry.
//
// Spotify has no live or remix flag (and `liveness` is deprecated), so detection reads tags:
// - Track title tags: "(...)", "[...]" and " - ..." suffixes. Plain title words never count,
//   so "Live and Let Die" or "Remix the Night" (as a title) are safe.
// - Album names: tags as above, plus album names in known patterns ("Live at ...", "The Remixes").
import type { FullTrack } from './types'

export type FilterKey = 'live' | 'remix'
export type FilterSettings = Record<FilterKey, boolean>

export interface FilterDef {
  key: FilterKey
  label: string
  description: string
  defaultOn: boolean
  /** Why this track matches (e.g. 'title tag "Live at Wembley"'), or null. */
  match: (t: FullTrack) => string | null
}

/** Bracketed parts and a trailing " - ..." part of a name. */
function tags(name: string): string[] {
  const out = [...name.matchAll(/[([]([^)\]]*)[)\]]/g)].map((m) => m[1].trim())
  const dash = name.match(/\s+-\s+(.*)$/)
  if (dash) out.push(dash[1].trim())
  return out
}

function firstMatch(t: FullTrack, tagRe: RegExp, albumRe: RegExp): string | null {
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

// Remix: remix, mix (except "Original Mix"), edit (radio/single edits too, decided 2026-12-20), rework,
// bootleg, flip, VIP, dub, extended (not "Extended Play"), club, rmx.
const REMIX_TAG = /\b(remix(es|ed)?|rmx|(?<!original )mix|edit|rework(ed)?|bootleg|flip|vip|dub|extended(?! play)|club)\b/i
// Remix albums: "The Remixes", "Remixed", "Reworked".
const REMIX_ALBUM = /\b(remix(es|ed)?|reworked)\b/i

export const FILTERS: FilterDef[] = [
  {
    key: 'live',
    label: 'Filter out live tracks',
    description: 'Concert recordings and \u201cLive at\u2026\u201d versions',
    defaultOn: true,
    match: (t) => firstMatch(t, LIVE_TAG, LIVE_ALBUM),
  },
  {
    key: 'remix',
    label: 'Filter out remixes',
    description: 'Remixes, edits and alternate mixes',
    defaultOn: true,
    match: (t) => firstMatch(t, REMIX_TAG, REMIX_ALBUM),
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
      const reason = f.match(t)
      if (!reason) continue
      const on = settings[f.key]
      matches.push({ track: t, filter: f.key, reason, dropped: on })
      if (on) drop = true
    }
    if (!drop) kept.push(t)
  }
  return { kept, matches }
}
