// Painted art for 七灵奇观: <Icon k="stone" /> (ai-*) and <Wonder k="whale" stage={2} /> (aw-*).
import { INK } from '../sixui'
import { ART, Sprite } from '../../components/art/Art'
import { WONDERS } from './engine'

const laurel = <svg viewBox="0 0 32 32" width="100%" height="100%"><path d="m16 3 3.9 8 8.8 1.2-6.4 6.2 1.6 8.8L16 23l-7.9 4.2 1.6-8.8-6.4-6.2 8.8-1.2Z" fill="#f4c13d" stroke={INK} strokeWidth="2" strokeLinejoin="round" /></svg>
const pic = (k) => <Sprite name={`ai-${k}`} size="100%" />
// military cards: a shield with one or two war horns tucked beside it
const military = (horns) => <>
  {pic('shield')}
  {Array.from({ length: horns }, (_, i) => <span key={i} style={{ position: 'absolute', right: '-12%', bottom: horns === 1 || i ? '-8%' : '46%', width: '56%', height: '56%' }}>{pic('horn')}</span>)}
</>

export const Icon = ({ k, size = '1.3em', style }) => (
  <span aria-hidden className="no-outline" style={{ position: 'relative', display: 'inline-block', width: size, height: size, verticalAlign: '-0.3em', flexShrink: 0, ...style }}>
    {k === 'laurel' ? laurel : /^mil[0-2]$/.test(k) ? military(+k[3]) : pic(k)}
  </span>
)

// the painting starts as a faint sketch and colours in from the ground up, one fifth per stage
export function Wonder({ k, stage = 0, size = 120, stages = 5, color = WONDERS[k]?.color }) {
  const src = ART(`sprites/aw-${k}.webp`)
  const full = { position: 'absolute', left: '4%', top: '3%', width: '92%', height: '90%', objectFit: 'contain' }
  return (
    <span className="no-outline" style={{ position: 'relative', display: 'block', flexShrink: 0, width: size, height: size, boxSizing: 'border-box', borderRadius: size * 0.1, border: `2px solid ${INK}`, overflow: 'hidden', background: 'linear-gradient(#d5ecf5, #f7ecd0)' }}>
      <img src={src} alt="" style={{ ...full, filter: 'grayscale(1)', opacity: 0.3 }} />
      <img src={src} alt="" style={{ ...full, clipPath: `inset(${100 - (stage * 100) / stages}% 0 0 0)`, transition: 'clip-path .8s ease-out' }} />
      {stage > 0 && stage < stages && <span style={{ position: 'absolute', left: '6%', right: '6%', top: `${3 + 90 * (1 - stage / stages)}%`, borderTop: '2px dashed #8a6a3a' }} />}
      <span style={{ position: 'absolute', left: 0, right: 0, bottom: '2%', display: 'flex', justifyContent: 'center', gap: size * 0.025 }}>
        {Array.from({ length: stages }, (_, i) => <span key={i} style={{ width: size * 0.075, height: size * 0.075, borderRadius: 99, border: `1.5px solid ${INK}`, background: i < stage ? color : '#fffaf0' }} />)}
      </span>
    </span>
  )
}
