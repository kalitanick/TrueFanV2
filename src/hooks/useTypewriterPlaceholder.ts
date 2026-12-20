import { useEffect, useRef, useState } from 'react'
import { usePrefersReducedMotion } from './usePrefersReducedMotion'

// Hard-coded examples, not Spotify data.
const NAMES = [
  'Taylor Swift',
  'Radiohead',
  'Kendrick Lamar',
  'Fleetwood Mac',
  'Bad Bunny',
  'Phoebe Bridgers',
  'Daft Punk',
  'The Beatles',
  'Billie Eilish',
  'Frank Ocean',
]

const FOCUSED_TEXT = 'Type an artist\u2019s name'

/**
 * Placeholder that types and deletes artist names while `active`
 * (input empty and not focused). Static text under reduced motion.
 */
export function useTypewriterPlaceholder(active: boolean): string {
  const reduced = usePrefersReducedMotion()
  const [text, setText] = useState('')
  const nameIndex = useRef(0) // survives restarts, so we move on to the next name

  useEffect(() => {
    if (!active || reduced) return
    let len = 0
    let deleting = false
    let timer: number

    const tick = () => {
      const name = NAMES[nameIndex.current]
      let wait: number
      if (!deleting) {
        len += 1
        const done = len >= name.length
        wait = done ? 1500 : 70 + Math.random() * 60
        deleting = done
      } else {
        len -= 1
        wait = 35
        if (len <= 0) {
          deleting = false
          nameIndex.current = (nameIndex.current + 1) % NAMES.length
          wait = 400
        }
      }
      setText(name.slice(0, Math.max(len, 0)) + '|')
      timer = window.setTimeout(tick, wait)
    }

    tick()
    return () => window.clearTimeout(timer)
  }, [active, reduced])

  if (!active) return FOCUSED_TEXT
  if (reduced) return 'Try \u201cRadiohead\u201d'
  return text
}
