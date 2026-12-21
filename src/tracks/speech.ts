// Relative speechiness: flags tracks that are much more "spoken" than this artist's norm.
// Flagged songs are dropped (decided 2026-12-20).
//
// baseline = median speechiness of the artist's tracks
// spread   = 1.4826 * MAD  (MAD = median of |x - baseline|; 1.4826 scales it to match a std dev)
// score    = (x - baseline) / spread   ("robust z-score": how many spreads above normal)
// flag     = score >= MIN_SCORE  AND  x >= FLOOR   (same as x >= cutoff)
//
// Small catalogs (< MIN_SAMPLE tracks) give a shaky median, so they use a fixed cutoff instead.

export const MIN_SCORE = 3 // how far above the artist's norm counts as an outlier
export const FLOOR = 0.33 // Spotify: below 0.33 is "most likely music"; never flag under it
const MIN_SPREAD = 0.02 // avoids dividing by ~0 when an artist's tracks are all alike
export const MIN_SAMPLE = 10 // fewer tracks than this: use FALLBACK_CUTOFF
export const FALLBACK_CUTOFF = 0.66 // Spotify: above 0.66 is "probably made entirely of spoken words"

export interface SpeechStats {
  baseline: number
  mad: number
  spread: number
  cutoff: number // the speechiness value a track must reach to be flagged
  sampleSize: number
  fallback: boolean // true when the sample was too small and FALLBACK_CUTOFF is used
}

export interface SpeechVerdict {
  score: number | null // null when speechiness is missing
  flag: boolean
}

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b)
  const mid = Math.floor(s.length / 2)
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2
}

export function speechStats(values: number[]): SpeechStats | null {
  if (values.length === 0) return null
  const baseline = median(values)
  const mad = median(values.map((v) => Math.abs(v - baseline)))
  const spread = Math.max(1.4826 * mad, MIN_SPREAD)
  const fallback = values.length < MIN_SAMPLE
  const cutoff = fallback ? FALLBACK_CUTOFF : Math.max(FLOOR, baseline + MIN_SCORE * spread)
  return { baseline, mad, spread, cutoff, sampleSize: values.length, fallback }
}

export function judgeSpeech(value: number | null | undefined, stats: SpeechStats | null): SpeechVerdict {
  if (value == null || !stats) return { score: null, flag: false }
  const score = (value - stats.baseline) / stats.spread
  return { score, flag: value >= stats.cutoff }
}
