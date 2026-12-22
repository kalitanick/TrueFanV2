import { useState } from 'react'
import { createPortal } from 'react-dom'
import type { FlightPoses, Pose } from '../../hooks/useSearchFlight'
import { syncedSpin } from './delay'
import RecordGrooves from './RecordGrooves'
import './flight.css'

const box = (p: Pose) => ({ left: p.x, top: p.y, width: p.w, height: p.h, borderRadius: p.r, opacity: p.op })

/**
 * The copies that fly between page states (see useSearchFlight and useDigFlight). Decorative
 * only: hidden from screen readers and never clickable; the real buttons stay on the page.
 */
export default function FlightLayer({ poses, animate }: { poses: FlightPoses | null; animate: boolean }) {
  // Fixed at mount so the spin doesn't jump; the real digging record uses the same clock.
  const [slowSpin] = useState(() => syncedSpin(1800))
  if (!poses) return null
  const { blob, green, rec, photo, name } = poses
  const layer = `fl-layer ${animate ? 'fl-animate' : ''}`
  // The dark shape goes in its own layer *behind* the page, so the real card's text and
  // filters show on top of it as they fade in. Everything else flies in front.
  const back = createPortal(
    <div className={`${layer} fl-back`} aria-hidden="true">
      <div className="fl-blob" style={{ ...box(blob), backgroundColor: blob.bg, borderColor: blob.bd }} />
    </div>,
    document.body,
  )
  const front = createPortal(
    <div className={layer} aria-hidden="true">
      <div className="fl-green" style={box(green)}>
        <span className={green.label === 'search' ? 'fl-on' : ''}>Search</span>
        <span className={green.label === 'confirm' ? 'fl-on' : ''} style={{ fontSize: 17 }}>
          Confirm artist
        </span>
        <span className={green.label === 'save' ? 'fl-on' : ''}>Save as playlist</span>
      </div>
      <div className={`fl-rec ${rec.record ? 'fl-record' : ''} ${rec.spin ? (rec.slow ? 'fl-spin fl-slow' : 'fl-spin') : ''}`} style={{ ...box(rec), zIndex: 3 }}>
        <RecordGrooves stroke={rec.stroke} style={rec.slow ? slowSpin : undefined} />
      </div>
      {/* key: a new artist gets a fresh <img>; reusing one would keep showing the old photo until the new one loads */}
      {photo.src && <img key={photo.src} className="fl-photo" src={photo.src} alt="" style={{ ...box(photo), zIndex: 4 }} />}
      {name && (
        <div className="fl-name" style={{ left: name.x, top: name.y, width: name.w, opacity: name.op, fontSize: name.size, fontWeight: name.weight, zIndex: 5 }}>
          {name.text}
        </div>
      )}
    </div>,
    document.body,
  )
  return (
    <>
      {back}
      {front}
    </>
  )
}
