// Cutting the deck on a phone: the whole deck drawn as a stack. Slide a finger down it, the packet above
// the finger lifts off, then press Cut. `index` is the number of cards lifted (1–51), as the engine takes it.
import { useRef, useState } from 'react'
import { useT } from '../i18n'
import { haptic } from '../utils/soundEngine'

const CARDS = 52, GAP = 4, HIGH = 44, SPLIT = 40 // px: step between cards, card height, the opening at the cut
const clamp = (i) => Math.max(1, Math.min(CARDS - 1, i))

export default function CutDeck({ onCut }) {
  const { t } = useT()
  const [at, setAt] = useState(26)
  const held = useRef(false), box = useRef(null)
  const move = (to) => setAt((was) => { const i = clamp(to); if (i !== was) haptic(3); return i })
  const pick = (e) => move(Math.round((e.clientY - box.current.getBoundingClientRect().top - HIGH / 2) / GAP))
  const down = (e) => {
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* the finger is already gone */ }
    held.current = true; pick(e)
  }
  const up = () => { held.current = false }
  const key = (e) => {
    const step = { ArrowUp: -1, ArrowDown: 1 }[e.key]
    if (step) { e.preventDefault(); move(at + step) }
  }
  return (
    <div className="flex flex-col gap-2">
      <div className="text-center font-black">{t(`拿起上面 ${at} 张 · 下面 ${CARDS - at} 张`, `Lifting ${at} cards · ${CARDS - at} stay`)}</div>
      <div ref={box} className="cutdeck" style={{ height: (CARDS - 1) * GAP + HIGH + SPLIT }} role="slider" tabIndex={0} aria-label={t('切牌位置', 'Where to cut')} aria-orientation="vertical" aria-valuemin={1} aria-valuemax={CARDS - 1} aria-valuenow={at}
        onPointerDown={down} onPointerMove={(e) => held.current && pick(e)} onPointerUp={up} onPointerCancel={up} onKeyDown={key} onContextMenu={(e) => e.preventDefault()}>
        {Array.from({ length: CARDS }, (_, i) => <i key={i} className={i < at ? `top ${i === at - 1 ? 'face' : ''}` : `rest ${i === at ? 'edge' : ''}`} style={{ top: i * GAP }} />)}
      </div>
      <button onClick={() => onCut(at)} className="btn bg-amber-400 text-black">✂️ {t('切！', 'Cut!')}</button>
    </div>
  )
}
