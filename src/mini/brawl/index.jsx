import { useEffect, useRef, useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import { sfx } from '../../sfx'
import { haptic } from '../../utils/soundEngine'
import MapStage from '../MapStage'
import { RulesBox, R, Spectator, byIdOf } from '../ui'
import { Sim, W, H, CX, CY, RX, RY, BUFFS, CD } from './sim'

export const id = 'brawl', icon = '⚔️', zh = '妖灵大乱斗', en = 'Spirit Arena Brawl', min = 2, max = 8
export const defaults = { lives: 3 }
export const ownSound = true

// one live simulation at a time; it lives outside the (JSON-saved) game state
let CUR = null
const getSim = (st) => {
  if (!CUR || CUR.gen !== st.gen) CUR = { gen: st.gen, sim: new Sim(st.order, { lives: st.lives }) }
  return CUR.sim
}
export function create(ids, { lives = 3 } = {}, ctx) {
  const st = { phase: 'play', order: ids.slice(), lives, gen: Date.now() + Math.random(), winner: null, sum: null }
  const sim = getSim(st)
  sim.hooks.finish = () => ctx?.timer('fin', 30)
  sim.hooks.sync = () => ctx?.timer('sync', 1)
  st.sum = sim.summary()
  return st
}
export function handle(st, pid, m, ctx) {
  if (m.a === 'next' && ctx.isHost && st.phase === 'play') { const s = getSim(st); s.over = true; s.winner = s.alive()[0] || null; st.phase = 'over'; st.winner = s.winner; st.sum = s.summary() }
  return null
}
// high-rate input: handled by the host WITHOUT re-broadcasting state
export function rt(st, pid, m) { if (m.a === 'in') getSim(st).input(pid, m.dx, m.dy, m.act) }
export function onTimer(st, n) {
  const s = getSim(st)
  if (n === 'sync') st.sum = s.summary()
  if (n === 'fin' && st.phase === 'play') { st.phase = 'over'; st.winner = s.winner; st.sum = s.summary() }
}
export const pub = (st) => ({ phase: st.phase, order: st.order, lives: st.lives, gen: st.gen, winner: st.winner, sum: st.sum })
export const priv = (st, pid) => (st.order.includes(pid) ? {} : null)

export function Settings({ settings, set }) {
  const s = { ...defaults, ...settings }
  return <div><div className="font-bold">命数 / Lives</div><div className="flex gap-2">{[1, 3, 5].map((n) => <button key={n} onClick={() => set({ lives: n })} className={`flex-1 rounded-xl py-2 font-black ${s.lives === n ? 'bg-amber-400 text-[#24292e]' : 'bg-white/15'}`}>{n}</button>)}</div></div>
}
export function Rules({ big }) {
  return <RulesBox big={big}>
    <R k="目标 Goal">把对手打进水里！每人 3 条命，最后站在石台上的人获胜。 / Knock rivals into the water – last one standing wins.</R>
    <R k="击飞值 %">被打得越多 % 越高，飞得越远。 / The higher your %, the farther you fly.</R>
    <R k="操作 Controls">左手摇杆移动；⚔️灵力斩（近战，挡弹）、💨瞬步（无敌冲撞）、✨气波炮（远程）、🌟必杀（蓄满 100 解锁，360°冲击波）。 / Joystick + Strike, Dash, Wave, Ultimate.</R>
    <R k="符文 Runes">每 8 秒金色符台出现灵球：⚡极速 🔥巨力 🛡️护体 🌀炸弹。 / Orbs spawn on the 4 rune pads.</R>
    <R k="加时 Sudden death">60 秒后红色结界缩圈，圈外持续受伤。 / After 60 s a barrier shrinks.</R>
  </RulesBox>
}

const COL = ['#e76f51', '#3d9970', '#4895ef', '#f4a261', '#c77dff', '#f15bb5', '#2a9d8f', '#8d6e63']

export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players)
  if (!CUR || CUR.gen !== u.gen) CUR = { gen: u.gen, sim: new Sim(u.order, { lives: u.lives }) }
  const sim = CUR.sim
  const cv = useRef(null), shake = useRef(null), nodes = useRef({}), tags = useRef({}), cdRef = useRef(null), sdRef = useRef(null)
  const [hud, setHud] = useState(sim.summary())
  useEffect(() => {
    let raf, last = performance.now(), hudT = 0, lastCd = 4
    const ctx = cv.current.getContext('2d')
    const SND = { slash: () => sfx.laser(), dash: () => sfx.pop(), wave: () => sfx.laser(), ult: () => sfx.boom(), hit: () => sfx.thud(), shield: () => sfx.click(), ko: () => { sfx.bang(); setTimeout(() => sfx.pop(), 120) }, orb: () => sfx.chime(4), pick: () => sfx.good(), over: () => sfx.fanfare() }
    const loop = (now) => {
      raf = requestAnimationFrame(loop)
      const dt = Math.min(0.05, (now - last) / 1000); last = now
      sim.step(dt)
      sim.events.splice(0).forEach((e) => SND[e.k]?.())
      if (shake.current) { const s = sim.shake; shake.current.style.transform = s > 0.4 ? `translate(${(Math.random() - 0.5) * s}px,${(Math.random() - 0.5) * s}px)` : 'none' }
      for (const id of sim.ids) {
        const p = sim.p[id], n = nodes.current[id]; if (!n) continue
        n.style.display = p.state !== 'out' ? 'block' : 'none'
        const bob = Math.sin(now / 90 + p.x) * (Math.hypot(p.dx, p.dy) > 0.1 ? 3 : 1)
        n.style.transform = `translate(${p.x - 40}px, ${p.y - 74 + bob}px)`
        n.style.opacity = p.state === 'respawn' ? 0 : p.inv > 0 && Math.floor(now / 90) % 2 ? 0.45 : 1
        const im = n.children[0]; im.style.transform = `scaleX(${p.fx < 0 ? -1 : 1}) ${p.flash > 0 ? 'scale(1.12)' : ''}`; im.style.filter = p.flash > 0 ? 'brightness(1.6) saturate(1.4)' : p.shield > 0 ? 'drop-shadow(0 0 8px #74c69d)' : p.power > 0 ? 'drop-shadow(0 0 8px #e76f51)' : 'none'
        const tg = tags.current[id]; if (tg) { tg.textContent = Math.round(p.pct) + '%'; tg.style.color = p.pct > 120 ? '#c8231a' : p.pct > 60 ? '#e76f51' : '#24292e' }
      }
      ctx.clearRect(0, 0, W, H)
      const sc = sim.scale()
      if (sim.t > 60) {
        ctx.save(); ctx.strokeStyle = 'rgba(231,60,60,.85)'; ctx.lineWidth = 6; ctx.shadowColor = '#ff4040'; ctx.shadowBlur = 24
        ctx.beginPath(); ;[[1, 0.5], [0.5, 1], [-0.5, 1], [-1, 0.5], [-1, -0.5], [-0.5, -1], [0.5, -1], [1, -0.5]].forEach(([a, b], i) => { const x = CX + a * RX * sc, y = CY + b * RY * sc; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y) }); ctx.closePath(); ctx.stroke(); ctx.restore()
      }
      for (const o of sim.orbs) { const pu = 1 + Math.sin(now / 160) * 0.12; ctx.save(); ctx.shadowColor = '#ffd166'; ctx.shadowBlur = 22; ctx.fillStyle = 'rgba(255,230,140,.92)'; ctx.strokeStyle = '#24292e'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(o.x, o.y - 10, 20 * pu, 0, 7); ctx.fill(); ctx.stroke(); ctx.shadowBlur = 0; ctx.font = '22px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(BUFFS[o.kind][0], o.x, o.y - 9); ctx.restore() }
      for (const q of sim.proj) { ctx.save(); ctx.shadowColor = '#7be7ff'; ctx.shadowBlur = 20; ctx.fillStyle = '#c9f6ff'; ctx.strokeStyle = '#2a9bd1'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(q.x, q.y, 14, 0, 7); ctx.fill(); ctx.stroke(); ctx.restore() }
      for (const f of sim.fx) {
        const k = f.t / f.max; ctx.save(); ctx.globalAlpha = Math.max(0, k)
        if (f.k === 'slash') { ctx.strokeStyle = '#fff6c4'; ctx.lineWidth = 16 * k + 3; ctx.lineCap = 'round'; ctx.shadowColor = '#ffb703'; ctx.shadowBlur = 18; ctx.beginPath(); ctx.arc(f.x, f.y, 66, f.a - 1.05, f.a + 1.05); ctx.stroke() }
        else if (f.k === 'ring') { ctx.strokeStyle = '#ffe28a'; ctx.lineWidth = 10 * k + 2; ctx.shadowColor = '#ffb703'; ctx.shadowBlur = 24; ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (1 - k), 0, 7); ctx.stroke() }
        else if (f.k === 'spark') { ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; for (let i = 0; i < 8; i++) { const a = i * 0.785 + f.x, r1 = 10 + (1 - k) * 14, r2 = 24 + (1 - k) * 22; ctx.beginPath(); ctx.moveTo(f.x + Math.cos(a) * r1, f.y + Math.sin(a) * r1); ctx.lineTo(f.x + Math.cos(a) * r2, f.y + Math.sin(a) * r2); ctx.stroke() } }
        else if (f.k === 'pop') { ctx.strokeStyle = f.c || '#fff'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(f.x, f.y, 10 + (1 - k) * 30, 0, 7); ctx.stroke() }
        else if (f.k === 'trail') { ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.ellipse(f.x, f.y + 10, 20 * k + 6, 12 * k + 4, 0, 0, 7); ctx.fill() }
        else if (f.k === 'splash') { for (let i = 0; i < 14; i++) { const a = i * 0.45 + f.x, d = (1 - k) * (50 + (i % 4) * 22); ctx.fillStyle = i % 2 ? '#bff3ff' : '#fff'; ctx.beginPath(); ctx.arc(f.x + Math.cos(a) * d, f.y + Math.sin(a) * d * 0.7 - (1 - k) * 30 + (1 - k) * (1 - k) * 80, 7 * k + 2, 0, 7); ctx.fill() } ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(f.x, f.y, (1 - k) * 60 + 10, (1 - k) * 28 + 5, 0, 0, 7); ctx.stroke() }
        ctx.restore()
      }
      if (cdRef.current) { const c = Math.ceil(sim.cd); cdRef.current.style.display = sim.cd > 0 ? 'flex' : 'none'; if (c !== lastCd) { lastCd = c; cdRef.current.textContent = c > 0 ? c : ''; if (c > 0) sfx.tick() } }
      if (sdRef.current) sdRef.current.style.opacity = sim.t > 60 && !sim.over ? (Math.floor(now / 400) % 2 ? 1 : 0.5) : 0
      hudT -= dt; if (hudT <= 0) { hudT = 0.12; setHud(sim.summary()) }
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [u.gen]) // eslint-disable-line
  return (
    <MapStage src="arena-map.png">
      <div ref={shake} className="absolute inset-0">
        {u.order.map((p, i) => <div key={p} ref={(el) => { nodes.current[p] = el }} className="absolute" style={{ left: 0, top: 0, width: 80, height: 100, willChange: 'transform', zIndex: 4 }}>
          <div style={{ width: 80, height: 80 }}><Avatar a={by[p]?.avatar} size={80} /></div>
          <div style={{ position: 'absolute', left: 8, top: 70, width: 64, height: 12, borderRadius: '50%', background: 'rgba(0,0,0,.28)', zIndex: -1 }} />
          <div style={{ position: 'absolute', left: -14, right: -14, top: -22, textAlign: 'center', whiteSpace: 'nowrap' }}><span ref={(el) => { tags.current[p] = el }} className="font-black" style={{ fontSize: 20, WebkitTextStroke: '3px #fffdf5', paintOrder: 'stroke fill' }}>0%</span><span className="font-black" style={{ fontSize: 12, background: COL[i % 8], color: '#fff', borderRadius: 8, border: '2px solid #24292e', display: 'inline-block', padding: '0 5px', marginLeft: 4 }}>{by[p]?.name}</span></div>
        </div>)}
        <canvas ref={cv} width={W} height={H} className="absolute inset-0" style={{ zIndex: 6, pointerEvents: 'none' }} />
      </div>
      <div ref={cdRef} className="absolute inset-0 items-center justify-center cute" style={{ display: 'none', fontSize: 180, color: '#fffdf5', WebkitTextStroke: '8px #24292e', paintOrder: 'stroke fill', zIndex: 20 }} />
      <div ref={sdRef} className="absolute cute" style={{ left: '50%', transform: 'translateX(-50%)', top: 54, fontSize: 28, color: '#fff', background: '#d62828', border: '3px solid #24292e', borderRadius: 14, padding: '0 16px', opacity: 0, zIndex: 12 }}>⚠️ 加时缩圈！</div>
      <div className="absolute flex gap-2 justify-center flex-wrap" style={{ left: 0, right: 0, bottom: 6, zIndex: 12 }}>
        {u.order.map((p, i) => { const h = hud[p]; return <div key={p} className="flex items-center gap-1.5 rounded-2xl px-2 py-1" style={{ background: 'rgba(250,246,236,.96)', border: `3px solid ${COL[i % 8]}`, color: '#24292e', opacity: h.state === 'out' ? 0.4 : 1 }}><Avatar a={by[p]?.avatar} size={34} /><div className="leading-tight"><div className="text-xs font-black">{by[p]?.name}</div><div className="text-xs">{'❤️'.repeat(Math.max(0, h.lives))}{h.ult >= 100 ? ' 🌟' : ''}</div></div></div> })}
      </div>
      {u.phase === 'over' && <div className="absolute inset-0 flex items-center justify-center" style={{ zIndex: 30, background: 'rgba(36,41,46,.35)' }}><div className="rounded-3xl px-10 py-6 text-center pop" style={{ background: 'rgba(250,246,236,.98)', border: '4px solid #24292e', color: '#24292e' }}><div className="cute text-5xl">🏆 {name(u.winner)}</div><div className="mt-2 flex justify-center"><Avatar a={by[u.winner]?.avatar} size={110} /></div></div></div>}
    </MapStage>
  )
}

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const [, tick] = useState(0)
  const st = useRef({ dx: 0, dy: 0, act: null, moving: false, dirty: false })
  const knob = useRef(null), base = useRef(null)
  const cds = useRef({ strike: 0, dash: 0, wave: 0 })
  const sendRef = useRef(send); sendRef.current = send
  useEffect(() => {
    const i = setInterval(() => { const s = st.current; if (s.moving || s.act || s.dirty) { sendRef.current({ a: 'in', rt: 1, dx: +s.dx.toFixed(2), dy: +s.dy.toFixed(2), act: s.act }); s.act = null; s.dirty = false } }, 50)
    const r = setInterval(() => tick((x) => x + 1), 120)
    return () => { clearInterval(i); clearInterval(r); sendRef.current({ a: 'in', rt: 1, dx: 0, dy: 0 }) }
  }, [])
  if (!m) return <Spectator t={t} />
  const s0 = u.sum?.[me.pid] || { lives: 3, pct: 0, ult: 0, state: 'alive' }
  const now = Date.now()
  const stick = (e) => {
    const b = base.current.getBoundingClientRect(), Rr = b.width / 2 - 20
    let dx = (e.clientX - (b.left + b.width / 2)) / Rr, dy = (e.clientY - (b.top + b.height / 2)) / Rr; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l }
    const s = st.current; s.dx = dx; s.dy = dy; s.moving = l > 0.1; s.dirty = true
    knob.current.style.transform = `translate(${dx * Rr}px,${dy * Rr}px)`
  }
  const release = () => { const s = st.current; s.dx = s.dy = 0; s.moving = false; s.dirty = true; if (knob.current) knob.current.style.transform = 'none' }
  const act = (a) => { const s = st.current, c = cds.current; if ((a === 'ult' && s0.ult < 100) || (c[a] || 0) > now) return; if (a !== 'ult') c[a] = now + CD[a] * 1000; haptic(a === 'ult' ? 40 : 15); send({ a: 'in', rt: 1, dx: s.dx, dy: s.dy, act: a }) }
  const Btn = ({ a, icon, label, big }) => {
    const left = a === 'ult' ? 0 : Math.max(0, ((cds.current[a] || 0) - now) / (CD[a] * 1000)), ready = a === 'ult' ? s0.ult >= 100 : left === 0
    const sz = big ? 118 : 96
    return <button onPointerDown={(e) => { e.preventDefault(); act(a) }} className="relative font-black rounded-3xl select-none" style={{ width: sz, height: sz, background: ready ? (a === 'ult' ? '#f4a261' : '#fffdf5') : '#cfc6ad', border: '4px solid #24292e', borderBottomWidth: 8, color: '#24292e', touchAction: 'none', overflow: 'hidden', boxShadow: a === 'ult' && ready ? '0 0 22px #f4a261' : 'none' }}>
      <div className="absolute left-0 right-0 bottom-0" style={{ height: `${left * 100}%`, background: 'rgba(36,41,46,.28)' }} />
      <div className="relative text-3xl">{icon}</div><div className="relative text-xs">{a === 'ult' ? `${s0.ult}%` : label}</div>
    </button>
  }
  return (
    <div className="flex-1 flex flex-col p-3 gap-2 min-h-0 select-none" style={{ touchAction: 'none', overscrollBehavior: 'none' }}>
      <div className="flex items-center gap-2 rounded-2xl bg-white/10 px-3 py-1"><Avatar a={pub.players.find((p) => p.id === me.pid)?.avatar} size={34} /><div className="font-black flex-1">{'❤️'.repeat(Math.max(0, s0.lives))}</div><div className="cute text-2xl">{s0.pct}%</div></div>
      {u.phase === 'over' ? <div className="flex-1 flex items-center justify-center cute text-3xl">{u.winner === me.pid ? '🏆 你赢了！' : '比赛结束'}</div>
        : s0.state === 'out' ? <div className="flex-1 flex items-center justify-center cute text-3xl">💦 淘汰了，看电视吧</div>
          : <div className="flex-1 flex items-center justify-between gap-2" style={{ touchAction: 'none' }}>
            <div ref={base} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); stick(e) }} onPointerMove={(e) => { if (e.buttons || e.pressure > 0) stick(e) }} onPointerUp={release} onPointerCancel={release} className="relative rounded-full flex-none" style={{ width: 170, height: 170, background: 'rgba(250,246,236,.92)', border: '4px solid #24292e', touchAction: 'none' }}>
              <div ref={knob} className="absolute rounded-full" style={{ left: 55, top: 55, width: 60, height: 60, background: '#3d9970', border: '4px solid #24292e', pointerEvents: 'none' }} />
            </div>
            <div className="grid grid-cols-2 gap-2 place-items-center"><Btn a="strike" icon="⚔️" label="斩" /><Btn a="wave" icon="✨" label="气波" /><Btn a="dash" icon="💨" label="冲" /><Btn a="ult" icon="🌟" label="必杀" big /></div>
          </div>}
      <div className="flex gap-1 flex-wrap text-xs justify-center">{s0.shield > 0 && <span className="rounded-full bg-white/15 px-2">🛡️×{s0.shield}</span>}{s0.bomb && <span className="rounded-full bg-white/15 px-2">🌀</span>}{s0.speed && <span className="rounded-full bg-white/15 px-2">⚡</span>}{s0.power && <span className="rounded-full bg-white/15 px-2">🔥</span>}</div>
    </div>
  )
}
