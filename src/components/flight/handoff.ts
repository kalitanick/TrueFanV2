import type { Box } from '../../hooks/useSearchFlight'

/**
 * Card -> digging crosses a route change (/search -> /artist/:id), so the search page can't
 * animate it. On Confirm it measures the card's pieces here (viewport coordinates, taken
 * just before scrolling to the top); the results page picks them up on its first render
 * and flies copies from there. Kept for a moment only: a reload or a later visit starts fresh.
 */
export interface CardHandoff {
  artistId: string
  at: number
  card: Box
  confirm: Box | null
  photo: (Box & { src: string }) | null
  name: (Box & { text: string; size: number }) | null
}

let current: CardHandoff | null = null
const FRESH_MS = 2000

export function leaveCard(h: CardHandoff) {
  current = h
}

/** The hand-off for this artist, if Confirm was just clicked. Not consumed: StrictMode reads it twice. */
export function cardHandoff(artistId: string): CardHandoff | null {
  return current && current.artistId === artistId && performance.now() - current.at < FRESH_MS ? current : null
}

export function clearCardHandoff() {
  current = null
}

/** Viewport box of a [data-fly] element, or null if missing or not laid out. */
export function viewportBox(root: ParentNode, fly: string): Box | null {
  const el = root.querySelector<HTMLElement>(`[data-fly='${fly}']`)
  if (!el) return null
  const r = el.getBoundingClientRect()
  if (r.width === 0 && r.height === 0) return null
  return { x: r.left, y: r.top, w: r.width, h: r.height }
}
