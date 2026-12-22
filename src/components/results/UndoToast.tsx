import styles from './UndoToast.module.css'

/**
 * 'Removed "{song}"  [Undo]' pill pinned to the bottom of the screen.
 * The role="status" wrapper is always rendered: screen readers only announce changes
 * inside a live region that already existed, so it can't mount together with the text.
 */
export default function UndoToast({ title, onUndo }: { title: string | null; onUndo: () => void }) {
  return (
    <div role="status" className={styles.region}>
      {title !== null && (
        <div className={styles.toast}>
          <span className={styles.text}>Removed “{title}”</span>
          <button type="button" className={styles.undo} onClick={onUndo}>
            Undo
          </button>
        </div>
      )}
    </div>
  )
}
