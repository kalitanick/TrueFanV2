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
  'Drake',
  'Beyoncé',
  'The Weeknd',
  'Arctic Monkeys',
  'SZA',
  'Tame Impala',
  'Olivia Rodrigo',
  'Coldplay',
  'Doja Cat',
  'Tyler, The Creator',
  'Lana Del Rey',
  'Nirvana',
  'Queen',
  'Led Zeppelin',
  'Pink Floyd',
  'Gorillaz',
  'Mac Miller',
  'Paramore',
  'Harry Styles',
  'Dua Lipa',
  'Bon Iver',
  'Mitski',
  'Outkast',
  'Fall Out Boy',
  'The Strokes',
]

/** Random index into NAMES, never the same as `prev` (no back-to-back repeats). */
function randomOther(prev: number): number {
  if (prev < 0) return Math.floor(Math.random() * NAMES.length)
  const i = Math.floor(Math.random() * (NAMES.length - 1))
  return i >= prev ? i + 1 : i
}

const FOCUSED_TEXT = 'Type an artist\u2019s name'

/**
 * Placeholder that types and deletes artist names while `active`
 * (input empty and not focused). Static text under reduced motion.
 */
export function useTypewriterPlaceholder(active: boolean): string {
  const reduced = usePrefersReducedMotion()
  const [text, setText] = useState('')
  const nameIndex = useRef(-1) // -1 = not picked yet; survives restarts

  useEffect(() => {
    if (!active || reduced) return
    let len = 0
    let deleting = false
    let timer: number
    // Each run starts on a new random name.
    nameIndex.current = randomOther(nameIndex.current)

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
          nameIndex.current = randomOther(nameIndex.current)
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
