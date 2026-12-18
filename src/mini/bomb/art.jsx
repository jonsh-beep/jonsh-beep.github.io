// SVG art for 拆炸弹: seven-segment clock, the bomb itself (with burning fuse), glossy wires.
import { useId } from 'react'

const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' }
const R = { a: [3, 0, 14, 4], b: [16, 3, 4, 13], c: [16, 18, 4, 13], d: [3, 30, 14, 4], e: [0, 18, 4, 13], f: [0, 3, 4, 13], g: [3, 15, 14, 4] }
export function Seg({ text, x = 0, y = 0, s = 1, color = '#ff3b3b', glow = true }) {
  let cx = 0
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} style={glow ? { filter: `drop-shadow(0 0 3px ${color})` } : undefined}>
      {[...text].map((ch, i) => {
        if (ch === ':') { const g = <g key={i} transform={`translate(${cx} 0)`}><rect x="2" y="9" width="4" height="4" rx="1" fill={color} /><rect x="2" y="21" width="4" height="4" rx="1" fill={color} /></g>; cx += 10; return g }
        const on = SEG[ch] || ''
        const g = <g key={i} transform={`translate(${cx} 0)`}>{Object.entries(R).map(([k, [rx, ry, w, h]]) => <rect key={k} x={rx} y={ry} width={w} height={h} rx="1.6" fill={color} opacity={on.includes(k) ? 1 : 0.1} />)}</g>
        cx += 26; return g
      })}
    </g>
  )
}
export const SegClock = ({ text, color, width = 160 }) => <svg viewBox="0 0 114 34" width={width} style={{ display: 'block' }}><Seg text={text} color={color} /></svg>

