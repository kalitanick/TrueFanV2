import styles from './Switch.module.css'

/** On/off toggle (a button with role="switch"). Label it with `labelledBy`, the id of its visible label. */
export default function Switch({ on, onToggle, labelledBy }: { on: boolean; onToggle: () => void; labelledBy: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-labelledby={labelledBy}
      className={`${styles.switch} ${on ? styles.on : ''}`}
      onClick={onToggle}
    >
      <span className={styles.knob} />
    </button>
  )
}
