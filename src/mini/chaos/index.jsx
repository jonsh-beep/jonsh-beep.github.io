import { Sprite } from '../../components/art/Art'
import { useEffect, useRef, useState } from 'react'
import * as E from './engine'
import { sfx } from '../../sfx'
import { byIdOf, Spectator, RulesBox, R } from '../ui'

export const id = 'chaos', icon = '🚀', zh = '疯狂控制台', en = 'Chaos Control', min = 2, max = 12
export { defaults } from './engine'
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv, resume = E.resume

export function Settings({ settings, set }) {
  return <div><div className="font-bold">难度 / Difficulty</div><div className="flex gap-2">{[['easy', '轻松 Easy'], ['normal', '普通 Normal'], ['hard', '疯狂 Hard']].map(([k, l]) => <button key={k} onClick={() => set({ speed: k })} className={`flex-1 rounded-xl py-2 font-black text-sm ${settings.speed === k ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{l}</button>)}</div></div>
}
export function Rules({ big }) {
  return <RulesBox big={big}>
    <R k="目标 Goal">全体合作！在飞船被陨石撞毁之前，完成足够多的指令让飞船跃迁！ / Everyone vs the game: complete enough commands to warp before the ship is destroyed!</R>
    <R k="指令 Command">你的手机顶部会出现一条指令，例如「把「加速马桶」打开」。但那个开关<b>在别人的手机上</b>！ / A command appears on your phone – but the switch is on SOMEONE ELSE'S phone!</R>
    <R k="大喊 Shout">大声喊出你的指令，同时听别人喊的，找到你面板上的开关去操作。谁操作都算数！ / Shout your command and listen for others'. Anyone flipping the right control completes it.</R>
    <R k="超时 Timeout">指令超时，飞船受损 💥。生命值归零就爆炸！ / A timed-out command damages the ship. 0 health = boom!</R>
  </RulesBox>
}

// painted picture that sits in a line of text
const Pic = ({ n, s = '1.4em' }) => <Sprite name={n} size={s} style={{ display: 'inline-block', verticalAlign: '-0.35em' }} />

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const [, tick] = useState(0)
  useEffect(() => { const i = setInterval(() => tick((x) => x + 1), 200); return () => clearInterval(i) }, [])
  const [shake, setShake] = useState(false)
  const lastText = useRef(null)
  const [flash, setFlash] = useState(null)
  useEffect(() => {
    if (m?.cmd && lastText.current && lastText.current !== m.cmd.text) { setFlash(u.hits); setTimeout(() => setFlash(null), 500) }
    lastText.current = m?.cmd?.text
  }, [m?.cmd?.text]) // eslint-disable-line
  if (!m) return <Spectator t={t} />
  if (u.phase === 'over') return <div className="flex-1 flex flex-col items-center justify-center gap-3 p-6 text-center"><Sprite name={u.winner ? 'cc-ship' : 'cc-boom'} size={160} /><div className="cute text-3xl text-amber-300">{u.winner ? t('跃迁成功！大家太棒了！', 'WARP SUCCESS! Great team!') : t('飞船爆炸了…', 'The ship exploded…')}</div></div>
  const cmd = m.cmd, frac = cmd ? Math.max(0, Math.min(1, (cmd.deadline - Date.now()) / cmd.dur)) : 0
  return (
    <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto">
      <div className="flex items-center gap-2 text-sm"><span><Pic n="cc-ship" s={30} /> {'❤️'.repeat(Math.max(0, u.health))}</span><span className="ml-auto font-black text-amber-300"><Pic n="cc-portal" s={26} /> {u.done}/{u.goal}</span></div>
      <div className={`rounded-3xl p-4 text-center border-4 ${frac < 0.3 ? 'border-rose-400 bg-rose-500/25 shake' : 'border-amber-300 bg-amber-300/15'}`}>
        <div className="text-xs opacity-70 mb-1">{t('你的指令（喊出来！）', 'Your command (shout it!)')}</div>
        <div className="cute text-3xl leading-snug">{cmd ? t(cmd.text, cmd.en || cmd.text) : '…'}</div>
        <div className="h-3 rounded-full bg-black/30 mt-3 overflow-hidden"><div className={`h-full ${frac < 0.3 ? 'bg-rose-400' : 'bg-amber-300'}`} style={{ width: frac * 100 + '%' }} /></div>
      </div>
      {u.shouts?.length > 0 && <div className="rounded-2xl bg-sky-400/20 px-3 py-1 text-sm font-black">{u.shouts.map((s) => <div key={s.pid}>📢 {byIdOf(pub.players)[s.pid]?.name}：{t(s.text, s.en)}</div>)}</div>}
      <div className="text-xs opacity-70 text-center">{t('你的控制面板（别人会喊指令给你）', 'Your panel – others will shout commands at you')}</div>
      <div className="grid grid-cols-2 gap-2">
        {m.controls.map((c) => (
          <div key={c.id} className="rounded-2xl bg-white/10 p-2 flex flex-col gap-1 items-stretch">
            <div className="cute text-sm text-center leading-tight min-h-[2.2em] flex items-center justify-center">{t(c.label, c.en || c.label)}</div>
            {c.type === 'button' && <button onClick={() => send({ a: 'ctl', id: c.id })} className="rounded-xl bg-rose-500 py-3 font-black active:scale-95">🔴 {t('按', 'PRESS')}</button>}
            {c.type === 'toggle' && <button onClick={() => send({ a: 'ctl', id: c.id, v: c.val ? 0 : 1 })} className={`rounded-xl py-3 font-black ${c.val ? 'bg-emerald-500' : 'bg-slate-600'}`}>{c.val ? '🟢 ON' : '⚫ OFF'}</button>}
            {c.type === 'slider' && <div className="flex gap-1">{[0, 1, 2, 3, 4].map((i) => <button key={i} onClick={() => send({ a: 'ctl', id: c.id, v: i })} className={`flex-1 rounded-lg py-3 font-black text-sm ${c.val === i ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{i + 1}</button>)}</div>}
          </div>))}
      </div>
    </div>
  )
}

