import { useId, useState } from 'react'
import { FILTERS, type FilterKey, type FilterSettings } from '../tracks/userFilters'
import styles from './FiltersPanel.module.css'

function badgeText(n: number): string {
  if (n === 0) return 'No filters applied'
  return `${n} filter${n === 1 ? '' : 's'} applied`
}

/** Expandable "Filters" section on the Confirm card. Rows come from FILTERS. Starts closed. */
export default function FiltersPanel({ settings, onToggle }: { settings: FilterSettings; onToggle: (key: FilterKey) => void }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const panelId = `${id}-panel`
  const active = FILTERS.filter((f) => settings[f.key]).length

  return (
    <div className={styles.box}>
      <button type="button" className={styles.bar} aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(!open)}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
          <circle cx="16" cy="7" r="2" />
          <circle cx="10" cy="17" r="2" />
        </svg>
        <span>Filters</span>
        <span className={`${styles.badge} ${active ? styles.badgeOn : ''}`}>{badgeText(active)}</span>
        <span className={styles.spacer} />
        <svg className={`${styles.chevron} ${open ? styles.chevronUp : ''}`} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div id={panelId} className={styles.panel}>
          {FILTERS.map((f) => {
            const labelId = `${id}-${f.key}`
            const on = settings[f.key]
            return (
              <div key={f.key} className={styles.row}>
                <div className={styles.text}>
                  <span id={labelId} className={styles.label}>
                    {f.label}
                  </span>
                  <span className={styles.description}>{f.description}</span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={on}
                  aria-labelledby={labelId}
                  className={`${styles.switch} ${on ? styles.switchOn : ''}`}
                  onClick={() => onToggle(f.key)}
                >
                  <span className={styles.knob} />
                </button>
              </div>
            )
          })}
          <p className={styles.note}>Filters change which tracks make your deep cuts. More coming soon.</p>
        </div>
      )}
    </div>
  )
}
