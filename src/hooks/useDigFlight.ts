import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { cardHandoff, clearCardHandoff, type CardHandoff } from '../components/flight/handoff'
import { CARD, RECORD_SKIN, RING_RECORD, center, measure, reduceMotion, square, type Box, type FlightPoses } from './useSearchFlight'

/**
 * Artist card -> Digging -> Results (design-transitions.md, steps p-dig and p-list).
 *
 *   enter  copies fly from the card (measured by the search page before it navigated, see
 *          flight/handoff.ts) into the digging pose: card -> big record, Confirm -> its label,
 *          photo -> sleeve, name -> under the sleeve.
 *   dig    the real DigView at rest, record spinning, status line following the real loading.
 *   leave  songs are ready and the dig has lasted MIN_DIG_MS: the list renders and copies fly
 *          from the digging pose into it: record -> Now playing panel, label -> Save as playlist,
 *          sleeve -> header photo, name -> header name. Rows slide in from the right.
 *   list   at rest.
 *
 * Opened directly (reload, link, Back) there is no hand-off: the dig view just fades in.
 * Reduced motion: no copies and no minimum; the list replaces the still dig view.
 */

const MIN_DIG_MS = 1200 // so the record doesn't just flash by when the songs are cached
const FLY_MS = 800 // the 0.75s move, plus a frame or two
const LIST_SETTLE_MS = 1500 // the last rows (0.26s + 9 x 65ms delay, 0.6s slide) are in by then

type Phase = 'enter' | 'dig' | 'leave' | 'list'

const NONE = { x: 0, y: 0, w: 0, h: 0, r: 0, op: 0 }
const EMPTY: FlightPoses = { blob: NONE, green: { ...NONE, label: null }, rec: { ...NONE, stroke: '', record: false, spin: false }, photo: { ...NONE, src: null } }

const docBox = (b: Box): Box => ({ ...b, x: b.x + window.scrollX, y: b.y + window.scrollY })
/** Font size of the [data-fly='name'] element (32px on desktop, smaller on phones). */
const nameSize = (root: HTMLElement, fallback: number) => {
  const el = root.querySelector<HTMLElement>("[data-fly='name']")
  return el ? parseFloat(getComputedStyle(el).fontSize) : fallback
}