const CSS = `
@keyframes cc-fly { from { transform: translateX(0) } to { transform: translateX(-1400px) } }
@keyframes cc-spin { to { transform: rotate(360deg) } }
@keyframes cc-star { from { transform: translateX(0) } to { transform: translateX(-1300px) } }
@keyframes cc-hit { 0% { transform: translate(0,0) scale(1) } 100% { transform: translate(var(--dx), var(--dy)) scale(1.3) } }
@keyframes cc-laser { 0% { opacity: 0; transform: scaleX(0) } 20% { opacity: 1 } 100% { opacity: 0; transform: scaleX(1) } }
@keyframes cc-boom { 0% { transform: scale(.2); opacity: 1 } 100% { transform: scale(2.2); opacity: 0 } }
@keyframes cc-bump { 0% { transform: translateY(0) rotate(0) } 30% { transform: translateY(-28px) rotate(-12deg) } 100% { transform: translateY(0) rotate(0) } }
@keyframes cc-recoil { 0% { transform: translateX(0) } 25% { transform: translateX(-40px) rotate(14deg) } 100% { transform: translateX(0) rotate(0) } }
`
const METEORS = [[40, 1150, 9], [150, 1400, 12], [230, 1700, 15], [90, 2000, 11], [270, 2300, 14]] // top, start-left, seconds

