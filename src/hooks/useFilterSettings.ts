import { useCallback, useState } from 'react'
import { DEFAULT_FILTERS, FILTERS, type FilterKey, type FilterSettings } from '../tracks/userFilters'

// A UI preference, not Spotify data, so it's fine to keep across visits (decided 2026-12-20).
const STORAGE_KEY = 'truefan_filters'

function read(): FilterSettings {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Partial<Record<string, unknown>>
    // Unknown or missing keys fall back to defaults, so new filters get their default.
    return Object.fromEntries(
      FILTERS.map((f) => [f.key, typeof saved[f.key] === 'boolean' ? saved[f.key] : DEFAULT_FILTERS[f.key]]),
    ) as FilterSettings
  } catch {
    return { ...DEFAULT_FILTERS }
  }
}

/** The user's live/remix toggles. Kept across artists and visits in localStorage. */
export function useFilterSettings() {
  const [settings, setSettings] = useState<FilterSettings>(read)
  const toggle = useCallback((key: FilterKey) => {
    setSettings((prev) => {
      const next = { ...prev, [key]: !prev[key] }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      return next
    })
  }, [])
  return { settings, toggle }
}
