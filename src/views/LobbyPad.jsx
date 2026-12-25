// The gamepad at the bottom of the phone lobby: jade compass joystick, three emotes and a hold-to-sprint button.
import { useEffect, useRef, useState } from 'react'
import { useT } from '../i18n'
import { haptic, sfx } from '../utils/soundEngine'

// keep receiving the finger after it slides off; a finger that is already gone must not break the press
const hold = (e) => { try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* nothing to capture */ } }
const EMOTES = [['wave', '🐾', '打招呼', 'Wave'], ['heart', '❤️', '爱心', 'Heart'], ['laugh', '😂', '大笑', 'Laugh']]

function Compass() {
  const swirl = 'M22 34c0-9 7-14 13-12s6 10 0 11-7-4-3-6'
  return (
    <svg viewBox="0 0 100 100" aria-hidden className="absolute inset-0 w-full h-full">
      <circle cx="50" cy="50" r="43" fill="none" stroke="#d9cfa0" strokeWidth="0.8" opacity="0.7" />
      {[0, 90, 180, 270].map((a) => (
        <g key={a} transform={`rotate(${a} 50 50)`} fill="none" stroke="#ecdfae" strokeLinecap="round" strokeLinejoin="round">
          <path d="M43 14l7-6 7 6" strokeWidth="2.4" /><path d="M45 18l5-4 5 4" strokeWidth="1.4" />
          <path d={swirl} strokeWidth="1.3" opacity="0.75" transform="translate(-2 -6)" />
        </g>
      ))}
    </svg>
  )
}

export default function LobbyPad({ send }) {
  const { t } = useT()
  const vec = useRef({ vx: 0, vy: 0, facing: 1 }), last = useRef(''), fast = useRef(false), finger = useRef(null), tapped = useRef(0)
  const [knob, setKnob] = useState({ x: 0, y: 0 }), [held, setHeld] = useState(false), [lock, setLock] = useState(false)
  fast.current = held || lock
  useEffect(() => { // ~16Hz movement packets (62ms), only while moving or when the stick was just released
    const i = setInterval(() => {
      const { vx, vy, facing } = vec.current
      const key = vx.toFixed(2) + vy.toFixed(2)
      if (vx || vy || key !== last.current) { send({ type: 'move', vx: +vx.toFixed(2), vy: +vy.toFixed(2), facing, sprint: fast.current }); last.current = key }
    }, 62)
    // Safari ignores maximum-scale for pinches, so block the gesture while the controller is up
    const still = (e) => e.preventDefault()
    addEventListener('gesturestart', still)
    return () => { clearInterval(i); removeEventListener('gesturestart', still); send({ type: 'move', vx: 0, vy: 0 }) }
  }, []) // eslint-disable-line

  const aim = (e) => {
    const r = e.currentTarget.getBoundingClientRect(), max = r.width * 0.32
    let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2)
    const d = Math.hypot(dx, dy)
    if (d > max) { dx = dx / d * max; dy = dy / d * max }
    setKnob({ x: dx, y: dy })
    const m = d < 8 ? 0 : 1
    vec.current = { vx: m * dx / max, vy: m * dy / max, facing: Math.abs(dx) > 6 ? (dx > 0 ? 1 : -1) : vec.current.facing }
  }
  const grab = (e) => { finger.current = e.pointerId; hold(e); aim(e) }
  const drag = (e) => { if (finger.current === e.pointerId) aim(e) }
  const drop = (e) => { if (finger.current !== e.pointerId) return; finger.current = null; setKnob({ x: 0, y: 0 }); vec.current = { vx: 0, vy: 0, facing: vec.current.facing } }

  // hold to run; a quick double tap keeps running until the next tap
  const press = (e) => {
    hold(e)
    const now = e.timeStamp
    if (lock) { setLock(false); tapped.current = 0 } else { if (now - tapped.current < 320) setLock(true); tapped.current = now }
    setHeld(true); haptic(12)
  }
  const release = () => setHeld(false)
  const emote = (k) => { sfx.chime(k === 'heart' ? 5 : 2); haptic(15); send({ type: 'emote', k }) }

  return (
    <div className="deck" onContextMenu={(e) => e.preventDefault()}>
      <div className="joy" role="application" aria-label={t('移动摇杆', 'Move stick')} onPointerDown={grab} onPointerMove={drag} onPointerUp={drop} onPointerCancel={drop}>
        <Compass />
        <div className="orb" style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }} />
      </div>
      <div className="cluster">
        <div className="emotes">
          {EMOTES.map(([k, icon, zh, en]) => <button key={k} className="emote" aria-label={t(zh, en)} onClick={() => emote(k)}>{icon}</button>)}
        </div>
        <button className={`sprint ${held || lock ? 'on' : ''}`} aria-pressed={held || lock} onPointerDown={press} onPointerUp={release} onPointerCancel={release}>
          {t('冲刺', 'Sprint')}
          {lock && <small>{t('已锁定', 'locked')}</small>}
        </button>
      </div>
    </div>
  )
}