export function TV({ v, t, name }) {
  const u = v.mg
  const [fx, setFx] = useState([]) // transient effects
  const [bump, setBump] = useState(0)
  const [recoil, setRecoil] = useState(0)
  const prev = useRef({ hits: 0, oks: 0 })
  const id = useRef(0)
  const pct = Math.min(1, u.done / u.goal)
  const shipX = 60 + pct * 820
  const add = (e, ms) => { const k = ++id.current; setFx((f) => [...f, { ...e, k }]); setTimeout(() => setFx((f) => f.filter((x) => x.k !== k)), ms) }
  useEffect(() => {
    if (u.hits > prev.current.hits) { // a meteor slams into the ship
      setRecoil((b) => b + 1)
      add({ t: 'hit', top: 60 + Math.random() * 200 }, 900)
    } else if (u.oks > prev.current.oks) { // laser shoots a meteor, ship jumps forward
      setBump((b) => b + 1)
      const top = 30 + Math.random() * 260, left = shipX + 260 + Math.random() * 260
      add({ t: 'laser', top, left }, 900)
    }
    prev.current = { hits: u.hits, oks: u.oks }
  }, [u.hits, u.oks]) // eslint-disable-line
  useEffect(() => { // low-hull alarm
    if (u.phase !== 'play' || u.health > 3) return
    const i = setInterval(() => sfx.tick(), 600)
    return () => clearInterval(i)
  }, [u.phase, u.health <= 3]) // eslint-disable-line
  const over = u.phase === 'over'
  return <>
    <style>{CSS}</style>
    <div className="absolute cute text-4xl" style={{ left: 40, top: 66 }}><Pic n="cc-ship" s={56} /> {t('疯狂控制台', 'Chaos Control')}</div>
    <div className="absolute rounded-[2rem] overflow-hidden border-4 border-white/30" style={{ left: 40, top: 130, width: 1200, height: 360, background: 'linear-gradient(180deg,#0b0b3a,#241a63)' }}>
      {Array.from({ length: 22 }).map((_, i) => <div key={i} className="absolute" style={{ left: (i * 97) % 1250, top: (i * 53) % 340, fontSize: 5 + (i % 3) * 3, opacity: 0.6, animation: `cc-star ${6 + (i % 4) * 3}s linear infinite` }}>✦</div>)}
      {!over && METEORS.map(([top, left, secs], i) => <div key={i} className="absolute" style={{ top, left, animation: `cc-fly ${secs}s linear infinite`, animationDelay: -i * 3 + 's' }}><Sprite name="cc-meteor" size={84} /></div>)}
      <div className="absolute" style={{ right: 6, top: 80, opacity: over && u.winner ? 1 : 0.85, animation: 'cc-spin 9s linear infinite' }}><Sprite name="cc-portal" size={200} /></div>
      <div className="absolute" style={{ left: shipX, top: 110, transition: 'left 1.1s cubic-bezier(.3,1.4,.5,1)' }}>
        <div key={'r' + recoil} style={{ animation: recoil ? 'cc-recoil .6s' : undefined }}>
          <div key={'b' + bump} style={{ animation: bump ? 'cc-bump .5s' : undefined }}>
            <Sprite name="cc-ship" size={180} style={{ transform: over && !u.winner ? 'rotate(65deg) translateY(30px)' : 'none', filter: over && !u.winner ? 'grayscale(.8) brightness(.7)' : 'none', transition: 'transform 1s, filter 1s' }} />
            {over && !u.winner && <div className="absolute pop" style={{ left: 10, top: 10 }}><Sprite name="cc-boom" size={160} /></div>}
          </div>
        </div>
      </div>
      {fx.map((e) => e.t === 'laser'
        ? <div key={e.k}><div className="absolute h-2 rounded-full bg-amber-300" style={{ left: shipX + 130, top: 175, width: Math.max(40, e.left - shipX - 130), transformOrigin: 'left', animation: 'cc-laser .5s ease-out forwards', boxShadow: '0 0 18px #ffd166' }} />
          <div className="absolute" style={{ left: e.left, top: e.top, animation: 'cc-boom .8s ease-out forwards' }}><Sprite name="cc-boom" size={90} /></div></div>
        : <div key={e.k} className="absolute" style={{ left: 1100, top: e.top, '--dx': (shipX + 60 - 1100) + 'px', '--dy': (175 - e.top) + 'px', animation: 'cc-hit .7s ease-in forwards' }}><Sprite name="cc-meteor" size={90} /></div>)}
      {fx.filter((e) => e.t === 'hit').map((e) => <div key={'x' + e.k} className="absolute" style={{ left: shipX + 30, top: 110, animation: 'cc-boom .9s .6s ease-out forwards', opacity: 0 }}><Sprite name="cc-boom" size={120} /></div>)}
    </div>
    <div className="absolute" style={{ left: 40, width: 1200, top: 520 }}>
      <div className="flex items-center gap-3 mb-3"><span className="cute text-3xl w-48">🛡️ {t('船体', 'Hull')}</span><div className="flex-1 h-9 rounded-full bg-black/30 overflow-hidden border-2 border-white/30"><div className={`h-full ${u.health <= 3 ? 'bg-rose-500' : 'bg-emerald-400'} transition-all`} style={{ width: u.health * 10 + '%' }} /></div><span className="cute text-3xl w-16">{u.health}</span></div>
      <div className="flex items-center gap-3"><span className="cute text-3xl w-48"><Pic n="cc-portal" s={38} /> {t('跃迁', 'Warp')}</span><div className="flex-1 h-9 rounded-full bg-black/30 overflow-hidden border-2 border-white/30"><div className="h-full bg-sky-400 transition-all" style={{ width: pct * 100 + '%' }} /></div><span className="cute text-3xl w-16">{u.done}/{u.goal}</span></div>
    </div>
    {!over && u.shouts?.length > 0 && <div className="absolute flex flex-wrap justify-center gap-2" style={{ left: 40, width: 1200, top: 72, paddingLeft: 330 }}>{u.shouts.slice(0, 4).map((s) => <span key={s.pid} className="rounded-full bg-sky-500/80 px-3 py-0.5 text-lg font-black">📢 {name(s.pid)}：{t(s.text, s.en)}</span>)}</div>}
    <div className="absolute text-center cute text-3xl text-amber-300" style={{ left: 40, width: 1200, top: 650 }}>{over ? (u.winner ? t('🎉 跃迁成功！', '🎉 WARP SUCCESS!') : t('💥 飞船爆炸了！', '💥 Ship destroyed!')) : t('大声喊出你的指令！开关在别人手机上！', 'SHOUT your commands! The switches are on other phones!')}</div>
  </>
}
