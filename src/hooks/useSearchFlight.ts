import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import type { SearchStatus } from './useArtistSearch'
import { largestImage, type Artist } from '../spotify/api'

/**
 * Search -> artist card transition (design-transitions.md, steps "Searching" and "Artist found").
 *
 * The real page never animates its layout. Instead an overlay (FlightLayer) draws copies of
 * the pieces that turn into each other (the dark shape, the green button, the rings and the
 * photo), measured from the real elements, and moves them with CSS transitions:
 *
 *   idle --search starts--> seek (copies fly from the bar or card into a small spinning record)
 *        --results back, and at least MIN_SEEK_MS later--> settle (copies fly into the new
 *        card, or back into the bar if nothing was found) --SETTLE_MS--> idle (overlay removed;
 *        the copies sit exactly on the real elements, so the swap is invisible)
 *
 * While seeking, the page keeps showing what it showed before (`display`), so the layout
 * doesn't jump under the record. CSS in components/flight/flight.css keys off the data
 * attributes returned in `mainProps`.
 */

const MIN_SEEK_MS = 600 // so the record doesn't just flash by on fast searches
const PHOTO_WAIT_MS = 1500 // longest the record keeps spinning for the new photo to download
const SETTLE_MS = 800 // the shape's 0.75s move; the last detail (0.23s delay + 0.45s rise) is done before it
const RECORD = 132 // small record while searching
const LABEL = 44 // its green label

export interface Box {
  x: number // document coordinates
  y: number
  w: number
  h: number
}
export interface Pose extends Box {
  r: number // corner radius
  op: number
  bg?: string
  bd?: string
}
export interface FlightPoses {
  blob: Pose
  green: Pose & { label: 'search' | 'confirm' | 'save' | null }
  /** `slow`: one turn per 1.8s (digging) instead of 0.9s (searching). */
  rec: Pose & { stroke: string; record: boolean; spin: boolean; slow?: boolean }
  photo: Pose & { src: string | null }
  /** The artist's name (card -> digging -> results header). Height is ignored: the text sets it. */
  name?: Pose & { text: string; size: number; weight: number }
}

type Phase = 'idle' | 'seek' | 'settle'
type From = 'bar' | 'card' | 'none'
type To = 'hero' | 'card' | 'bar'

interface Shown {
  results: Artist[] | null
  searchedQuery: string
}

export const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

export function measure(root: HTMLElement, fly: string): Box | null {
  const el = root.querySelector<HTMLElement>(`[data-fly='${fly}']`)
  if (!el) return null
  const r = el.getBoundingClientRect()
  if (r.width === 0 && r.height === 0) return null
  return { x: r.left + window.scrollX, y: r.top + window.scrollY, w: r.width, h: r.height }
}

export const center = (b: Box) => ({ cx: b.x + b.w / 2, cy: b.y + b.h / 2 })
export const square = (cx: number, cy: number, size: number): Box => ({ x: cx - size / 2, y: cy - size / 2, w: size, h: size })
/** Where the card's middle is on screen (a tall card can run off the bottom). */
function visibleCenter(b: Box) {
  const top = Math.max(b.y, window.scrollY)
  const bottom = Math.min(b.y + b.h, window.scrollY + window.innerHeight)
  return { cx: b.x + b.w / 2, cy: bottom > top ? (top + bottom) / 2 : b.y + b.h / 2 }
}

export const SHAPE = { bg: '#1A1822', bd: '#2A2733' } // search bar (--input, --border)
export const CARD = { bg: '#16141D', bd: '#2A2733' } // card (--surface, --border)
export const RECORD_SKIN = { bg: '#1C1926', bd: '#3A3645' }
const RING_FAINT = '#1F1C28'
export const RING_RECORD = '#38344A'