// state: 'run' | 'urgent' | 'defused' | 'boom'
export function BombArt({ clock, state = 'run', size = 430 }) {
  const u = 'bm' + useId().replace(/[^a-z0-9]/gi, '')
  const lit = state === 'defused' ? '#4ade80' : state === 'urgent' ? '#ff2d2d' : '#ff6b3b'
  return (
    <svg viewBox="0 0 300 290" width={size} height={size * 290 / 300} style={{ overflow: 'visible' }}>
      <defs>
        <radialGradient id={u + 'b'} cx=".35" cy=".3" r=".85"><stop offset="0" stopColor="#5b6475" /><stop offset=".55" stopColor="#1f2433" /><stop offset="1" stopColor="#0a0c14" /></radialGradient>
        <linearGradient id={u + 'm'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#cbd5e1" /><stop offset="1" stopColor="#64748b" /></linearGradient>
        <pattern id={u + 'h'} width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="16" fill="#facc15" /><rect x="8" width="8" height="16" fill="#1f2937" /></pattern>
        <filter id={u + 'g'}><feGaussianBlur stdDeviation="6" /></filter>
      </defs>
      {state === 'urgent' && <circle cx="150" cy="165" r="118" fill="#ff2d2d" opacity=".35" filter={`url(#${u}g)`} className="bm-pulse" />}
      {state === 'defused' && <circle cx="150" cy="165" r="118" fill="#4ade80" opacity=".3" filter={`url(#${u}g)`} />}
      <ellipse cx="150" cy="268" rx="90" ry="12" fill="#000" opacity=".35" />
      <circle cx="150" cy="165" r="104" fill={`url(#${u}b)`} stroke="#07070f" strokeWidth="6" />
      <ellipse cx="108" cy="108" rx="32" ry="16" fill="#fff" opacity=".14" transform="rotate(-35 108 108)" />
      <rect x="120" y="44" width="60" height="26" rx="7" fill={`url(#${u}m)`} stroke="#07070f" strokeWidth="4" />
      <rect x="128" y="50" width="44" height="5" rx="2" fill="#fff" opacity=".5" />
      <path d="M150 44 Q158 14 196 18" fill="none" stroke="#07070f" strokeWidth="11" strokeLinecap="round" />
      <path d="M150 44 Q158 14 196 18" fill="none" stroke={state === 'defused' ? '#6b7280' : '#c9a36a'} strokeWidth="6" strokeLinecap="round" strokeDasharray="1 7" />
      {(state === 'run' || state === 'urgent') && <g transform="translate(196 18)" className="bm-spark"><circle r="14" fill="#ffb02e" opacity=".45" /><path d="M0 -14 L4 -4 L14 0 L4 4 L0 14 L-4 4 L-14 0 L-4 -4Z" fill="#fff3a3" stroke="#ff7a1a" strokeWidth="1.6" /></g>}
      <path d="M62 188 A104 104 0 0 0 238 188 L238 214 Q150 232 62 214Z" fill={`url(#${u}h)`} stroke="#07070f" strokeWidth="3" opacity=".9" />
      <rect x="54" y="116" width="192" height="68" rx="12" fill="#0a0a10" stroke="#475569" strokeWidth="5" />
      <rect x="60" y="122" width="180" height="56" rx="8" fill="#12060a" />
      <g transform="translate(61 130)"><Seg text={clock} s={1.35} color={lit} x={0} y={0} /></g>
      <circle cx="70" cy="102" r="4.5" fill="#94a3b8" stroke="#07070f" strokeWidth="2" /><circle cx="230" cy="102" r="4.5" fill="#94a3b8" stroke="#07070f" strokeWidth="2" />
      <path d="M133 96 L150 76 L167 96Z" fill="#facc15" stroke="#07070f" strokeWidth="3" strokeLinejoin="round" /><rect x="148" y="84" width="4" height="7" fill="#07070f" /><circle cx="150" cy="93" r="2" fill="#07070f" />
    </svg>
  )
}

// Glossy wire: y = row center. cut -> two frayed halves with sparks.
export function WireRow({ y, color, cut, label, onTap, dim }) {
  const id = useId().replace(/[^a-z0-9]/gi, '')
  const path = `M30 ${y} C 100 ${y - 14}, 180 ${y + 14}, 250 ${y}`
  return (
    <g onClick={cut || dim ? undefined : onTap} style={{ cursor: cut ? 'default' : 'pointer', touchAction: 'manipulation' }}>
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".7" /><stop offset=".4" stopColor={color} /><stop offset="1" stopColor="#000" stopOpacity=".35" /></linearGradient>
        <clipPath id={id + 'l'}><rect x="0" y={y - 30} width="136" height="60" /></clipPath><clipPath id={id + 'r'}><rect x="156" y={y - 30} width="140" height="60" /></clipPath></defs>
      <text x="6" y={y + 6} fontSize="16" fontWeight="900" fill="#cbd5e1">{label}</text>
      {cut ? <>
        <g clipPath={`url(#${id}l)`}><path d={path} stroke="#07070f" strokeWidth="17" fill="none" strokeLinecap="round" /><path d={path} stroke={color} strokeWidth="11" fill="none" strokeLinecap="round" /></g>
        <g clipPath={`url(#${id}r)`} transform="translate(8 6)"><path d={path} stroke="#07070f" strokeWidth="17" fill="none" strokeLinecap="round" /><path d={path} stroke={color} strokeWidth="11" fill="none" strokeLinecap="round" /></g>
        <circle cx="140" cy={y + 1} r="5" fill="#fde047" className="bm-spark" /><circle cx="150" cy={y + 5} r="3.5" fill="#fff" className="bm-spark" />
      </> : <><path d={path} stroke="#07070f" strokeWidth="17" fill="none" strokeLinecap="round" /><path d={path} stroke={`url(#${id})`} strokeWidth="11" fill="none" strokeLinecap="round" opacity={dim ? 0.5 : 1} /><path d={path} stroke="transparent" strokeWidth="40" fill="none" /></>}
      <circle cx="30" cy={y} r="8" fill="#94a3b8" stroke="#07070f" strokeWidth="3" /><circle cx="250" cy={y} r="8" fill="#94a3b8" stroke="#07070f" strokeWidth="3" />
    </g>
  )
}
