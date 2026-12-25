import { useEffect, useRef, useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import { secs, byIdOf, Spectator, R, TVPanel, Scores } from '../ui'
import { say } from '../../utils/voiceModerator'
import { sfx, haptic } from '../../utils/soundEngine'
import * as E from './engine'

export const id = 'ducks', icon = '🦆', zh = '抓鸭子', en = 'Duck Catch', min = 2, max = 12
export { defaults } from './engine'
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv, rt = E.rt

export function Settings({ settings, set }) {
  const s = { ...E.defaults, ...settings }
  const Btn = ({ on, onClick, children }) => <button onClick={onClick} className={`flex-1 rounded-xl py-2 font-black ${on ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{children}</button>
  return (
    <div className="flex flex-col gap-1">
      <div className="font-bold">时间 / Seconds</div>
      <div className="flex gap-2">{[45, 60, 90].map((n) => <Btn key={n} on={s.seconds === n} onClick={() => set({ seconds: n })}>{n}</Btn>)}</div>
      <div className="font-bold">回合 / Rounds</div>
      <div className="flex gap-2">{[1, 2, 3].map((n) => <Btn key={n} on={s.rounds === n} onClick={() => set({ rounds: n })}>{n}</Btn>)}</div>
    </div>
  )
}

export function Rules({ big }) {
  return (
    <div className={`flex flex-col ${big ? 'text-2xl gap-4' : 'text-base gap-3'}`}>
      <R k="目标 Goal">时间内抓到最多分的人赢。 / Most points when time runs out wins.</R>
      <R k="操作 Controls">看电视！在手机的触摸板上移动你的网，按“抓！”下网。 / Watch the TV. Slide on your phone to move your net, then hit Catch.</R>
      <R k="鸭子 Ducks">🦆 +1，金鸭 +3（游得快），🐊 鳄鱼 −2。 / Duck +1, golden duck +3 (fast), crocodile −2.</R>
    </div>
  )
}

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const pos = useRef({ x: 0.5, y: 0.5 }), sent = useRef(0), last = useRef(0)
  const [dot, setDot] = useState({ x: 0.5, y: 0.5 })
  const [wait, setWait] = useState(false)
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players)
  const move = (e) => {
    const r = e.currentTarget.getBoundingClientRect()
    const p = { x: Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), y: Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)) }
    pos.current = p; setDot(p)
    const now = performance.now()
    if (now - sent.current > 50) { sent.current = now; send({ a: 'net', rt: true, ...p }) }
  }
  const grab = () => {
    if (performance.now() - last.current < E.COOLDOWN) return
    last.current = performance.now(); setWait(true); setTimeout(() => setWait(false), E.COOLDOWN)
    send({ a: 'catch', ...pos.current }); sfx.pop(); haptic(30)
  }
  const mine = [...u.events].reverse().find((e) => e.pid === me.pid)
  return (
    <div className="flex-1 flex flex-col p-3 gap-2 select-none">
      <div className="flex justify-between font-black"><span>{t(`第 ${u.round}/${u.rounds} 回合`, `Round ${u.round}/${u.rounds}`)}</span><span>⭐ {u.scores[me.pid]}</span><span className="text-amber-300">{u.phase === 'play' ? `⏱ ${secs(u.deadline)}s` : ''}</span></div>
      {u.phase === 'play' ? <>
        <div className="text-center text-sm">{t('看着电视，在这里移动你的网', 'Watch the TV – steer your net here')}</div>
        <div onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); move(e) }} onPointerMove={(e) => e.buttons && move(e)}
          className="relative w-full rounded-3xl touch-none" style={{ aspectRatio: String(E.ASPECT), background: '#2b7a9e', border: '3px solid #24292e' }}>
          <span className="absolute rounded-full" style={{ left: `${dot.x * 100}%`, top: `${dot.y * 100}%`, width: 40, height: 40, margin: -20, border: '4px solid #fde047' }} />
        </div>
        <div className="text-center cute text-xl h-8">{mine && (mine.kind === 'gold' ? t('金鸭！+3', 'Golden! +3') : mine.kind === 'duck' ? t('抓到啦！+1', 'Caught! +1') : mine.kind === 'croc' ? t('是鳄鱼！−2', 'Crocodile! −2') : t('扑了个空', 'Missed'))}</div>
        <button onPointerDown={grab} disabled={wait} className="btn bg-emerald-500 !py-8 !text-3xl mt-auto">🥅 {t('抓！', 'Catch!')}</button>
      </> : <div className="rounded-2xl bg-white/10 p-3 flex flex-col gap-1">
        <div className="cute text-2xl text-center">{u.phase === 'over' ? t('最终排名', 'Final standings') : t('本回合结束', 'Round over')}</div>
        {[...u.order].sort((a, b) => u.scores[b] - u.scores[a]).map((p) => <div key={p} className="flex items-center gap-2"><Avatar a={by[p]?.avatar} size={30} /><b className="flex-1 truncate">{by[p]?.name}</b><span>🦆{u.caught[p]}</span><b className="w-12 text-right">{u.scores[p]}</b></div>)}
        {u.phase === 'reveal' && me.pid === pub.hostId && <button onClick={() => send({ a: 'next' })} className="btn bg-emerald-500 !py-2 mt-2">{t('下一回合', 'Next round')}</button>}
      </div>}
    </div>
  )
}

const W = 880, H = 600, COLORS = ['#f43f5e', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7', '#ec4899', '#14b8a6', '#eab308', '#6366f1', '#84cc16', '#f97316', '#06b6d4']
export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players)
  const live = useRef(u), ducks = useRef({}), nets = useRef({})
  live.current = u
  useEffect(() => { // ducks and nets move every frame without re-rendering
    let raf
    const loop = () => {
      raf = requestAnimationFrame(loop)
      const s = live.current, now = Date.now()
      for (const d of s.ducks) { const el = ducks.current[d.id]; if (!el) continue; const p = E.at(d, now); el.style.transform = `translate(${p.x * W}px, ${p.y * H}px)`; el.firstChild.style.transform = `translate(-50%, -50%) scaleX(${-p.face})` }
      for (const pid of s.order) { const el = nets.current[pid], n = s.nets[pid]; if (el && n) el.style.transform = `translate(${n.x * W}px, ${n.y * H}px)` }
    }
    loop()
    return () => cancelAnimationFrame(raf)
  }, [])
  const seen = useRef(u.events.at(-1)?.seq || 0)
  useEffect(() => {
    for (const e of u.events) {
      if (e.seq <= seen.current) continue
      seen.current = e.seq
      if (e.kind === 'gold') { say(`${name(e.pid)}抓到金鸭！`, `${name(e.pid)} caught the golden duck!`, { priority: 1 }); sfx.chime(5) }
      else if (e.kind === 'croc') { say(`${name(e.pid)}抓到鳄鱼啦！`, `${name(e.pid)} netted a crocodile!`); sfx.bad() }
      else if (e.kind) sfx.pop()
    }
  }, [u.events, name])
  const color = (p) => COLORS[u.order.indexOf(p) % COLORS.length]
  return (
    <>
      <div className="no-outline absolute overflow-hidden" style={{ left: 30, top: 90, width: W, height: H, borderRadius: 40, background: 'radial-gradient(ellipse at 50% 40%, #67c3d9, #2b7a9e 75%)', border: '6px solid #24292e' }}>
        {u.ducks.map((d) => (
          <div key={d.id} ref={(el) => { ducks.current[d.id] = el }} className="absolute left-0 top-0">
            <div className="absolute leading-none" style={{ fontSize: d.kind === 'croc' ? 64 : 52, filter: d.kind === 'gold' ? 'sepia(1) saturate(6) hue-rotate(-10deg) drop-shadow(0 0 10px #fde047)' : 'none' }}>{d.kind === 'croc' ? '🐊' : '🦆'}</div>
          </div>
        ))}
        {u.order.map((p) => (
          <div key={p} ref={(el) => { nets.current[p] = el }} className="absolute left-0 top-0" style={{ transform: 'translate(-200px,-200px)' }}>
            <div className="absolute rounded-full" style={{ width: 2 * E.REACH * W, height: 2 * E.REACH * W, margin: -E.REACH * W, border: `6px solid ${color(p)}`, background: 'rgba(255,255,255,.14)' }} />
            <div className="absolute flex items-center gap-1 rounded-full px-2 whitespace-nowrap" style={{ top: E.REACH * W - 8, left: -40, background: '#faf6ec', border: `3px solid ${color(p)}`, color: '#24292e' }}><Avatar a={by[p]?.avatar} size={26} /><b>{by[p]?.name}</b></div>
          </div>
        ))}
        {u.events.slice(-4).map((e) => <div key={e.seq} className="absolute pop cute text-4xl" style={{ left: e.x * W - 30, top: e.y * H - 50, color: color(e.pid), textShadow: '0 2px 0 #fff, 0 0 6px #fff', animation: 'pop .3s, fadeout 1.2s .4s forwards' }}>{e.kind ? (E.POINTS[e.kind] > 0 ? '+' : '') + E.POINTS[e.kind] : '💦'}</div>)}
        {u.phase !== 'play' && <div className="absolute inset-0 flex items-center justify-center bg-black/30"><div className="tvpanel px-12 py-6 text-center pop"><div className="cute text-5xl">{u.phase === 'over' ? `🏆 ${name([...u.order].sort((a, b) => u.scores[b] - u.scores[a])[0])}` : t('本回合结束！', 'Round over!')}</div></div></div>}
      </div>
      <TVPanel><div className="cute text-3xl mb-3">{t(`第 ${u.round}/${u.rounds} 回合`, `Round ${u.round}/${u.rounds}`)} {u.phase === 'play' && `⏱ ${secs(u.deadline)}`}</div><Scores order={u.order} scores={u.scores} players={v.players} tv /></TVPanel>
    </>
  )
}
