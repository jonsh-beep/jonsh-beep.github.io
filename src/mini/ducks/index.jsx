import { useEffect, useRef, useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import { secs, byIdOf, Spectator, R } from '../ui'
import { ART } from '../../components/art/Art'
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
      <R k="目标 Goal">时间内捞到最多分的人赢。 / Most points when time runs out wins.</R>
      <R k="操作 Controls">看电视！在手机的触摸板上移动你的网，按“捞！”下网。 / Watch the TV. Slide on your phone to move your net, then hit SCOOP.</R>
      <R k="鸭子 Ducks">野鸭 +10，小黄鸭 +15（游得快），金鸭 +30，小鳄鱼 −20。 / Mallard +10, duckling +15 (quick), golden duck +30, baby crocodile −20.</R>
    </div>
  )
}

// what each kind of swimmer looks like: sprite and width on the TV
const LOOK = { duck: ['du-duck', 104], gold: ['du-gold', 108], duckling: ['du-duckling', 82], croc: ['du-croc', 140] }
const signed = (kind) => (E.POINTS[kind] > 0 ? '+' : '−') + Math.abs(E.POINTS[kind])
const ranking = (u) => [...u.order].sort((a, b) => u.scores[b] - u.scores[a])
// the painted pond cropped to the swimming zone, for the phone's steering pad
const padPond = { backgroundImage: `url(${ART('duck-pond.jpg')})`, backgroundSize: `${(1280 / E.POND.w) * 100}% ${(720 / E.POND.h) * 100}%`, backgroundPosition: `${(E.POND.x / (1280 - E.POND.w)) * 100}% ${(E.POND.y / (720 - E.POND.h)) * 100}%` }

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const pos = useRef({ x: 0.5, y: 0.5 }), sent = useRef(0), last = useRef(0)
  const [dot, setDot] = useState({ x: 0.5, y: 0.5 })
  const [wait, setWait] = useState(false)
  const mine = [...u.events].reverse().find((e) => e.pid === me.pid)
  const felt = useRef(mine?.seq || 0)
  useEffect(() => { // a buzz when the net comes up with something
    if (!mine || mine.seq <= felt.current) return
    felt.current = mine.seq
    if (mine.kind) haptic(mine.kind === 'croc' ? [90, 40, 90] : 60)
  }, [mine?.seq]) // eslint-disable-line
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players), order = ranking(u), combo = u.streak?.[me.pid] || 0
  const move = (e) => {
    const r = e.currentTarget.getBoundingClientRect()
    const p = { x: Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), y: Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)) }
    pos.current = p; setDot(p)
    const now = performance.now()
    if (now - sent.current > 50) { sent.current = now; send({ a: 'net', rt: true, ...p }) }
  }
  const scoop = () => {
    if (performance.now() - last.current < E.COOLDOWN) return
    last.current = performance.now(); setWait(true); setTimeout(() => setWait(false), E.COOLDOWN)
    send({ a: 'catch', ...pos.current }); sfx.pop(); haptic(30)
  }
  const said = mine && { gold: t('金鸭！', 'Golden!'), duckling: t('小黄鸭！', 'Duckling!'), duck: t('捞到啦！', 'Got one!'), croc: t('是鳄鱼！', 'Crocodile!') }[mine.kind]
  return (
    <div className="flex-1 flex flex-col p-3 gap-2 select-none">
      <div className="flex items-center gap-2 rounded-2xl bg-white/10 px-2 py-1.5">
        <Avatar a={by[me.pid]?.avatar} size={46} />
        <div className="flex-1 min-w-0 leading-tight"><b className="block truncate">{by[me.pid]?.name}</b><span className="text-xs opacity-80">{t(`第 ${order.indexOf(me.pid) + 1} 名`, `Rank ${order.indexOf(me.pid) + 1}`)} / {order.length}</span></div>
        {combo > 1 && <b className="pop text-lg text-orange-300" key={combo}>🔥 x{combo}</b>}
        <b className="cute text-3xl text-amber-300">{u.scores[me.pid]}</b>
      </div>
      <div className="flex justify-between font-black text-sm"><span>{t(`第 ${u.round}/${u.rounds} 回合`, `Round ${u.round}/${u.rounds}`)}</span><span className="text-amber-300">{u.phase === 'play' ? `⏱ ${secs(u.deadline)}s` : ''}</span></div>
      {u.phase === 'play' ? <>
        <div className="flex-1 flex flex-col items-center justify-center gap-1 text-center">
          {mine ? <div key={mine.seq} className="pop"><div className="cute text-4xl" style={{ color: mine.kind === 'croc' ? '#fca5a5' : '#fde047' }}>{mine.kind ? `${said} ${signed(mine.kind)}` : t('扑了个空', 'Missed')}</div>{mine.kind && <img src={ART(`sprites/${LOOK[mine.kind][0]}.webp`)} alt="" className="mx-auto mt-1" style={{ width: 120 }} />}</div>
            : <div className="opacity-85">{t('看着电视！左手移网，右手捞', 'Watch the TV – steer on the left, scoop on the right')}</div>}
        </div>
        <div className="flex items-stretch gap-2">
          <div onPointerDown={(e) => { try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* pointer already gone */ } move(e) }} onPointerMove={(e) => e.buttons && move(e)}
            className="relative flex-1 min-w-0 rounded-3xl touch-none overflow-hidden" style={{ height: 210, border: '3px solid #24292e', ...padPond }}>
            <span className="absolute rounded-full pointer-events-none" style={{ left: `${dot.x * 100}%`, top: `${dot.y * 100}%`, width: 44, height: 44, margin: -22, border: '4px solid #fde047', background: 'rgba(255,255,255,.25)' }} />
          </div>
          <button onPointerDown={scoop} disabled={wait} className="du-scoop self-end">{t('捞！', 'SCOOP')}</button>
        </div>
      </> : <div className="rounded-2xl bg-white/10 p-2 flex flex-col gap-1">
        <div className="cute text-2xl text-center">{u.phase === 'over' ? t('最终排名', 'Final standings') : t('本回合结束', 'Round over')}</div>
        {order.map((p) => <div key={p} className="flex items-center gap-2"><Avatar a={by[p]?.avatar} size={30} /><b className="flex-1 truncate">{by[p]?.name}</b><span className="text-sm opacity-80">{t(`${u.caught[p]} 只`, `${u.caught[p]} caught`)}</span><b className="w-12 text-right">{u.scores[p]}</b></div>)}
        {u.phase === 'reveal' && me.pid === pub.hostId && <button onClick={() => send({ a: 'next' })} className="btn bg-emerald-500 !py-2 mt-2">{t('下一回合', 'Next round')}</button>}
      </div>}
    </div>
  )
}

