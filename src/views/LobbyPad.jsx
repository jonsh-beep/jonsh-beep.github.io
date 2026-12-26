// The gamepad at the bottom of the phone lobby: jade compass joystick, two emotes, the voice call and the grab-and-throw button.
import { Fragment, useEffect, useRef, useState } from 'react'
import { useT } from '../i18n'
import { haptic, sfx } from '../utils/soundEngine'

// keep receiving the finger after it slides off; a finger that is already gone must not break the press
const hold = (e) => { try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* nothing to capture */ } }
const EMOTES = [['wave', '🐾', '打招呼', 'Wave'], ['laugh', '😂', '大笑', 'Laugh']]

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

export default function LobbyPad({ send, call }) {
  const { t } = useT()
  const vec = useRef({ vx: 0, vy: 0, facing: 1 }), last = useRef(''), finger = useRef(null)
  const [knob, setKnob] = useState({ x: 0, y: 0 }), [grabbing, setGrabbing] = useState(false), holding = useRef(false)
  useEffect(() => { // ~16Hz movement packets (62ms), only while moving or when the stick was just released
    const i = setInterval(() => {
      const { vx, vy, facing } = vec.current
      const key = vx.toFixed(2) + vy.toFixed(2)
      if (vx || vy || key !== last.current) { send({ type: 'move', vx: +vx.toFixed(2), vy: +vy.toFixed(2), facing }); last.current = key }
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

  // hold to pick up whoever is beside you, let go to throw them (the TV does the work)
  const press = (e) => { hold(e); holding.current = true; setGrabbing(true); haptic(12); send({ type: 'grab', on: true }) }
  const release = () => { if (!holding.current) return; holding.current = false; setGrabbing(false); haptic(20); send({ type: 'grab', on: false }) }
  useEffect(() => () => release(), []) // eslint-disable-line -- never leave a hand out when the controller closes
  const emote = (k) => { sfx.chime(2); haptic(15); send({ type: 'emote', k }) }
  // first tap joins, later taps mute and unmute; hanging up is on the voice button at the top
  const talk = () => { haptic(15); if (!call.on) call.join(); else if (!call.listenOnly) call.setMuted(!call.muted) }

  return (
    <div className="deck" onContextMenu={(e) => e.preventDefault()}>
      <div className="joy" role="application" aria-label={t('移动摇杆', 'Move stick')} onPointerDown={grab} onPointerMove={drag} onPointerUp={drop} onPointerCancel={drop}>
        <Compass />
        <div className="orb" style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }} />
      </div>
      <div className="cluster">
        <div className="emotes">
          {EMOTES.map(([k, icon, zh, en], i) => <Fragment key={k}>
            {i === 1 && call && <button className={`emote ${call.on ? (call.muted || call.listenOnly ? 'muted' : 'live') : ''}`} aria-label={!call.on ? t('加入通话', 'Join call') : call.listenOnly ? t('通话中，只能听', 'In call, listening only') : call.muted ? t('打开麦克风', 'Unmute') : t('静音', 'Mute')} aria-pressed={call.on && !call.muted} onClick={talk}>
              <span aria-hidden>{!call.on ? '📞' : call.listenOnly ? '🎧' : call.muted ? '🔇' : '🎙️'}</span>
              {call.count > 0 && <small>{call.count}</small>}
            </button>}
            <button className="emote" aria-label={t(zh, en)} onClick={() => emote(k)}>{icon}</button>
          </Fragment>)}
        </div>
        <button className={`grab ${grabbing ? 'on' : ''}`} aria-pressed={grabbing} onPointerDown={press} onPointerUp={release} onPointerCancel={release}>
          <span aria-hidden>{grabbing ? '💨' : '✊'}</span>
          {grabbing ? t('松手扔！', 'Let go!') : t('按住抓人', 'Hold to grab')}
        </button>
      </div>
    </div>
  )
}
