// Illustrated playing cards (A / K / Q / Joker + back) as layered SVG.
import { useId } from 'react'
const OL = '#2b1450'
const KIND = {
  A: { c: '#4f46e5', c2: '#a5b4fc', path: 'M35 24 C62 44 58 62 45 62 C41 62 38 60 36.5 57 C37.5 66 41 71 46 74 H24 C29 71 32.5 66 33.5 57 C32 60 29 62 25 62 C12 62 8 44 35 24Z' },
  K: { c: '#dc2626', c2: '#fca5a5', path: 'M13 70 L10 36 L24 50 L35 28 L46 50 L60 36 L57 70Z' },
  Q: { c: '#db2777', c2: '#f9a8d4', path: 'M35 72 C6 52 12 28 26 28 C31 28 34 31 35 35 C36 31 39 28 44 28 C58 28 64 52 35 72Z' },
}
export function PlayingCard({ k, back = false, w = 64, className = '', style }) {
  const u = 'pc' + useId().replace(/[^a-z0-9]/gi, ''), h = (w * 100) / 70
  const d = KIND[k]
  return (
    <svg viewBox="0 0 70 100" width={w} height={h} className={className} style={{ display: 'block', filter: 'drop-shadow(0 3px 3px rgba(10,0,30,.45))', ...style }}>
      <defs>
        <linearGradient id={u + 'f'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#e8e2f5" /></linearGradient>
        <linearGradient id={u + 'b'} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#6d4df2" /><stop offset="1" stopColor="#d946ef" /></linearGradient>
        {d && <linearGradient id={u + 'e'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={d.c2} /><stop offset="1" stopColor={d.c} /></linearGradient>}
        <pattern id={u + 'p'} width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="10" height="10" fill="none" /><path d="M0 5 H10 M5 0 V10" stroke="#fff" strokeOpacity=".22" strokeWidth="1.4" /></pattern>
      </defs>
      {back ? <>
        <rect x="2" y="2" width="66" height="96" rx="8" fill={`url(#${u}b)`} stroke={OL} strokeWidth="3" />
        <rect x="7" y="7" width="56" height="86" rx="5" fill={`url(#${u}p)`} stroke="#fff" strokeOpacity=".7" strokeWidth="2" />
        <path d="M35 32 L50 50 L35 68 L20 50Z" fill="#ffd166" stroke={OL} strokeWidth="2.4" strokeLinejoin="round" /><circle cx="35" cy="50" r="5" fill="#ff4fa3" stroke={OL} strokeWidth="2" />
        <path d="M10 14 Q35 4 60 14" stroke="#fff" strokeOpacity=".5" strokeWidth="3" fill="none" strokeLinecap="round" />
      </> : <>
        <rect x="2" y="2" width="66" height="96" rx="8" fill={`url(#${u}f)`} stroke={OL} strokeWidth="3" />
        {k === 'J' ? <g>
          <path d="M14 52 L10 18 L26 34 L35 10 L44 34 L60 18 L56 52Z" fill="#8b5cf6" stroke={OL} strokeWidth="2.6" strokeLinejoin="round" /><path d="M26 34 L35 10 L44 34Z" fill="#ec4899" opacity=".9" /><circle cx="10" cy="17" r="4.5" fill="#fde047" stroke={OL} strokeWidth="2" /><circle cx="35" cy="9" r="4.5" fill="#fde047" stroke={OL} strokeWidth="2" /><circle cx="60" cy="17" r="4.5" fill="#fde047" stroke={OL} strokeWidth="2" />
          <circle cx="35" cy="66" r="19" fill="#fff" stroke={OL} strokeWidth="2.8" /><circle cx="28" cy="62" r="3.4" fill={OL} /><circle cx="42" cy="62" r="3.4" fill={OL} /><circle cx="35" cy="69" r="4" fill="#ef4444" stroke={OL} strokeWidth="1.8" /><path d="M26 76 Q35 84 44 76" stroke={OL} strokeWidth="2.6" fill="none" strokeLinecap="round" /><circle cx="22" cy="70" r="3" fill="#ff7a9c" opacity=".6" /><circle cx="48" cy="70" r="3" fill="#ff7a9c" opacity=".6" />
        </g> : <>
          <path d={d.path} fill={`url(#${u}e)`} stroke={OL} strokeWidth="3" strokeLinejoin="round" />
          {k === 'K' && <><rect x="13" y="68" width="44" height="7" rx="2" fill={d.c} stroke={OL} strokeWidth="2.4" /><circle cx="10" cy="36" r="3.4" fill="#fde047" stroke={OL} strokeWidth="1.8" /><circle cx="35" cy="28" r="3.4" fill="#fde047" stroke={OL} strokeWidth="1.8" /><circle cx="60" cy="36" r="3.4" fill="#fde047" stroke={OL} strokeWidth="1.8" /></>}
          <path d="M22 40 Q26 34 32 33" stroke="#fff" strokeOpacity=".6" strokeWidth="3" fill="none" strokeLinecap="round" />
          <text x="9" y="19" fontSize="17" fontWeight="900" fill={d.c} stroke={OL} strokeWidth=".6" fontFamily="ui-rounded, sans-serif">{k}</text>
          <text x="61" y="92" fontSize="17" fontWeight="900" fill={d.c} stroke={OL} strokeWidth=".6" textAnchor="end" fontFamily="ui-rounded, sans-serif" transform="rotate(180 61 92)">{k}</text>
        </>}
      </>}
    </svg>
  )
}
