import { createPortal } from 'react-dom'
import type { FlightPoses, Pose } from '../../hooks/useSearchFlight'
import './flight.css'

const box = (p: Pose) => ({ left: p.x, top: p.y, width: p.w, height: p.h, borderRadius: p.r, opacity: p.op })

/**
 * The copies that fly between pages states (see useSearchFlight). Decorative only:
 * hidden from screen readers and never clickable; the real buttons stay on the page.
 */
export default function FlightLayer({ poses, animate }: { poses: FlightPoses | null; animate: boolean }) {
  if (!poses) return null
  const { blob, green, rec, photo } = poses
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
      </div>
      <div className={`fl-rec ${rec.record ? 'fl-record' : ''} ${rec.spin ? 'fl-spin' : ''}`} style={{ ...box(rec), zIndex: 3 }}>
        {/* TrueFan's own record drawing (from the design source). Never artwork on the label. */}
        <svg viewBox="0 0 300 300" style={{ stroke: rec.stroke }}>
          <circle cx="150" cy="150" r="146" stroke={rec.stroke} />
          <circle cx="150" cy="150" r="128" stroke={rec.stroke} />
          <circle cx="150" cy="150" r="110" stroke={rec.stroke} />
          <circle cx="150" cy="150" r="92" stroke={rec.stroke} />
          <circle cx="150" cy="150" r="74" stroke={rec.stroke} />
          <path className="fl-hi" d="M150 32a118 118 0 0 1 104 62" stroke="#8C8798" />
          <path className="fl-hi" d="M150 268a118 118 0 0 1-104-62" stroke="#8C8798" />
          <circle className="fl-hole" cx="150" cy="150" r="7" />
        </svg>
      </div>
      {/* key: a new artist gets a fresh <img>; reusing one would keep showing the old photo until the new one loads */}
      {photo.src && <img key={photo.src} className="fl-photo" src={photo.src} alt="" style={{ ...box(photo), zIndex: 4 }} />}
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
