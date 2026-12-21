// "Filter out alternate versions" (decided with Nick, 2026-12-20).
// Groups recordings of the same song (acoustic, sessions, piano, sped up, "X Version",
// radio/single edits...) into one.
// - A grouped song ranks by its MOST popular version: if any version is well known, it's not a deep cut.
// - The row shows (and plays) the LEAST played version.
// - Versions with no plain original still group with each other.
// - Not grouped: live, remix and remaster tags (their own toggles), demo/karaoke/instrumental
//   (always-on variant drop), and re-recordings like "(Taylor's Version)", which stay separate.
import { PLAIN_EDIT, REMASTER, nameTags, normalizeName } from './dedupe'
import type { Song } from './types'

const VERSION_TAG =
  /\b(acoustic|sessions?|stripped|piano|sped up|slowed|reverb|orchestral|symphonic|a ?cappella|alternate|alt\.?|take|reimagined|video edition|version)\b/i
// Tags these words appear in belong to other filters, or are re-recordings kept separate.
const NOT_A_VERSION = /\b(live|unplugged|in concert|remix(es|ed)?|rmx|mix|edit|demo|karaoke|instrumental)\b|['\u2019]s version/i

const isVersionTag = (tag: string) => {
  // Radio / single / short / album edits are versions; strip that phrase before the "other filter" check,
  // so "Radio Edit" groups but "Radio Edit Remix" stays a remix.
  // Nested brackets in a dash tag ("- Radio Edit (Remastered)") are judged on their own.
  const core = tag.replace(/[([][^)\]]*[)\]]/g, ' ')
  const rest = core.replace(PLAIN_EDIT, ' ')
  const plainEdit = rest !== core
  return (plainEdit || VERSION_TAG.test(core)) && !NOT_A_VERSION.test(rest) && !REMASTER.test(core)
}

/** The song's base name if this title has an alternate-version tag, else null. */
export function versionBase(name: string): { base: string; tag: string } | null {
  const tag = nameTags(name).find(isVersionTag)
  if (tag === undefined) return null
  let n = name.replace(/[([]([^)\]]*)[)\]]/g, (whole, t: string) => (isVersionTag(t) ? ' ' : whole))
  n = n.replace(/\s+-\s+(.*)$/, (whole, t: string) => (isVersionTag(t) ? '' : whole))
  const base = normalizeName(n)
  return base ? { base, tag } : null
}

export interface VersionGroup {
  base: string
  song: Song // the merged song as listed
  members: { song: Song; tag: string | null }[] // tag null = the plain original
}

/** Groups alternate versions. Returns the new song list and every group made (for logging). */
export function groupVersions(songs: Song[]): { songs: Song[]; groups: VersionGroup[] } {
  const byBase = new Map<string, { song: Song; tag: string | null }[]>()
  const plain: Song[] = []
  for (const s of songs) {
    const v = versionBase(s.kept.name)
    if (v) byBase.set(v.base, [...(byBase.get(v.base) ?? []), { song: s, tag: v.tag }])
    else plain.push(s)
  }
  // Plain originals join their versions' group.
  const rest: Song[] = []
  for (const s of plain) {
    const members = byBase.get(normalizeName(s.kept.name))
    if (members) members.unshift({ song: s, tag: null })
    else rest.push(s)
  }

  const groups: VersionGroup[] = []
  for (const [base, members] of byBase) {
    if (members.length === 1) {
      rest.push(members[0].song) // a lone version with nothing to group with
      continue
    }
    const shown = [...members].sort(
      (a, b) =>
        a.song.kept.popularity - b.song.kept.popularity ||
        a.song.kept.album.release_date.localeCompare(b.song.kept.album.release_date),
    )[0].song
    const song: Song = {
      kept: shown.kept,
      versions: members.flatMap((m) => m.song.versions),
      popularity: Math.max(...members.map((m) => m.song.popularity)),
      grouped: members.map((m) => m.song),
    }
    groups.push({ base, song, members })
    rest.push(song)
  }
  return { songs: rest, groups }
}
