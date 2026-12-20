import { useCallback, useEffect, useRef, useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import { AuthError, searchArtists, type Artist } from '../spotify/api'

const DEBOUNCE_MS = 350

export type SearchStatus = 'idle' | 'loading' | 'done' | 'error'

/**
 * Artist search that runs after a pause in typing, or right away via `searchNow`.
 * `results[0]` is the top match; `promote(i)` swaps result i into that spot.
 */
export function useArtistSearch() {
  const { disconnect } = useAuth()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Artist[] | null>(null)
  const [searchedQuery, setSearchedQuery] = useState('')
  const [status, setStatus] = useState<SearchStatus>('idle')

  const lastQuery = useRef('') // avoids re-running the same search (Terms IV.2.4.2)
  const inFlight = useRef<AbortController | null>(null)

  const run = useCallback(
    async (raw: string) => {
      const q = raw.trim()
      if (!q || q === lastQuery.current) return
      lastQuery.current = q
      inFlight.current?.abort()
      const controller = new AbortController()
      inFlight.current = controller
      setStatus('loading')
      try {
        const items = await searchArtists(q, controller.signal)
        setResults(items)
        setSearchedQuery(q)
        setStatus('done')
      } catch (e) {
        if (controller.signal.aborted) return
        lastQuery.current = '' // allow a retry
        if (e instanceof AuthError) return disconnect()
        console.warn(e)
        setStatus('error')
      }
    },
    [disconnect],
  )

  // An empty box clears the results.
  const updateQuery = useCallback((q: string) => {
    setQuery(q)
    if (!q.trim()) {
      inFlight.current?.abort()
      lastQuery.current = ''
      setResults(null)
      setStatus('idle')
    }
  }, [])

  // Debounced search on typing.
  useEffect(() => {
    if (!query.trim()) return
    const timer = window.setTimeout(() => run(query), DEBOUNCE_MS)
    return () => window.clearTimeout(timer)
  }, [query, run])

  useEffect(() => () => inFlight.current?.abort(), [])

  const promote = useCallback((index: number) => {
    setResults((prev) => {
      if (!prev || index <= 0 || index >= prev.length) return prev
      const next = [...prev]
      ;[next[0], next[index]] = [next[index], next[0]]
      return next
    })
  }, [])

  return { query, setQuery: updateQuery, searchNow: () => run(query), results, searchedQuery, status, promote }
}
