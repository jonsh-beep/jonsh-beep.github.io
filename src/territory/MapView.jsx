import { charSrc, CHARS } from '../components/art/Avatars'
const SPR_OK = (a) => CHARS.some((c) => c[3] === a || c[0] === a)
import { ZONES, BONUS_INFO } from './map'

// Shared SVG map used on the TV and (smaller) on phones.
// labels: {zoneId: [{text, color}]}  overlays such as bids. traps: Set of zone ids to mark 🪤.
export default function MapView({ owners, colorOf, avatarOf, onZone, selected, legal, labels = {}, focus = null, traps, className = '' }) {
  return (
    <svg viewBox="-14 -14 928 508" className={className} style={{ overflow: 'visible', touchAction: 'manipulation' }}>
      <rect x="-14" y="-14" width="928" height="508" rx="44" fill="#7fd6ff" opacity=".28" />
      <clipPath id="trclip"><rect x="-14" y="-14" width="928" height="508" rx="44" /></clipPath>
      <image href={`${import.meta.env?.BASE_URL || './'}assets/territory-map.jpg`} x="-14" y="-14" width="928" height="508" preserveAspectRatio="xMidYMid slice" clipPath="url(#trclip)" />
      {ZONES.map((z) => {
        const o = owners[z.id]
        const dim = legal && !legal.has(z.id)
        const [cx, cy] = z.center
        const lab = labels[z.id]
        return (
          <g key={z.id} onClick={onZone ? () => onZone(z.id) : undefined} style={{ cursor: onZone ? 'pointer' : 'default' }} opacity={dim ? 0.5 : 1}>
            <polygon key={z.id + '-' + (o || 'n')} points={z.poly} className={o ? 'zflash' : ''} fill={o ? colorOf(o) : '#fffaf0'} fillOpacity={o ? 0.7 : 0.16} stroke={focus === z.id ? '#fff' : '#ffffff'} strokeWidth={focus === z.id ? 9 : 5} strokeLinejoin="round" />
            {selected === z.id && <polygon points={z.poly} fill="none" stroke="#35165f" strokeWidth="6" strokeDasharray="14 9" strokeLinejoin="round" />}
            <text x={cx} y={cy + 14} textAnchor="middle" fontSize="46" fontWeight="900" fill="#fff" stroke="#24292e" strokeWidth="7" paintOrder="stroke" style={{ fontFamily: 'Nunito, sans-serif' }}>{z.points * (z.bonus === 'double' ? 2 : 1)}</text>
            <text x={cx - 62} y={cy - 38} fontSize="18" fontWeight="800" fill="#35165f" opacity=".55">{z.id + 1}</text>
            {z.bonus && <text x={cx + 38} y={cy - 26} fontSize="30" textAnchor="middle">{BONUS_INFO[z.bonus].icon}</text>}
            {o && avatarOf && (() => { const a = avatarOf(o); return SPR_OK(a) ? <image href={charSrc(a)} x={cx - 20} y={cy - 54} width="40" height="44" preserveAspectRatio="xMidYMid meet" /> : <text x={cx} y={cy - 28} fontSize="30" textAnchor="middle">{a}</text> })()}
            {traps && traps.has(z.id) && <text x={cx - 44} y={cy + 44} fontSize="26" textAnchor="middle">🪤</text>}
            {lab && lab.map((l, i) => (
              <g key={i}>
                <rect x={cx - 52} y={cy + 24 + i * 26} width="104" height="24" rx="12" fill={l.color || '#fff'} stroke="#35165f" strokeWidth="2" />
                <text x={cx} y={cy + 42 + i * 26} textAnchor="middle" fontSize="17" fontWeight="900" fill="#35165f">{l.text}</text>
              </g>
            ))}
          </g>
        )
      })}
    </svg>
  )
}
