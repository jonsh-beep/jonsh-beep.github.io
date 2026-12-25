// Phone controller for the valley lobby: thumbstick, sprint, emotes, quick teleport, and a one-tap launcher for the host's district.
import { useEffect, useRef, useState } from 'react'
import { useT } from '../i18n'
import { haptic, sfx } from '../utils/soundEngine'
import { ZONES } from '../net/valley'
import { allGames } from '../mini/registry'
import { GameIcon } from '../components/art/Art'

const R = 58 // thumbstick radius in px
export default function LobbyPad({ pub, me, send }) {
  const { t } = useT()
  const vec = useRef({ vx: 0, vy: 0, facing: 1 }), last = useRef(''), base = useRef(null), fast = useRef(false)
  const [knob, setKnob] = useState({ x: 0, y: 0 }), [sprint, setSprint] = useState(false)
  fast.current = sprint
  useEffect(() => { // ~16Hz movement packets (62ms), only while moving or when the stick was just released
    const i = setInterval(() => {
      const { vx, vy, facing } = vec.current
      const key = vx.toFixed(2) + vy.toFixed(2)
      if (vx || vy || key !== last.current) { send({ type: 'move', vx: +vx.toFixed(2), vy: +vy.toFixed(2), facing, sprint: fast.current }); last.current = key }
    }, 62)
    return () => { clearInterval(i); send({ type: 'move', vx: 0, vy: 0 }) }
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
  const emote = (k) => { sfx.chime(k === 'heart' ? 5 : 2); haptic(15); send({ type: 'emote', k }) }
  const toggleSprint = () => { haptic([20, 30, 20]); setSprint((v) => !v) }
  const teleport = (zone) => { sfx.chime(4); haptic(25); send({ type: 'teleport', zone }) }
  // the district this player is standing in
  const zone = ZONES.find((z) => z.id !== 'plaza' && (pub.portals?.[z.id] || []).includes(me.pid))
  const all = allGames()
  const games = zone ? zone.games.map((id) => all.find((g) => g.id === id)).filter(Boolean) : []
  const launch = (g) => { send({ type: 'hostGame', game: g.id }); if (g.id !== 'poker') setTimeout(() => send({ type: 'hostRules' }), 150); haptic(30) }
  const toAll = (e) => e.currentTarget.closest('.pad')?.previousElementSibling?.scrollTo?.({ top: 0, behavior: 'smooth' })
  return (
    <div className="pad shrink-0" style={{ paddingBottom: 'max(10px, env(safe-area-inset-bottom))' }}>
      {me.isHost && zone && (
        <div className="pad-portal">
          <div className="flex items-center justify-between gap-2">
            <div className="font-black text-sm">{zone.icon} {t(zone.zh, zone.en)} · {t('点一下开局', 'tap to launch')}</div>
            <button onClick={toAll} className="pad-game shrink-0">📚 {t('全部游戏', 'All games')}</button>
          </div>
          <div className="flex gap-1.5 overflow-x-auto pt-1.5">{games.map((g) => <button key={g.id} onClick={() => launch(g)} className="pad-game"><GameIcon id={g.id} icon={g.icon} /> {t(g.zh, g.en)}</button>)}</div>
        </div>)}
      <div className="flex items-center gap-1 px-2 pt-2" aria-label={t('快速传送', 'Quick teleport')}>
        <span className="text-xs font-black shrink-0">✨{t('传送', 'Go')}</span>
        {ZONES.map((z) => <button key={z.id} onClick={() => teleport(z.id)} className="flex-1 rounded-full text-xs font-black py-1.5" style={{ background: zone?.id === z.id ? '#f2d45c' : '#faf6ec', color: '#24292e', border: `2px solid ${z.color}` }}>{t(z.short, z.shortEn)}</button>)}
      </div>
      <div className="flex items-center justify-between px-4 pt-2">
        <div ref={base} className="stick" style={{ width: R * 2 + 28, height: R * 2 + 28 }}
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); aim(e) }} onPointerMove={(e) => e.buttons && aim(e)} onPointerUp={stop} onPointerCancel={stop} onContextMenu={(e) => e.preventDefault()}>
          <div className="knob" style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }} />
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <button onClick={toggleSprint} aria-pressed={sprint} className="pad-btn" style={{ background: sprint ? '#f4a261' : undefined, gridColumn: 'span 2' }}>🏃 {t('冲刺', 'Sprint')} {sprint ? t('开', 'ON') : t('关', 'OFF')}</button>
          <button onClick={() => emote('wave')} className="pad-btn">👋<small>{t('打招呼', 'Hi')}</small></button>
          <button onClick={() => emote('heart')} className="pad-btn">❤️<small>{t('爱心', 'Love')}</small></button>
          <button onClick={() => emote('laugh')} className="pad-btn" style={{ gridColumn: 'span 2' }}>😂 <small>{t('哈哈', 'Haha')}</small></button>
        </div>
      </div>
    </div>
  )
}