export function useDigFlight(mainRef: RefObject<HTMLElement | null>, artistId: string, songsReady: boolean) {
  const [handoff] = useState<CardHandoff | null>(() => (reduceMotion() ? null : cardHandoff(artistId)))
  const [phase, setPhase] = useState<Phase>(handoff ? 'enter' : 'dig')
  const [minDone, setMinDone] = useState(() => reduceMotion())
  const [poses, setPoses] = useState<FlightPoses | null>(null)
  const [animate, setAnimate] = useState(false)
  const leaveFrom = useRef<FlightPoses | null>(null)

  /** Show `start` now and move to `end` on the frame after it painted, so CSS animates between them. */
  const fly = (start: FlightPoses, end: FlightPoses, ms: number, then: () => void) => {
    setAnimate(false)
    setPoses(start)
    let raf = requestAnimationFrame(() => {
      raf = requestAnimationFrame(() => {
        setAnimate(true)
        setPoses(end)
      })
    })
    const t = window.setTimeout(() => {
      setPoses(null)
      setAnimate(false)
      then()
    }, ms)
    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(t)
    }
  }

  useEffect(() => {
    if (minDone) return
    const t = window.setTimeout(() => setMinDone(true), MIN_DIG_MS)
    return () => clearTimeout(t)
  }, [minDone])

  // enter: card -> digging. Runs on the first render; StrictMode's second run just starts it again.
  useLayoutEffect(() => {
    const root = mainRef.current
    if (phase !== 'enter' || !root || !handoff) return
    const disc = measure(root, 'disc')
    const label = measure(root, 'label')
    const sleeve = measure(root, 'sleeve')
    const name = measure(root, 'name')
    if (!disc || !label) return fly(EMPTY, EMPTY, 0, () => setPhase('dig')) // nothing to land on
    const card = docBox(handoff.card)
    const confirm = handoff.confirm ? docBox(handoff.confirm) : square(center(card).cx, center(card).cy, 44)
    const c = center(card)
    const photo = handoff.photo ? { ...docBox(handoff.photo), src: handoff.photo.src } : null
    const cardName = handoff.name ? docBox(handoff.name) : null

    const start: FlightPoses = {
      blob: { ...card, r: 24, op: 1, ...CARD },
      green: { ...confirm, r: confirm.h / 2, op: 1, label: 'confirm' },
      rec: { ...square(c.cx, c.cy, 920), r: 0, op: 0, stroke: RING_RECORD, record: false, spin: false },
      photo: photo ? { ...photo, r: 8, op: 1 } : { ...square(c.cx, c.cy, 160), r: 8, op: 0, src: null },
      name: cardName && handoff.name ? { ...cardName, r: 0, op: 1, text: handoff.name.text, size: handoff.name.size, weight: 700 } : undefined,
    }
    const end: FlightPoses = {
      blob: { ...disc, r: disc.w / 2, op: 1, ...RECORD_SKIN },
      green: { ...label, r: label.w / 2, op: 1, label: null },
      rec: { ...disc, r: 0, op: 1, stroke: RING_RECORD, record: true, spin: true, slow: true },
      photo: photo && sleeve ? { ...sleeve, r: 8, op: 1, src: photo.src } : { ...start.photo, op: 0 },
      name: start.name && name ? { ...start.name, x: name.x, y: name.y, w: name.w, size: nameSize(root, 32) } : undefined,
    }
    return fly(start, end, FLY_MS, () => {
      clearCardHandoff()
      setPhase('dig')
    })
    // Once, on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // dig -> leave: songs are in and the dig has lasted long enough. On the next frame, measure
  // the digging pose while it's still on screen; the render after that shows the list.
  useEffect(() => {
    const root = mainRef.current
    if (phase !== 'dig' || !songsReady || !minDone || !root) return
    const raf = requestAnimationFrame(() => {
      const disc = measure(root, 'disc')
      const label = measure(root, 'label')
      if (reduceMotion() || !disc || !label) {
        setPhase('list')
        return
      }
      const sleeve = measure(root, 'sleeve')
      const name = measure(root, 'name')
      const img = root.querySelector<HTMLImageElement>("[data-fly='sleeve'] img")
      const nameText = root.querySelector("[data-fly='name']")?.textContent ?? ''
      leaveFrom.current = {
        blob: { ...disc, r: disc.w / 2, op: 1, ...RECORD_SKIN },
        green: { ...label, r: label.w / 2, op: 1, label: null },
        rec: { ...disc, r: 0, op: 1, stroke: RING_RECORD, record: true, spin: true, slow: true },
        photo: sleeve && img ? { ...sleeve, r: 8, op: 1, src: img.currentSrc || img.src } : { ...square(center(disc).cx, center(disc).cy, 96), r: 8, op: 0, src: null },
        name: name ? { ...name, r: 0, op: 1, text: nameText, size: nameSize(root, 32), weight: 700 } : undefined,
      }
      setPhase('leave')
    })
    return () => cancelAnimationFrame(raf)
  }, [phase, songsReady, minDone, mainRef])

  // leave: the list is rendered (its landing spots hidden); fly the copies into it.
  useLayoutEffect(() => {
    const root = mainRef.current
    const from = leaveFrom.current
    if (phase !== 'leave' || !root || !from) return
    const panel = measure(root, 'panel')
    const save = measure(root, 'save')
    const photo = measure(root, 'photo')
    const name = measure(root, 'name')
    const dc = center(from.blob)
    // On stacked (phone) layouts the panel may be below the fold: then the record just fades.
    const panelInView = panel && panel.y < window.scrollY + window.innerHeight - 40
    const burstAt = panelInView ? center(panel) : dc

    const end: FlightPoses = {
      blob: panelInView ? { ...panel, r: 24, op: 1, ...CARD } : { ...from.blob, op: 0 },
      green: save ? { ...save, r: save.h / 2, op: 1, label: 'save' } : { ...from.green, op: 0 },
      rec: { ...square(burstAt.cx, burstAt.cy, 500), r: 0, op: 0, stroke: RING_RECORD, record: false, spin: true, slow: true },
      photo: photo && from.photo.src ? { ...photo, r: 8, op: 1, src: from.photo.src } : { ...from.photo, op: 0 },
      name: from.name && name ? { ...from.name, x: name.x, y: name.y, w: name.w, size: nameSize(root, 18), weight: 600 } : undefined,
    }
    return fly(from, end, LIST_SETTLE_MS, () => setPhase('list'))
    // Once per landing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase])

  const flying = phase === 'enter' || phase === 'leave'
  return {
    /** What the page shows: the digging view until the list takes over. */
    view: phase === 'leave' || phase === 'list' ? ('list' as const) : ('dig' as const),
    /** True once the list is at rest (move focus to the headline then). */
    settled: phase === 'list',
    /** Spread on <main>: flight.css keys off these. */
    mainProps: {
      ...(flying ? { 'data-flight': phase } : {}),
      ...(phase === 'enter' && handoff?.photo ? { 'data-photo': '' } : {}),
      ...(!handoff ? { 'data-enter': 'fade' } : {}),
    },
    poses,
    animate,
  }
}
