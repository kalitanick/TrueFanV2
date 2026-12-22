import { useRef, useState } from 'react'
import Modal from '../Modal'
import styles from './RemoveDialog.module.css'

interface Props {
  title: string // the song's name
  onCancel: () => void
  onConfirm: (dontAskAgain: boolean) => void
}

/** "Remove "{song}"?" confirm step (design-remove-song.md §2). Mount it to open it. */
export default function RemoveDialog({ title, onCancel, onConfirm }: Props) {
  const cancelBtn = useRef<HTMLButtonElement>(null) // the safe choice starts focused
  const [dontAsk, setDontAsk] = useState(false)

  return (
    <Modal labelledBy="remove-title" onCancel={onCancel} initialFocus={cancelBtn}>
      <div className={styles.content}>
        <h2 id="remove-title" className={styles.title}>
          Remove “{title}”?
        </h2>
        <p className={styles.body}>
          TrueFan uses the data available through Spotify to remove some track types like interludes and commentary, but with limited data
          occasionally a song slips through.
        </p>
        <p className={styles.body}>Replace this song with the next deepest cut? Everything below moves up one spot.</p>
        <label className={styles.check}>
          <input type="checkbox" checked={dontAsk} onChange={(e) => setDontAsk(e.target.checked)} />
          Don’t ask me again
        </label>
        <div className={styles.buttons}>
          <button ref={cancelBtn} type="button" className={styles.cancel} onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className={styles.confirm} onClick={() => onConfirm(dontAsk)}>
            Replace with next deepest cut
          </button>
        </div>
      </div>
    </Modal>
  )
}
