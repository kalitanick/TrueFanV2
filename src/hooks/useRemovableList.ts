import { useEffect, useState } from 'react'
import type { Song } from '../tracks/types'

/** How many songs the results page shows. */
export const TOP_N = 10
/** The Undo toast hides itself after this long. */
const TOAST_MS = 6000

/** Songs are identified by the id of the track we show for them. */
const idOf = (s: Song) => s.kept.id

interface State {
  key: string // the list these removals belong to
  removed: string[] // in removal order
  selectedId: string | null // null = the first song
  justAdded: string | null // the song pulled in by the latest removal ("Just added" pill)
  toast: { id: string; title: string; n: number } | null // n makes each toast a fresh timer
}

const fresh = (key: string): State => ({ key, removed: [], selectedId: null, justAdded: null, toast: null })
const topOf = (all: Song[], removed: string[]) => all.filter((s) => !removed.includes(idOf(s))).slice(0, TOP_N)

/**
 * The visible top 10, plus "remove this song" (design-remove-song.md).
 *
 * `all` is every song, least popular first. Removing one hides it, and the next song in `all`
 * fills the gap, so no Spotify calls are needed. Removals are not saved: they reset when
 * `listKey` changes (new artist, filters or retry) and when the page unmounts or reloads.
 */
export function useRemovableList(all: Song[], listKey: string) {
  const [state, setState] = useState<State>(() => fresh(listKey))
  // Reset during render when the list changes (React's alternative to setState in an effect).
  if (state.key !== listKey) setState(fresh(listKey))
  const s = state.key === listKey ? state : fresh(listKey)

  const visible = topOf(all, s.removed)
  const found = visible.findIndex((song) => idOf(song) === s.selectedId)
  const selected = found < 0 ? 0 : found

  // Hide the toast after a few seconds. A new removal restarts the timer.
  const toastN = s.toast?.n
  useEffect(() => {
    if (toastN === undefined) return
    const timer = setTimeout(() => setState((st) => (st.toast?.n === toastN ? { ...st, toast: null } : st)), TOAST_MS)
    return () => clearTimeout(timer)
  }, [toastN])

  /** Select the song at this rank (0-based). */
  const select = (i: number) => setState({ ...s, selectedId: visible[i] ? idOf(visible[i]) : null })

  /** Remove the selected song. The song now at its rank (or the new last song) is selected. */
  const removeSelected = () => {
    const gone = visible[selected]
    if (!gone) return
    const removed = [...s.removed, idOf(gone)]
    const next = topOf(all, removed)
    const added = next.find((song) => !visible.includes(song))
    const nowSelected = next[selected] ?? next[next.length - 1]
    setState({
      ...s,
      removed,
      selectedId: nowSelected ? idOf(nowSelected) : null,
      justAdded: added ? idOf(added) : null,
      toast: { id: idOf(gone), title: gone.kept.name, n: (s.toast?.n ?? 0) + 1 },
    })
    return gone
  }

  /** Put the song from the current toast back in its place and select it. */
  const undo = () => {
    if (!s.toast) return
    const id = s.toast.id
    setState({ ...s, removed: s.removed.filter((r) => r !== id), selectedId: id, justAdded: null, toast: null })
  }

  /** Bring back every removed song. Keeps the current selection if it's still in the top 10. */
  const restoreAll = () => setState({ ...s, removed: [], justAdded: null, toast: null })

  return {
    visible,
    selected,
    select,
    removedCount: s.removed.length,
    justAdded: s.justAdded,
    toast: s.toast,
    removeSelected,
    undo,
    restoreAll,
  }
}
