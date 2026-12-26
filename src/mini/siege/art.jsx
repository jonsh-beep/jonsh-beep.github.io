import { ART } from '../../components/art/Art'

// painted pieces: pulse, mortar, frost, wall, runner, bruiser, swarm, sapper, core, gate, shield, rally. The treasury chest
// and the war banner are drawn; the banner flies in its team's colour.
const Banner = ({ size, color }) => (
  <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden style={{ display: 'inline-block', flexShrink: 0 }}>
    <g stroke="#3a2413" strokeWidth="4" strokeLinejoin="round">
      <rect x="22" y="12" width="8" height="78" rx="4" fill="#a8622f" /><circle cx="26" cy="11" r="7" fill="#ffd54a" />
      <path d="M30 18 H86 L74 36 L86 54 H30 Z" fill={color} />
      <circle cx="51" cy="36" r="11" fill="#ffe27a" /><path d="M14 92 Q26 78 40 92 Z" fill="#8a8f96" />
    </g>
  </svg>
)
const Chest = ({ size }) => (
  <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden style={{ display: 'inline-block', flexShrink: 0 }}>
    <g stroke="#3a2413" strokeWidth="4" strokeLinejoin="round">
      <circle cx="35" cy="34" r="11" fill="#ffd54a" /><circle cx="64" cy="31" r="12" fill="#ffd54a" /><circle cx="50" cy="26" r="11" fill="#ffe27a" />
      <rect x="14" y="48" width="72" height="38" rx="6" fill="#a8622f" />
      <path d="M14 50 Q14 34 34 34 H66 Q86 34 86 50 Z" fill="#c47a3c" />
      <path d="M14 58 H86" fill="none" /><rect x="43" y="50" width="14" height="18" rx="3" fill="#ffd54a" />
      <path d="M28 36 V86 M72 36 V86" fill="none" stroke="#e8b64c" strokeWidth="6" />
    </g>
  </svg>
)
export const Piece = ({ k, size = 48, flip = false, color = '#e8833a', style }) => (k === 'mint' ? <Chest size={size} /> : k === 'banner' ? <Banner size={size} color={color} /> : <img src={ART(`siege/${k}.webp`)} alt="" aria-hidden draggable={false} style={{ width: size, height: size, maxWidth: 'none', objectFit: 'contain', display: 'inline-block', flexShrink: 0, transform: flip ? 'scaleX(-1)' : undefined, ...style }} />)
