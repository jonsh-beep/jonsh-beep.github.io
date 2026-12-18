// Tactile primitives: chunky 3D Btn3D, 3D FlipCard, rolling Counter.
import { useEffect, useRef, useState } from 'react'
import { sfx, haptic } from '../../utils/soundEngine'

const TONES = { emerald: ['#35e0a1', '#17996b', '#06351f'], amber: ['#ffd166', '#c8962a', '#35165f'], rose: ['#ff7fab', '#c24a78', '#3b0a22'], sky: ['#5ec8ff', '#2f8fc4', '#062b44'], violet: ['#8b7bff', '#5a48c9', '#fff'], slate: ['#6b7a92', '#3a4558', '#fff'] }
export function Btn3D({ tone = 'emerald', className = '', style, onClick, children, silent, ...rest }) {
  const [bg, edge, fg] = TONES[tone] || TONES.emerald
  return <button {...rest} onClick={(e) => { if (!silent) { sfx.pop(); haptic(12) } onClick?.(e) }} className={`btn3d ${className}`} style={{ '--c': bg, '--e': edge, color: fg, ...style }}>{children}</button>
}
export function FlipCard({ flipped, front, back, w = 90, h = 126, className = '' }) {
  return (
    <div className={className} style={{ width: w, height: h, perspective: 800 }}>
      <div style={{ position: 'relative', width: '100%', height: '100%', transformStyle: 'preserve-3d', transition: 'transform .6s cubic-bezier(.3,1.4,.5,1)', transform: flipped ? 'rotateY(180deg)' : 'none' }}>
        <div style={{ position: 'absolute', inset: 0, backfaceVisibility: 'hidden' }}>{back}</div>
        <div style={{ position: 'absolute', inset: 0, backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}>{front}</div>
      </div>
    </div>
  )
}
export function Counter({ value, ms = 700, className = '' }) {
  const [v, setV] = useState(value), from = useRef(value)
  useEffect(() => {
    const a = from.current, b = value, t0 = performance.now(); let raf
    const f = (t) => { const p = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - p, 3); setV(Math.round(a + (b - a) * e)); if (p < 1) raf = requestAnimationFrame(f); else from.current = b }
    raf = requestAnimationFrame(f); return () => cancelAnimationFrame(raf)
  }, [value, ms])
  return <span className={className}>{v}</span>
}
