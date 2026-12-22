import { FILTERS, type FilterKey, type FilterSettings } from '../../tracks/userFilters'

/** Defaults for the Save to Spotify dialog (design-save-playlist.md §1). */

export const NAME_MAX = 100
export const DESC_MAX = 300

/** How each filter reads in the playlist description. */
const FILTER_PHRASE: Record<FilterKey, string> = {
  live: 'no live tracks',
  remix: 'no remixes',
  remaster: 'no remasters',
  versions: 'no alternate versions',
}

export const defaultPlaylistName = (artist: string) => `${artist}: Deep Cuts`.slice(0, NAME_MAX)

/** "The least-played tracks by X, dug up with TrueFan. Filters: no live tracks, no remixes." */
export function defaultPlaylistDescription(artist: string, filters: FilterSettings) {
  const on = FILTERS.filter((f) => filters[f.key]).map((f) => FILTER_PHRASE[f.key])
  const text = `The least-played tracks by ${artist}, dug up with TrueFan. Filters: ${on.length ? on.join(', ') : 'none'}.`
  return text.slice(0, DESC_MAX)
}
