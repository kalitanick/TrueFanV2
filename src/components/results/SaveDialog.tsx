import { useRef, useState } from 'react'
import { useAuth } from '../../auth/AuthContext'
import { addPlaylistItems, AuthError, createPlaylist, type Playlist } from '../../spotify/api'
import Modal from '../Modal'
import SpotifyLogo from '../SpotifyLogo'
import Switch from '../Switch'
import { DESC_MAX, NAME_MAX } from './playlistDefaults'
import styles from './SaveDialog.module.css'

/** Spotify descriptions are one line of plain text. */
const oneLine = (s: string) => s.replace(/[\r\n]+/g, ' ').slice(0, DESC_MAX)

interface Props {
  defaultName: string
  defaultDescription: string
  uris: string[] // the list as shown, in order
  onSaved: (playlist: Playlist) => void
  onClose: () => void
}

type Phase = { kind: 'form'; error: boolean } | { kind: 'saving' } | { kind: 'done'; url: string; name: string; isPublic: boolean }

/** "Save to Spotify" dialog and its saved state (design-save-playlist.md §1–2). Mount it to open it. */
export default function SaveDialog({ defaultName, defaultDescription, uris, onSaved, onClose }: Props) {
  const { disconnect } = useAuth()
  const [name, setName] = useState(defaultName)
  const [description, setDescription] = useState(defaultDescription)
  const [isPublic, setPublic] = useState(false)
  const [phase, setPhase] = useState<Phase>({ kind: 'form', error: false })
  // If the playlist was created but adding songs failed, a retry fills that one
  // instead of leaving an empty playlist behind in the user's account.
  const created = useRef<Playlist | null>(null)
  const doneBtn = useRef<HTMLButtonElement>(null)
  const nameInput = useRef<HTMLInputElement>(null)

  const trimmedName = name.trim()
  const saving = phase.kind === 'saving'

  const save = async () => {
    if (saving || !trimmedName) return
    setPhase({ kind: 'saving' })
    try {
      const playlist = created.current ?? (await createPlaylist({ name: trimmedName, description: description.trim(), public: isPublic }))
      created.current = playlist
      await addPlaylistItems(playlist.id, uris)
      console.info(`[TrueFan] Saved playlist "${trimmedName}" with ${uris.length} songs (${isPublic ? 'public' : 'private'})`)
      onSaved(playlist)
      setPhase({ kind: 'done', url: playlist.external_urls.spotify, name: trimmedName, isPublic })
      // The Save button is gone; put focus on the new screen.
      requestAnimationFrame(() => doneBtn.current?.focus())
    } catch (e) {
      if (e instanceof AuthError) return disconnect() // session expired: back to login
      console.error('[TrueFan] saving playlist failed', e)
      setPhase({ kind: 'form', error: true })
    }
  }

  return (
    <Modal labelledBy="save-title" onCancel={onClose} initialFocus={nameInput} className={styles.dialog}>
      {phase.kind === 'done' ? (
        <div className={styles.done}>
          <div className={styles.check} aria-hidden="true">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
          </div>
          <h2 id="save-title" className={styles.title}>
            Saved to your Spotify
          </h2>
          <div className={styles.doneText}>
            <span className={styles.doneName}>{phase.name}</span>
            <span className={styles.doneMeta}>
              {uris.length} song{uris.length === 1 ? '' : 's'} · {phase.isPublic ? 'Public' : 'Private'}
            </span>
          </div>
          <div className={styles.doneButtons}>
            <button ref={doneBtn} type="button" className={styles.secondary} onClick={onClose}>
              Done
            </button>
            <a className={styles.openSpotify} href={phase.url} target="_blank" rel="noopener noreferrer" aria-label={`Open ${phase.name} on Spotify`}>
              OPEN SPOTIFY
            </a>
          </div>
        </div>
      ) : (
        <form
          className={styles.form}
          onSubmit={(e) => {
            e.preventDefault() // Enter in the name field saves; no page reload
            void save()
          }}
        >
          <div className={styles.head}>
            <h2 id="save-title" className={styles.title}>
              Save to Spotify
            </h2>
            <SpotifyLogo />
          </div>

          <div className={styles.field}>
            <label htmlFor="save-name" className={styles.label}>
              Playlist name
            </label>
            <input
              ref={nameInput}
              id="save-name"
              className={styles.input}
              type="text"
              value={name}
              maxLength={NAME_MAX}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className={styles.field}>
            <div className={styles.labelRow}>
              <label htmlFor="save-desc" className={styles.label}>
                Description
              </label>
              <span className={styles.hint}>
                {description.length} / {DESC_MAX}
              </span>
            </div>
            <textarea
              id="save-desc"
              className={styles.textarea}
              rows={4}
              value={description}
              maxLength={DESC_MAX}
              onChange={(e) => setDescription(oneLine(e.target.value))}
              aria-describedby="save-desc-help"
            />
            <span id="save-desc-help" className={styles.hint}>
              Includes the filters you used. Edit it however you like.
            </span>
          </div>

          <div className={styles.publicRow}>
            <div className={styles.publicText}>
              <span id="save-public" className={styles.publicLabel}>
                Make playlist public
              </span>
              <span className={styles.publicHelp}>{isPublic ? 'Anyone can find it on your Spotify profile.' : 'Private: only you can see it.'}</span>
            </div>
            <Switch on={isPublic} onToggle={() => setPublic((p) => !p)} labelledBy="save-public" />
          </div>

          {phase.kind === 'form' && phase.error && (
            <p className={styles.error} role="alert">
              Couldn’t save to Spotify. Try again.
            </p>
          )}

          <div className={styles.buttons}>
            <button type="button" className={styles.secondary} onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className={styles.primary} disabled={saving || !trimmedName}>
              {saving ? 'Saving…' : 'Save to Spotify'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  )
}
