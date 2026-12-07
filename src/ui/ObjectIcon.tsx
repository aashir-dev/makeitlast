import { useId, type ReactNode } from 'react'

/**
 * "Little 3D objects": the app's own drawn icons for spending categories and
 * bills. Each is a small coloured object with light and shade, made to sit on a
 * graphite circle. Drawn on a 48×48 grid.
 */
export type ObjectKind = 'food' | 'groceries' | 'transport' | 'medicine' | 'bills' | 'other' | 'home' | 'phone' | 'shield' | 'bolt'

/** A top-to-bottom (or diagonal) gradient. */
function Grad({ id, from, to, diagonal }: { id: string; from: string; to: string; diagonal?: boolean }) {
  return (
    <linearGradient id={id} x1="0" y1="0" x2={diagonal ? 1 : 0} y2="1">
      <stop offset="0" stopColor={from} />
      <stop offset="1" stopColor={to} />
    </linearGradient>
  )
}

/** The soft white shine on top of each object. */
const shine = { stroke: '#ffffff', strokeOpacity: 0.55, strokeWidth: 2.5, strokeLinecap: 'round' as const, fill: 'none' }

function draw(kind: ObjectKind, u: (name: string) => string): ReactNode {
  const url = (name: string) => `url(#${u(name)})`
  switch (kind) {
    case 'food':
      return (
        <>
          <defs>
            <Grad id={u('bowl')} from="#ffb46e" to="#e86f24" />
          </defs>
          <path d="M11 24c1-7 7-11.5 13-11.5S36 17 37 24z" fill="#fff4e2" />
          <circle cx="19" cy="18.5" r="2.2" fill="#3fcf80" />
          <circle cx="27" cy="16.5" r="1.7" fill="#3fcf80" />
          <circle cx="31" cy="20" r="1.5" fill="#ff8a7a" />
          <path d="M7 23.5h34c0 8.5-7.4 15-17 15S7 32 7 23.5z" fill={url('bowl')} />
          <rect x="16.5" y="37" width="15" height="5" rx="2.5" fill="#c4561a" />
          <path d="M12 27.5c1.6 4.4 5 7 9.5 8" {...shine} />
        </>
      )
    case 'groceries':
      return (
        <>
          <defs>
            <Grad id={u('bag')} from="#f0cf9c" to="#c8925a" />
            <Grad id={u('leaf')} from="#7ef0b0" to="#1e9e5a" diagonal />
          </defs>
          <rect x="27" y="4" width="6" height="22" rx="3" transform="rotate(18 30 15)" fill="#f6d79a" stroke="#d9a65c" strokeWidth="1" />
          <path d="M14 14c1-6 7-9 10-6-1 5-6 8-10 6z" fill={url('leaf')} />
          <path d="M9 17h30l-2.4 22a3.6 3.6 0 0 1-3.6 3.2H15a3.6 3.6 0 0 1-3.6-3.2z" fill={url('bag')} />
          <path d="M9 17h30l-.5 4H9.5z" fill="#b7814a" />
          <path d="M13.5 24l1.6 14" {...shine} />
        </>
      )
    case 'transport':
      return (
        <>
          <defs>
            <Grad id={u('train')} from="#5ee39a" to="#17854b" />
            <Grad id={u('glass')} from="#e8fbff" to="#8fcfe8" />
          </defs>
          <path d="M16 38l-4 5M32 38l4 5" stroke="#5b6662" strokeWidth="3" strokeLinecap="round" />
          <rect x="10" y="5" width="28" height="34" rx="9" fill={url('train')} />
          <rect x="14.5" y="10" width="19" height="12" rx="4" fill={url('glass')} />
          <circle cx="17.5" cy="30.5" r="2.8" fill="#ffe66d" />
          <circle cx="30.5" cy="30.5" r="2.8" fill="#ffe66d" />
          <path d="M13.5 26v6" {...shine} />
          <path d="M17 12.5h4" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
        </>
      )
    case 'medicine':
      return (
        <>
          <defs>
            <Grad id={u('white')} from="#ffffff" to="#d3dbd7" />
            <Grad id={u('coral')} from="#ff9d8f" to="#e2574a" />
          </defs>
          <g transform="rotate(-45 24 24)">
            <path d="M24 15h-8a9 9 0 0 0 0 18h8z" fill={url('white')} />
            <path d="M24 15h8a9 9 0 0 1 0 18h-8z" fill={url('coral')} />
            <path d="M13 19.5h20" {...shine} />
          </g>
        </>
      )
    case 'bills':
      return (
        <>
          <defs>
            <Grad id={u('paper')} from="#ffffff" to="#dfe6e2" />
            <Grad id={u('coin')} from="#ffe27a" to="#e3a128" />
          </defs>
          <path d="M9 5h25v36l-4.2-3-4.1 3-4.2-3-4.1 3-4.2-3-4.2 3z" fill={url('paper')} />
          <rect x="13.5" y="11" width="16" height="3.2" rx="1.6" fill="#3fcf80" />
          <rect x="13.5" y="18" width="11" height="3.2" rx="1.6" fill="#b9c7c0" />
          <rect x="13.5" y="25" width="13" height="3.2" rx="1.6" fill="#b9c7c0" />
          <circle cx="35" cy="34" r="9" fill={url('coin')} />
          <circle cx="35" cy="34" r="5.6" fill="none" stroke="#c98a1c" strokeWidth="1.6" />
          <path d="M31 30.5a5 5 0 0 1 4-2" stroke="#ffffff" strokeOpacity=".7" strokeWidth="2" strokeLinecap="round" fill="none" />
        </>
      )
    case 'other':
      return (
        <>
          <defs>
            <Grad id={u('gold')} from="#fff1a1" to="#f2ae22" diagonal />
            <Grad id={u('mint')} from="#b8f5d3" to="#3fcf80" diagonal />
          </defs>
          <path d="M21 4c2.2 10.5 5.5 13.8 16 16-10.5 2.2-13.8 5.5-16 16-2.2-10.5-5.5-13.8-16-16 10.5-2.2 13.8-5.5 16-16z" fill={url('gold')} />
          <path d="M37 30c.9 3.6 2 4.7 5.5 5.5-3.5.8-4.6 1.9-5.5 5.5-.9-3.6-2-4.7-5.5-5.5 3.5-.8 4.6-1.9 5.5-5.5z" fill={url('mint')} />
          <path d="M17 15.5c1 1.6 2 2.6 3.5 3.3" stroke="#ffffff" strokeOpacity=".8" strokeWidth="2" strokeLinecap="round" fill="none" />
        </>
      )
    case 'home':
      return (
        <>
          <defs>
            <Grad id={u('wall')} from="#fff4e2" to="#e6c99e" />
            <Grad id={u('roof')} from="#5ee39a" to="#17854b" />
          </defs>
          <path d="M11 22h26v16a3 3 0 0 1-3 3H14a3 3 0 0 1-3-3z" fill={url('wall')} />
          <path d="M6 23.5L24 8l18 15.5a2 2 0 0 1-2.6 3L24 13.4 8.6 26.5A2 2 0 0 1 6 23.5z" fill={url('roof')} />
          <rect x="20" y="29" width="8" height="12" rx="2" fill="#c8925a" />
          <rect x="30" y="27" width="5" height="5" rx="1.2" fill="#8fcfe8" />
          <path d="M14 27v8" {...shine} />
        </>
      )
    case 'phone':
      return (
        <>
          <defs>
            <Grad id={u('body')} from="#444b4f" to="#16181a" />
            <Grad id={u('screen')} from="#b8f5d3" to="#3fcf80" />
          </defs>
          <rect x="13" y="4" width="22" height="40" rx="6" fill={url('body')} />
          <rect x="15.5" y="7.5" width="17" height="30" rx="3.5" fill={url('screen')} />
          <rect x="21" y="9.5" width="6" height="2" rx="1" fill="#16181a" />
          <circle cx="24" cy="40.5" r="1.4" fill="#5b6662" />
          <path d="M18.5 15v9" {...shine} />
        </>
      )
    case 'shield':
      return (
        <>
          <defs>
            <Grad id={u('shield')} from="#8ad8ff" to="#2a78d0" />
          </defs>
          <path d="M24 4l15 5.5v10.5c0 10-6.5 17-15 20-8.5-3-15-10-15-20V9.5z" fill={url('shield')} />
          <rect x="18" y="20" width="12" height="10" rx="2.5" fill="#ffffff" />
          <path d="M20.5 20v-2.5a3.5 3.5 0 0 1 7 0V20" stroke="#ffffff" strokeWidth="2.4" fill="none" />
          <circle cx="24" cy="25" r="1.6" fill="#2a78d0" />
          <path d="M13.5 13v8" {...shine} />
        </>
      )
    case 'bolt':
      return (
        <>
          <defs>
            <Grad id={u('bolt')} from="#fff1a1" to="#f2ae22" diagonal />
          </defs>
          <path d="M27 3L9 27h12l-3 18 21-26H26z" fill={url('bolt')} />
          <path d="M24 9l-8 11" {...shine} />
        </>
      )
  }
}

export function ObjectIcon({ kind, className = 'size-6' }: { kind: ObjectKind; className?: string }) {
  // Gradient ids must be unique on the page, since the same icon can show many times.
  const base = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className={className}>
      {draw(kind, (name) => `${base}-${name}`)}
    </svg>
  )
}
