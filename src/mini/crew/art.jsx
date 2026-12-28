// The nine crew of the cloud ship: a tinted tile with the painted picture (sprites/cc-*) and the name.
import { Sprite } from '../../components/art/Art'
import { CREW } from './engine'

const INK = '#3a2321'

export const TINT = { mapper: '#f8e3b4', stargazer: '#d5ecf2', cook: '#fbd9c2', fox: '#ffd8b0', crane: '#e3f1d3', firework: '#f9c9c4', carpenter: '#ead9c3', lookout: '#e5dbf6', rower: '#cfe2f8' }

export const Picture = ({ k, size = 40 }) => <Sprite name={`cc-${k}`} size={size} style={{ display: 'inline-block', flexShrink: 0 }} />

// one crew tile; `w` is its side. Small tiles keep the picture only.
export function Tile({ k, w = 56, t, glow }) {
  const named = w >= 46
  return (
    <span className="no-outline inline-flex flex-col items-center justify-center leading-none" style={{ width: w, height: w, borderRadius: w * 0.18, background: TINT[k], border: `2.5px solid ${glow ? '#e07b00' : INK}`, boxShadow: glow ? '0 0 0 3px #ffd166' : '0 2px 0 rgba(0,0,0,.35)', color: '#24292e', textShadow: 'none', flexShrink: 0 }} title={t(CREW[k].zh, CREW[k].en)}>
      <Picture k={k} size={w * (named ? 0.7 : 0.9)} />
      {named && <span className="font-black whitespace-nowrap overflow-hidden" style={{ fontSize: Math.max(9, w * 0.16), maxWidth: w - 6 }}>{t(CREW[k].zh, CREW[k].en)}</span>}
    </span>
  )
}
