import type { CSSProperties } from 'react'

/**
 * TrueFan's own record drawing (from the design source): grooves, two highlight arcs and the
 * spindle hole. Never artwork on the label. Used by the flying copy and the digging record.
 */
export default function RecordGrooves({ stroke, style }: { stroke: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 300 300" style={style}>
      <circle cx="150" cy="150" r="146" stroke={stroke} />
      <circle cx="150" cy="150" r="128" stroke={stroke} />
      <circle cx="150" cy="150" r="110" stroke={stroke} />
      <circle cx="150" cy="150" r="92" stroke={stroke} />
      <circle cx="150" cy="150" r="74" stroke={stroke} />
      <path className="fl-hi" d="M150 32a118 118 0 0 1 104 62" stroke="#8C8798" />
      <path className="fl-hi" d="M150 268a118 118 0 0 1-104-62" stroke="#8C8798" />
      <circle className="fl-hole" cx="150" cy="150" r="7" />
    </svg>
  )
}
