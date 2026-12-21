export function formatDuration(ms: number): string {
  const s = Math.round(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** "2019-04-12", "2019-04" or "2019" -> "2019". */
export const releaseYear = (date: string) => date.slice(0, 4)
