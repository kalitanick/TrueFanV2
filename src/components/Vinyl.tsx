import styles from './Vinyl.module.css'

/** Spinning record on the login screen. Stops under prefers-reduced-motion (see CSS). */
export default function Vinyl() {
  return (
    <svg className={styles.disc} width="440" height="440" viewBox="0 0 440 440" aria-hidden="true">
      <circle cx="220" cy="220" r="216" fill="#15131B" stroke="#2A2733" strokeWidth="2" />
      <circle cx="220" cy="220" r="196" fill="none" stroke="#211E29" strokeWidth="2" />
      <circle cx="220" cy="220" r="176" fill="none" stroke="#211E29" strokeWidth="2" />
      <circle cx="220" cy="220" r="156" fill="none" stroke="#25222E" strokeWidth="2" />
      <circle cx="220" cy="220" r="136" fill="none" stroke="#211E29" strokeWidth="2" />
      <circle cx="220" cy="220" r="116" fill="none" stroke="#211E29" strokeWidth="2" />
      <path d="M220 24 A196 196 0 0 1 396 140" fill="none" stroke="#3A3645" strokeWidth="3" strokeLinecap="round" />
      <circle cx="220" cy="220" r="82" fill="var(--accent)" />
      <circle cx="220" cy="220" r="62" fill="none" stroke="#17120F" strokeOpacity="0.25" strokeWidth="2" />
      <text x="220" y="204" textAnchor="middle" fontFamily="Bricolage Grotesque, sans-serif" fontWeight="800" fontSize="22" fill="#17120F">
        B-SIDES
      </text>
      <text x="220" y="250" textAnchor="middle" fontFamily="Helvetica Neue, Helvetica, Arial, sans-serif" fontWeight="600" fontSize="12" fill="#17120F" letterSpacing="2">
        &amp; DEEP CUTS
      </text>
      <circle cx="220" cy="220" r="7" fill="#0E0D12" />
    </svg>
  )
}
