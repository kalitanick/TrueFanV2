import type { CSSProperties } from 'react'

/** Stagger for a [data-rise] element in the search transition (ms after landing starts). */
export const riseDelay = (ms: number) => ({ '--d': ms }) as CSSProperties