const { x: PX, y: PY, w: W, h: H } = E.POND
const COLORS = ['#f43f5e', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7', '#ec4899', '#14b8a6', '#eab308', '#6366f1', '#84cc16', '#f97316', '#06b6d4']
export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players)
  const live = useRef(u), ducks = useRef({}), nets = useRef({})
  live.current = u
  useEffect(() => { // ducks and nets move every frame without re-rendering
    let raf
    const loop = () => {
      raf = requestAnimationFrame(loop)
      const s = live.current, now = Date.now()
      for (const d of s.ducks) { const el = ducks.current[d.id]; if (!el) continue; const p = E.at(d, now); el.style.transform = `translate(${p.x * W}px, ${p.y * H}px)`; el.firstChild.style.transform = `translate(-50%, -50%) scaleX(${p.face})` } // the pictures face right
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
      if (e.kind === 'gold') { say(`${name(e.pid)}捞到金鸭！`, `${name(e.pid)} caught the golden duck!`, { priority: 1 }); sfx.chime(5) }
      else if (e.kind === 'croc') { say(`${name(e.pid)}捞到鳄鱼啦！`, `${name(e.pid)} netted a crocodile!`); sfx.bad() }
      else if (e.kind) sfx.pop()
    }
  }, [u.events, name])
  const color = (p) => COLORS[u.order.indexOf(p) % COLORS.length]
  const order = ranking(u)
  return (
    <>
      <div className="no-outline absolute flex items-center gap-1.5" style={{ left: 14, right: 14, top: 60, height: 38 }}>
        <div className="du-slip px-3 cute text-xl shrink-0">{t(`第 ${u.round}/${u.rounds} 回合`, `Round ${u.round}/${u.rounds}`)}{u.phase === 'play' && ` ⏱ ${secs(u.deadline)}`}</div>
        <div className="flex-1 min-w-0 flex justify-center gap-1.5">
          {order.map((p, i) => <div key={p} className="du-slip gap-1 pl-1 pr-2 min-w-0" style={{ borderColor: color(p), flex: '0 1 170px' }}>
            <Avatar a={by[p]?.avatar} size={28} />{i === 0 && u.scores[p] > 0 && <span>👑</span>}<b className="truncate flex-1 min-w-0">{by[p]?.name}</b><b className="cute text-xl">{u.scores[p]}</b>
          </div>)}
        </div>
      </div>
      <div className="absolute" style={{ left: PX, top: PY, width: W, height: H }}>
        {u.ducks.map((d) => { const [sprite, width] = LOOK[d.kind]; return (
          <div key={d.id} ref={(el) => { ducks.current[d.id] = el }} className="absolute left-0 top-0">
            <div className="absolute" style={{ width }}>
              <div className={`du-bob ${d.kind === 'gold' ? 'du-glow' : ''}`} style={{ animationDelay: `${-(d.id % 7) * 0.23}s` }}>
                {d.kind === 'croc' && <span className="du-danger" />}
                <span className="du-wake" />
                <img src={ART(`sprites/${sprite}.webp`)} alt="" draggable={false} style={{ width, display: 'block', position: 'relative' }} />
              </div>
            </div>
          </div>
        ) })}
        {u.order.map((p) => (
          <div key={p} ref={(el) => { nets.current[p] = el }} className="absolute left-0 top-0" style={{ transform: 'translate(-400px,-400px)' }}>
            <div className="absolute rounded-full" style={{ width: 2 * E.REACH * W, height: 2 * E.REACH * W, margin: -E.REACH * W, border: `5px dashed ${color(p)}`, background: 'rgba(255,255,255,.16)' }} />
            <div className="absolute flex items-center gap-1 rounded-full px-2 whitespace-nowrap" style={{ top: E.REACH * W - 12, left: -40, background: '#faf6ec', border: `3px solid ${color(p)}`, color: '#24292e' }}><Avatar a={by[p]?.avatar} size={24} /><b>{by[p]?.name}</b></div>
          </div>
        ))}
        {u.events.slice(-6).map((e) => (
          <div key={e.seq} className="absolute pointer-events-none" style={{ left: e.x * W, top: e.y * H }}>
            <img src={ART('sprites/du-splash.webp')} alt="" className="du-splash" />
            <img src={ART('sprites/du-net.webp')} alt="" className="du-dip" />
            {e.kind && <b className="du-score cute" style={{ color: e.kind === 'croc' ? '#e11d48' : color(e.pid) }}>{signed(e.kind)}</b>}
          </div>
        ))}
      </div>
      {u.phase !== 'play' && <div className="absolute inset-0 flex items-center justify-center bg-black/30"><div className="tvpanel px-12 py-6 text-center pop"><div className="cute text-5xl">{u.phase === 'over' ? `🏆 ${name(order[0])}` : t('本回合结束！', 'Round over!')}</div></div></div>}
    </>
  )
}
