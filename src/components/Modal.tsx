import { useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react'
import styles from './Modal.module.css'

interface Props {
  labelledBy: string // id of the dialog's heading
  onCancel: () => void // Escape
  initialFocus?: RefObject<HTMLElement | null> // what gets focus on open; else the browser picks the first control
  className?: string // e.g. a max-width
  children: ReactNode
}

/**
 * A modal dialog. Mount it to open it, unmount it to close it.
 *
 * Uses the native <dialog> with showModal(): the browser dims the page (::backdrop), makes the
 * rest of the page unclickable and unfocusable, keeps Tab inside, and turns Escape into a
 * "cancel" event. On close, focus goes back to whatever opened it.
 */
export default function Modal({ labelledBy, onCancel, initialFocus, className, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)

  useLayoutEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    const opener = document.activeElement as HTMLElement | null
    dialog.showModal()
    initialFocus?.current?.focus()
    return () => {
      dialog.close()
      opener?.focus()
    }
    // Runs once per open; initialFocus is only read on open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <dialog
      ref={ref}
      className={`${styles.dialog} ${className ?? ''}`}
      aria-labelledby={labelledBy}
      onCancel={(e) => {
        // Escape: let React unmount us instead of the browser closing it.
        e.preventDefault()
        onCancel()
      }}
    >
      {children}
    </dialog>
  )
}
