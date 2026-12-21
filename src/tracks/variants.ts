// Variant detection: drops demo / karaoke / instrumental versions of songs the artist
// already has in the list. A variant with no matching original stays. Decided 2026-12-20.
import { normalizeName } from './dedupe'
import type { Song } from './types'

const VARIANT = /\b(demo|karaoke|instrumental)\b/i

/**
 * If the name has a variant tag, returns the name without it (normalized), else null.
 * Handles "Song (Instrumental)", "Song - Demo", "Song - Remix Instrumental", "Song Instrumental".
 */
export function variantBase(name: string): string | null {
  let found = false
  const strip = (whole: string, tag: string) => {
    if (!VARIANT.test(tag)) return whole
    found = true
    return ' '
  }
  let n = name.replace(/[([]([^)\]]*)[)\]]/g, strip)
  n = n.replace(/\s+-\s+(.*)$/, strip)
  n = n.replace(/\s+(demo|karaoke|instrumental)(\s+version)?\s*$/i, () => {
    found = true
    return ''
  })
  if (!found) return null
  return normalizeName(n) || null // a song literally called "Demo" has no base
}

export interface VariantDrop {
  variant: Song
  original: Song
  base: string
}

export function dropVariants(songs: Song[]): { kept: Song[]; dropped: VariantDrop[] } {
  // Originals: songs without a variant tag, by normalized name.
  const originals = new Map<string, Song>()
  for (const s of songs) {
    if (variantBase(s.kept.name) === null) originals.set(normalizeName(s.kept.name), s)
  }
  const kept: Song[] = []
  const dropped: VariantDrop[] = []
  for (const s of songs) {
    const base = variantBase(s.kept.name)
    const original = base ? originals.get(base) : undefined
    if (base && original) dropped.push({ variant: s, original, base })
    else kept.push(s)
  }
  return { kept, dropped }
}
