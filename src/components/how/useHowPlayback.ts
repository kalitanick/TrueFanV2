import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { COUNT_MS, STEP_MS, STEP_NUM, type Step } from './howChartModel'

interface Playback {
  st: Step // the step shown
  live: boolean // its animation is playing (false = resting state)
  auto: boolean // the automatic 1→4 sequence is running (shows the progress line)
  num: number // the big number, mid-count while animating
}

/**
 * Drives the How it works chart. Same logic as go()/start()/play() in the design source:
 * - Starts once, when 30% of `chartRef` scrolls into view, and plays steps 1→4.
 * - pick(n): stops the sequence and plays step n only (the current step replays).
 * - replay(): restarts from step 1.
 * - Reduced motion: no animation; shows step 4, and pick(n) jumps to step n's final state.
 */
export function useHowPlayback(chartRef: RefObject<HTMLElement | null>) {
  const [pb, setPbState] = useState<Playback>({ st: 1, live: false, auto: false, num: STEP_NUM[0] })
  // A mirror of the state for timer callbacks, which would otherwise see stale values.
  const cur = useRef(pb)
  const setPb = useCallback((next: Partial<Playback>) => {
    cur.current = { ...cur.current, ...next }
    setPbState(cur.current)
  }, [])

  const timers = useRef({ next: 0, restart: 0, raf: 0 })
  const calm = useRef<MediaQueryList | null>(null)
  const io = useRef<IntersectionObserver | null>(null)

  const stopAll = () => {
    clearTimeout(timers.current.next)
    clearTimeout(timers.current.restart)
    cancelAnimationFrame(timers.current.raf)
  }

  // Play one step's animation and count the number from the previous step's value.
  const start = (st: Step, auto: boolean) => {
    const from = st === 1 ? 0 : [56, 56, 44, 32][st - 1]
    const to = STEP_NUM[st - 1]
    setPb({ st, live: true, auto, num: from })
    const t0 = performance.now()
    const ms = COUNT_MS[st - 1]
    const tick = (t: number) => {
      const k = Math.min(1, Math.max(0, (t - t0) / ms))
      const num = Math.round(from + (to - from) * k)
      if (num !== cur.current.num) setPb({ num })
      if (k < 1) timers.current.raf = requestAnimationFrame(tick)
    }
    timers.current.raf = requestAnimationFrame(tick)
  }

  const go = (st: Step, auto = false) => {
    stopAll()
    if (calm.current?.matches) {
      setPb({ st, live: false, auto: false, num: STEP_NUM[st - 1] })
      return
    }
    if (st === cur.current.st && cur.current.live) {
      // CSS only restarts an animation when it changes, so turn it off for a moment first.
      setPb({ live: false, auto: false })
      timers.current.restart = window.setTimeout(() => start(st, auto), 60)
    } else start(st, auto)
  }

  const play = (st: Step) => {
    go(st, true)
    if (st < 4) timers.current.next = window.setTimeout(() => play((st + 1) as Step), STEP_MS[st - 1])
  }

  useEffect(() => {
    calm.current = window.matchMedia?.('(prefers-reduced-motion: reduce)') ?? null
    const mq = calm.current
    const onMq = () => {
      if (mq?.matches) go(4)
    }
    mq?.addEventListener?.('change', onMq)
    if (mq?.matches) go(4)
    else if (chartRef.current && 'IntersectionObserver' in window) {
      io.current = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            io.current?.disconnect()
            play(1)
          }
        },
        { threshold: 0.3 },
      )
      io.current.observe(chartRef.current)
    } else play(1)

    return () => {
      stopAll()
      io.current?.disconnect()
      mq?.removeEventListener?.('change', onMq)
    }
    // Mount/unmount only; the helpers read refs, not props or state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return {
    ...pb,
    pick: (st: Step) => {
      clearTimeout(timers.current.next)
      io.current?.disconnect()
      go(st)
    },
    replay: () => play(1),
  }
}