export function useSearchFlight(mainRef: RefObject<HTMLElement | null>, live: Shown & { status: SearchStatus }) {
  const [phase, setPhase] = useState<Phase>('idle')
  const [from, setFrom] = useState<From>('bar')
  const [held, setHeld] = useState<Shown | null>(null) // what the page shows while seeking
  const [minDone, setMinDone] = useState(false)
  const [poses, setPoses] = useState<FlightPoses | null>(null)
  const [animate, setAnimate] = useState(false)
  const timers = useRef<number[]>([])
  const seekCenter = useRef({ cx: 0, cy: 0 })

  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms))
  /** Apply `next` on the frame after the current poses were painted, so CSS animates between them. */
  const animateTo = (next: FlightPoses) =>
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        setAnimate(true)
        setPoses(next)
      }),
    )

  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  // 1. A search started: copy the bar (or card) and fly it into the small record.
  useLayoutEffect(() => {
    const root = mainRef.current
    if (live.status !== 'loading' || phase === 'seek' || !root || reduceMotion()) return
    timers.current.forEach(clearTimeout)
    timers.current = []

    const card = measure(root, 'card')
    const field = measure(root, 'field')
    const startFrom: From = card ? 'card' : measure(root, 'go') ? 'bar' : 'none'
    const c =
      startFrom === 'card' ? visibleCenter(card!) : startFrom === 'bar' && field ? center(field) : { cx: window.scrollX + window.innerWidth / 2, cy: (field ? field.y + field.h : 0) + 120 }
    seekCenter.current = c

    let start: FlightPoses
    if (startFrom === 'bar' && field) {
      const go = measure(root, 'go')!
      const rings = measure(root, 'rings') ?? square(c.cx, c.cy, 760)
      start = {
        blob: { ...field, r: field.h / 2, op: 1, ...SHAPE },
        green: { ...go, r: go.h / 2, op: 1, label: 'search' },
        rec: { ...rings, r: 0, op: 0.5, stroke: RING_FAINT, record: false, spin: false },
        photo: { ...square(c.cx, c.cy, 160), r: 8, op: 0, src: null },
      }
    } else if (startFrom === 'card' && card) {
      const confirm = measure(root, 'confirm') ?? square(c.cx, c.cy, LABEL)
      const photo = measure(root, 'photo')
      const img = root.querySelector<HTMLImageElement>("[data-fly='photo'] img")
      start = {
        blob: { ...card, r: 24, op: 1, ...CARD },
        green: { ...confirm, r: confirm.h / 2, op: 1, label: 'confirm' },
        rec: { ...square(c.cx, c.cy, 920), r: 0, op: 0, stroke: RING_RECORD, record: false, spin: false },
        photo: photo && img ? { ...photo, r: 8, op: 1, src: img.currentSrc || img.src } : { ...square(c.cx, c.cy, 160), r: 8, op: 0, src: null },
      }
    } else {
      // Nothing on screen to turn into the record: it grows from a point.
      start = {
        blob: { ...square(c.cx, c.cy, 0), r: 0, op: 0, ...RECORD_SKIN },
        green: { ...square(c.cx, c.cy, 0), r: 0, op: 0, label: null },
        rec: { ...square(c.cx, c.cy, 0), r: 0, op: 0, stroke: RING_RECORD, record: true, spin: true },
        photo: { ...square(c.cx, c.cy, 160), r: 8, op: 0, src: null },
      }
    }

    setFrom(startFrom)
    setHeld({ results: live.results, searchedQuery: live.searchedQuery })
    setMinDone(false)
    setPhase('seek')
    setAnimate(false)
    setPoses(start)
    animateTo({
      blob: { ...square(c.cx, c.cy, RECORD), r: RECORD / 2, op: 1, ...RECORD_SKIN },
      green: { ...square(c.cx, c.cy, LABEL), r: LABEL / 2, op: 1, label: null },
      rec: { ...square(c.cx, c.cy, RECORD), r: 0, op: 1, stroke: RING_RECORD, record: true, spin: true },
      photo: { ...start.photo, ...square(c.cx, c.cy, 160), op: 0 },
    })
    later(() => setMinDone(true), MIN_SEEK_MS)
    // Starts on the loading edge only; the rest is read from refs and the DOM.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live.status])

  // 2a. Results are back: download the new top match's photo while the record still spins,
  // so it flies in visible instead of appearing blank (or late) after landing.
  const [loadedPhoto, setLoadedPhoto] = useState<string | null>(null)
  const nextPhoto =
    phase === 'seek' && live.status !== 'loading' && live.results?.[0] ? largestImage(live.results[0].images)?.url : undefined
  useEffect(() => {
    if (!nextPhoto) return
    let done = false
    const finish = () => {
      if (!done) {
        done = true
        setLoadedPhoto(nextPhoto)
      }
    }
    const img = new Image()
    img.src = nextPhoto
    img.decode().then(finish, finish)
    const t = window.setTimeout(finish, PHOTO_WAIT_MS)
    return () => {
      done = true
      clearTimeout(t)
    }
  }, [nextPhoto])
  const photoReady = !nextPhoto || loadedPhoto === nextPhoto

  // 2b. Results and photo are in, and the record has spun long enough: show the real page again.
  // (Adjusted during render, React's alternative to setState in an effect.)
  if (phase === 'seek' && minDone && live.status !== 'loading' && photoReady) {
    setHeld(null)
    setPhase('settle')
  }

  // 3. Land: measure the new layout and fly the copies into it.
  useLayoutEffect(() => {
    const root = mainRef.current
    if (phase !== 'settle' || !root || !poses) return
    const { cx, cy } = seekCenter.current
    const card = measure(root, 'card')
    const field = measure(root, 'field')
    const off = <T extends Pose>(p: T, c = { cx, cy }): T => ({ ...p, ...square(c.cx, c.cy, 0), op: 0 })

    let target: FlightPoses
    if (card) {
      const confirm = measure(root, 'confirm')
      const photo = measure(root, 'photo')
      const img = root.querySelector<HTMLImageElement>("[data-fly='photo'] img")
      const cc = center(card)
      // The photo starts as a small, invisible copy at the record with the real image's shape.
      const startPhoto = photo && img ? { ...square(cx, cy, 160), h: (160 * photo.h) / photo.w, r: 8, op: 0, src: img.currentSrc || img.src } : null
      if (startPhoto) {
        setAnimate(false)
        setPoses({ ...poses, photo: { ...startPhoto, y: cy - startPhoto.h / 2 } })
      }
      target = {
        blob: { ...card, r: 24, op: 1, ...CARD },
        green: confirm ? { ...confirm, r: confirm.h / 2, op: 1, label: 'confirm' } : off({ ...poses.green, label: null }),
        rec: { ...square(cc.cx, cc.cy, 920), r: 0, op: 0, stroke: RING_RECORD, record: false, spin: true }, // bursts outward and fades
        photo: startPhoto && photo ? { ...photo, r: 8, op: 1, src: startPhoto.src } : { ...poses.photo, op: 0 },
      }
    } else if (field) {
      // Nothing found or the search failed: the record turns back into the bar.
      const go = measure(root, 'go')
      const rings = measure(root, 'rings')
      target = {
        blob: { ...field, r: field.h / 2, op: 1, ...SHAPE },
        green: go ? { ...go, r: go.h / 2, op: 1, label: 'search' } : off({ ...poses.green, label: null }),
        rec: rings ? { ...rings, r: 0, op: 0.5, stroke: RING_FAINT, record: false, spin: false } : { ...poses.rec, ...square(cx, cy, 300), op: 0, record: false },
        photo: { ...poses.photo, op: 0 },
      }
    } else {
      target = { blob: off(poses.blob), green: off({ ...poses.green, label: null }), rec: off(poses.rec), photo: off(poses.photo) }
    }
    animateTo(target)
    later(() => {
      setPhase('idle')
      setPoses(null)
      setAnimate(false)
    }, SETTLE_MS)
    // Runs once per landing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase])

  const shown = held ?? live
  const to: To = shown.results?.[0] ? 'card' : shown.results === null ? 'hero' : 'bar'
  const active = phase !== 'idle'

  return {
    /** Spread on <main>: the flight CSS keys off these. */
    mainProps: active ? { 'data-flight': phase, 'data-from': from, 'data-to': to } : {},
    /** What the page should render (held steady while the record spins). */
    shown,
    /** True while the record stands in for the page; hide "Searching…" visually. */
    seeking: phase === 'seek',
    poses,
    animate,
  }
}
