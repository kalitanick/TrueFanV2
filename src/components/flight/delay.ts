import type { CSSProperties } from 'react'

/** Stagger for a [data-rise] element in the search transition (ms after landing starts). */
export const riseDelay = (ms: number) => ({ '--d': ms }) as CSSProperties

/**
 * Starts a spin part-way through its turn so every record spinning at `periodMs` shows the same
 * angle at the same moment. The flying copy and the real record then line up when they swap.
 */
export const syncedSpin = (periodMs: number): CSSProperties => ({ animationDelay: `-${Math.round(performance.now() % periodMs)}ms` })
