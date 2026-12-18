// Phone controller for the God-View lobby: virtual thumbstick + dash/emote buttons, plus a one-tap portal launcher for the host.
import { useEffect, useRef, useState } from 'react'
import { useT } from '../i18n'
import { haptic, sfx } from '../utils/soundEngine'
import { PORTALS } from '../net/world'
import { allGames } from '../mini/registry'

const R = 58 // thumbstick radius in px
export default function LobbyPad({ pub, me, send }) {
  const { t } = useT()
  const vec = useRef({ vx: 0, vy: 0, facing: 1 }), pos = useRef({ x: 0.5, y: 0.65 }), last = useRef(''), base = useRef(null)
  const [knob, setKnob] = useState({ x: 0, y: 0 }), [cool, setCool] = useState(0)
  useEffect(() => { // ~16Hz movement packets (62ms), only while moving or when the stick was just released
    const i = setInterval(() => {
      const { vx, vy, facing } = vec.current
      pos.current = { x: Math.max(0, Math.min(1, pos.current.x + vx * 0.012)), y: Math.max(0, Math.min(1, pos.current.y + vy * 0.012)) }
      const key = vx.toFixed(2) + vy.toFixed(2)
      if (vx || vy || key !== last.current) { send({ type: 'move', x: +pos.current.x.toFixed(3), y: +pos.current.y.toFixed(3), vx: +vx.toFixed(2), vy: +vy.toFixed(2), facing }); last.current = key }
    }, 62)
    return () => { clearInterval(i); send({ type: 'move', vx: 0, vy: 0, x: pos.current.x, y: pos.current.y, facing: vec.current.facing }) }
  }, []) // eslint-disable-line
  const aim = (e) => {
    const r = base.current.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2
    let dx = e.clientX - cx, dy = e.clientY - cy; const d = Math.hypot(dx, dy)
    if (d > R) { dx = dx / d * R; dy = dy / d * R }
    setKnob({ x: dx, y: dy })
    const m = d < 8 ? 0 : 1
    vec.current = { vx: m * dx / R, vy: m * dy / R, facing: Math.abs(dx) > 6 ? (dx > 0 ? 1 : -1) : vec.current.facing }
  }
  const stop = () => { setKnob({ x: 0, y: 0 }); vec.current = { vx: 0, vy: 0, facing: vec.current.facing } }
  const emote = (k, label) => { sfx.chime(k === 'heart' ? 5 : 2); haptic(15); send({ type: 'emote', k }) }
  const dash = () => { if (cool) return; haptic([20, 30, 20]); send({ type: 'dash' }); setCool(1); setTimeout(() => setCool(0), 1200) }
  const here = pub.portals || {}, hot = PORTALS.map((P) => ({ P, n: (here[P.id] || []).length })).filter((x) => x.n).sort((a, b) => b.n - a.n)[0]
  const games = hot ? (hot.P.games.length ? hot.P.games : allGames().map((g) => g.id)).map((id) => allGames().find((g) => g.id === id)).filter(Boolean) : []
  const launch = (g) => { send({ type: 'hostGame', game: g.id }); if (g.id !== 'poker') setTimeout(() => send({ type: 'hostRules' }), 150); haptic(30) }
  return (
    <div className="pad shrink-0" style={{ paddingBottom: 'max(10px, env(safe-area-inset-bottom))' }}>
      {me.isHost && hot && (
        <div className="pad-portal">
          <div className="font-black text-sm">🚪 {hot.P.icon} {t(hot.P.zh, hot.P.en)} · {hot.n}/{pub.players.filter((p) => p.connected).length} {t('已进入', 'inside')}</div>
          <div className="flex gap-1.5 overflow-x-auto pt-1.5">{games.map((g) => <button key={g.id} onClick={() => launch(g)} className="pad-game">{g.icon} {t(g.zh, g.en)}</button>)}</div>
        </div>)}
      <div className="flex items-center justify-between px-4 pt-2">
        <div ref={base} className="stick" style={{ width: R * 2 + 28, height: R * 2 + 28 }}
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); aim(e) }} onPointerMove={(e) => e.buttons && aim(e)} onPointerUp={stop} onPointerCancel={stop} onContextMenu={(e) => e.preventDefault()}>
          <div className="knob" style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }} />
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <button onClick={dash} className="pad-btn" style={{ background: cool ? '#cfd8c8' : '#f4a261', gridColumn: 'span 2' }}>⚡ {t('冲刺', 'Dash')}</button>
          <button onClick={() => emote('wave')} className="pad-btn">👋<small>{t('打招呼', 'Hi')}</small></button>
          <button onClick={() => emote('heart')} className="pad-btn">❤️<small>{t('爱心', 'Love')}</small></button>
          <button onClick={() => emote('laugh')} className="pad-btn" style={{ gridColumn: 'span 2' }}>😂 <small>{t('哈哈', 'Haha')}</small></button>
        </div>
      </div>
    </div>
  )
}
