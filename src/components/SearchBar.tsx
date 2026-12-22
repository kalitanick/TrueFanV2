import { useRef, useState, type FormEvent } from 'react'
import { useTypewriterPlaceholder } from '../hooks/useTypewriterPlaceholder'
import { riseDelay } from './flight/delay'
import styles from './SearchBar.module.css'

interface Props {
  query: string
  onQueryChange: (q: string) => void
  onSubmit: () => void
  /** "hero": green Search button + hint. "compact": clear (×) button. */
  variant: 'hero' | 'compact'
}

export default function SearchBar({ query, onQueryChange, onSubmit, variant }: Props) {
  const [focused, setFocused] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const placeholder = useTypewriterPlaceholder(!focused && query === '')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    onSubmit()
  }

  const clear = () => {
    onQueryChange('')
    inputRef.current?.focus()
  }

  return (
    <form className={styles.form} onSubmit={submit} role="search" data-rise="bar up" style={riseDelay(150)}>
      <label htmlFor="artist-search" className="visually-hidden">
        Search for an artist
      </label>
      <div className={styles.field} data-fly="field">
        <svg data-rise="field" style={riseDelay(120)} width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#A9A4B4" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-4-4" />
        </svg>
        <input
          ref={inputRef}
          id="artist-search"
          className={styles.input}
          data-rise="field"
          style={riseDelay(120)}
          type="text"
          autoComplete="off"
          spellCheck={false}
          placeholder={placeholder}
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
        {variant === 'hero' ? (
          <button type="submit" className={styles.searchButton} data-fly="go">
            Search
          </button>
        ) : (
          <button type="button" className={styles.clearButton} onClick={clear} aria-label="Clear search" data-rise="field" style={riseDelay(200)}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        )}
      </div>
      {variant === 'hero' && <p className={styles.hint} data-fade-out="" data-rise="hero" style={riseDelay(120)}>Results appear when you stop typing, or press Enter.</p>}
    </form>
  )
}
