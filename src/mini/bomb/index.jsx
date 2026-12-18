import { useEffect, useRef, useState } from 'react'
import * as E from './engine'
import { secs, byIdOf, Spectator, RulesBox, R } from '../ui'

export const id = 'bomb', icon = '💣', zh = '拆炸弹', en = 'Defuse the Bomb', min = 3, max = 8
export { defaults } from './engine'
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv

const COL = { red: '#ef4444', blue: '#3b82f6', yellow: '#facc15', white: '#f1f5f9', black: '#1f2937' }
const clock = (ms) => { const s = Math.ceil(ms / 1000); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` }

export function Settings({ settings, set }) {
  return <div className="flex flex-col gap-1"><div className="font-bold">倒计时 / Seconds</div><div className="flex gap-2">{[90, 150, 210].map((n) => <button key={n} onClick={() => set({ seconds: n })} className={`flex-1 rounded-xl py-2 font-black ${settings.seconds === n ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{n}s</button>)}</div>
    <div className="font-bold mt-1">回合 / Rounds</div><div className="flex gap-2">{[0, 2, 3, 5].map((n) => <button key={n} onClick={() => set({ rounds: n })} className={`flex-1 rounded-xl py-2 font-black text-sm ${settings.rounds === n ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{n === 0 ? '每人最多一次' : n}</button>)}</div></div>
}
export function Rules({ big }) {
  return <RulesBox big={big}>
    <R k="分工 Roles">每回合轮流一位「拆弹员」：只有他的手机能看到炸弹。其他人是「专家」，每人手里有<b>不同</b>的说明书页面（每回合随机重新生成）。 / Each round one Defuser sees the bomb; everyone else is an Expert holding a DIFFERENT page of a freshly generated manual.</R>
    <R k="沟通 Talk">拆弹员大声描述看到的东西（别给人看手机！），专家翻自己的页面找对应规则，互相喊出来。 / The Defuser describes the bomb out loud (no screen peeking!), experts look up the matching rule and shout it back.</R>
    <R k="三个模块 3 Modules">✂️ 剪线、🔴 按钮（点按或按住到某个秒数松手）、🔣 密码键（按正确顺序）。模块顺序每回合都不同。 / Wires, a Button (tap or hold-and-release on a certain second), and Symbols (press in order).</R>
    <R k="时间 Clock">剪错/按错：<b>倒计时加速</b>并扣 5 秒！拆对一步：时间暂停 4 秒。拆完 3 个模块炸弹就停了；时间到就 💥！偶尔会有烟雾弹遮住拆弹员的屏幕 💨。 / Mistakes speed up the clock and cost 5s. Each solved module freezes it for 4s. Beware smoke bombs!</R>
  </RulesBox>
}

const Bomb = ({ children }) => <div className="rounded-3xl bg-slate-800 border-4 border-slate-500 p-3">{children}</div>

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const [, tick] = useState(0)
  useEffect(() => { const i = setInterval(() => tick((x) => x + 1), 300); return () => clearInterval(i) }, [])
  const [held, setHeld] = useState(false)
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players), d = by[u.defuser]
  const stageType = u.types[Math.min(u.stage, u.total - 1)]
  const head = <div className="flex items-center text-sm gap-2"><span className="font-black text-xl">💣 {clock(u.rem)}</span><span className="text-rose-300">{'❌'.repeat(u.strikes)}{u.speed > 1 && ` ⏩×${u.speed}`}</span><span className="ml-auto opacity-80">{t('模块', 'Module')} {Math.min(u.stage + 1, u.total)}/{u.total}</span></div>
  if (u.phase === 'brief') return (
    <div className="flex-1 flex flex-col p-4 gap-3 items-center justify-center text-center">
      <div className="cute text-2xl">💣 {t('第', 'Round ')}{u.round + 1}/{u.rounds}</div>
      <div className="text-6xl bob">{m.role === 'defuser' ? '🧑‍🔧' : '📖'}</div>
      <div className="cute text-3xl text-amber-300">{m.role === 'defuser' ? t('你是拆弹员！', 'You are the DEFUSER!') : t('你是专家！', 'You are an EXPERT!')}</div>
      <div className="opacity-90">{m.role === 'defuser' ? t('描述你看到的一切，听专家指挥。别让别人看你的屏幕！', "Describe what you see and listen to the experts. Don't show your screen!") : <>{t('拆弹员', 'Defuser')}：{d?.avatar} {d?.name}<br />{t('准备好你的说明书页面…', 'Get your manual page ready…')}</>}</div>
      <div className="text-2xl font-black text-amber-300">⏱ {secs(u.deadline)}</div>
    </div>)
  if (u.phase === 'result' || u.phase === 'over') return <div className="flex-1 flex flex-col items-center justify-center gap-3 p-6 text-center"><div className="text-7xl pop">{u.outcome === 'defused' ? '🎉' : '💥'}</div><div className="cute text-3xl text-amber-300">{u.outcome === 'defused' ? t('拆除成功！', 'DEFUSED!') : t('炸弹爆炸了…', 'BOOM!')}</div><div className="opacity-80">{t('成功', 'Defused')} {u.defused}/{u.history.length}</div></div>
  if (m.role === 'defuser') {
    const v = m.view
    return (
      <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto relative">
        {head}
        <div className="text-center cute text-lg text-amber-300">{t('大声描述你看到的！', 'Describe it out loud!')}</div>
        {v?.type === 'wires' && <Bomb><div className="flex flex-col gap-3 py-2">{v.wires.map((c, i) => <button key={i} disabled={v.cut.includes(i)} onClick={() => send({ a: 'cut', i })} className="flex items-center gap-2"><span className="w-6 text-sm opacity-70">{i + 1}</span><span className="flex-1 h-5 rounded-full" style={{ background: v.cut.includes(i) ? 'repeating-linear-gradient(90deg,#334155 0 10px,transparent 10px 20px)' : COL[c], boxShadow: '0 0 0 2px #0006' }} /><span>{v.cut.includes(i) ? '✂️' : '👆'}</span></button>)}</div></Bomb>}
        {v?.type === 'button' && <Bomb><div className="flex flex-col items-center gap-3 py-4">
          <button onPointerDown={(e) => { e.preventDefault(); setHeld(true); send({ a: 'press' }) }} onPointerUp={() => { setHeld(false); send({ a: 'release' }) }} onPointerLeave={() => held && (setHeld(false), send({ a: 'release' }))} onContextMenu={(e) => e.preventDefault()} className={`w-44 h-44 rounded-full cute text-4xl border-8 border-black/30 touch-none ${held ? 'scale-95' : ''}`} style={{ background: COL[v.color], color: v.color === 'white' || v.color === 'yellow' ? '#222' : '#fff', boxShadow: '0 8px 0 #0006' }}>{v.label}</button>
          <div className="text-xs opacity-70">{t('点一下，或按住再松手', 'Tap, or hold then release')}</div></div></Bomb>}
        {v?.type === 'symbols' && <Bomb><div className="grid grid-cols-2 gap-3">{v.show.map((s, i) => <button key={i} disabled={v.done.includes(i)} onClick={() => send({ a: 'sym', i })} className={`h-24 rounded-2xl text-6xl ${v.done.includes(i) ? 'bg-emerald-500/40' : 'bg-slate-600'}`}>{s}{v.done.includes(i) && <span className="text-2xl">✅</span>}</button>)}</div></Bomb>}
        {u.smoke && <div className="absolute inset-0 rounded-3xl flex items-center justify-center text-center cute text-3xl" style={{ background: 'rgba(120,120,130,.97)', backdropFilter: 'blur(12px)' }}>💨 {t('烟雾弹！看不见了…', 'SMOKE BOMB! Can’t see…')}</div>}
      </div>)
  }
  // expert
  return (
    <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto">
      {head}
      <div className="text-center text-sm">{t('拆弹员', 'Defuser')}：{d?.avatar} {d?.name} · {t('当前模块', 'Now')}：<b className="text-amber-300">{stageType ? E.SEC_NAME[stageType] : '?'}</b></div>
      <div className="text-xs opacity-70 text-center">{t('这是你独有的说明书页面，念给大家听！', 'This is YOUR page of the manual – read it out!')}</div>
      {['wires', 'button', 'symbols'].map((sec) => { const lines = m.page.filter((l) => l.sec === sec); if (!lines.length) return null; return <div key={sec} className={`rounded-2xl p-3 border-2 ${stageType === sec ? 'bg-amber-300/15 border-amber-300' : 'bg-white/10 border-transparent opacity-80'}`}><div className="cute text-lg mb-1">{E.SEC_NAME[sec]}</div>{lines.map((l, i) => <div key={i} className="text-base leading-snug py-0.5">{l.text}</div>)}</div> })}
      {m.page.length === 0 && <div className="opacity-60 text-center">{t('你没有说明页，多听少说！', 'No pages for you – listen up!')}</div>}
      <div className="text-xs opacity-60 text-center">{t('颜色：红/蓝/黄/白/黑 · 秒数指电视倒计时「秒」的个位数', 'The second digit is the last digit of the TV clock seconds')}</div>
    </div>)
}

export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players)
  const [shakeKey, setShakeKey] = useState(0)
  const prev = useRef({ s: 0, st: 0, phase: '' })
  const play = (n) => import('../../sfx').then((m) => m.sfx[n]()).catch(() => {})
  useEffect(() => {
    if (u.strikes > prev.current.s) { setShakeKey((k) => k + 1); play('boom') }
    else if (u.stage > prev.current.st && u.phase === 'play') play('win')
    if (u.phase !== prev.current.phase) { if (u.phase === 'result') play(u.outcome === 'defused' ? 'win' : 'boom') }
    prev.current = { s: u.strikes, st: u.stage, phase: u.phase }
  }, [u.strikes, u.stage, u.phase]) // eslint-disable-line
  useEffect(() => { // ticking: faster when the clock speeds up, silent while frozen
    if (u.phase !== 'play' || u.frozen) return
    const i = setInterval(() => play('check'), 1000 / u.speed)
    return () => clearInterval(i)
  }, [u.phase, u.frozen, u.speed]) // eslint-disable-line
  const urgent = u.rem < 20000, boom = u.outcome === 'boom', done = u.outcome === 'defused'
  return <>
    <div className="absolute cute text-3xl" style={{ left: 40, top: 66 }}>💣 {t('第', 'Round ')}{u.round + 1}/{u.rounds}{t('回合', '')} · {t('拆弹员', 'Defuser')} {by[u.defuser]?.avatar}{u.defuser && name(u.defuser)}</div>
    <div key={shakeKey} className={`absolute rounded-[2.5rem] border-8 text-center ${shakeKey ? 'shake' : ''} ${boom ? 'bg-rose-700/70 border-rose-300' : done ? 'bg-emerald-600/40 border-emerald-300' : urgent ? 'bg-rose-900/60 border-rose-400' : 'bg-slate-900/70 border-slate-500'}`} style={{ left: 40, top: 130, width: 860, height: 440 }}>
      <div className="text-[110px] leading-none mt-3">{boom ? '💥' : done ? '🛡️' : '💣'}</div>
      <div className={`cute leading-none mt-1 ${boom ? 'text-rose-200' : done ? 'text-emerald-300' : urgent ? 'text-rose-300' : 'text-emerald-300'}`} style={{ fontSize: 150, fontFamily: 'monospace', fontWeight: 900, textShadow: '0 0 24px currentColor', animation: !boom && !done && urgent ? 'floaty .5s ease-in-out infinite' : undefined }}>{clock(u.rem)}</div>
      <div className="cute text-3xl mt-2">{u.phase === 'brief' ? <span className="text-amber-300">{t('准备！拆弹员拿稳手机…', 'Get ready…')} {secs(u.deadline)}</span> : boom ? <span className="text-rose-200">💥 {t('爆炸了！', 'BOOM!')}</span> : done ? <span className="text-emerald-200">🎉 {t('拆除成功！炸弹停止了', 'DEFUSED! Bomb stopped')}</span> : u.frozen ? <span className="text-sky-300">❄️ {t('时间暂停！', 'Clock frozen!')}</span> : u.smoke ? <span className="text-slate-200">💨 {t('烟雾弹！拆弹员看不见了', 'Smoke bomb!')}</span> : u.speed > 1 ? <span className="text-rose-300">⏩ {t('时间加速', 'Clock speed')} ×{u.speed}</span> : <span className="opacity-70">{t('专家们：大声指挥！', 'Experts: shout the instructions!')}</span>}</div>
    </div>
    <div className="absolute flex gap-4 justify-center" style={{ left: 40, width: 860, top: 590 }}>
      {Array.from({ length: u.total }).map((_, i) => <div key={i} className={`rounded-2xl px-5 py-3 cute text-2xl border-4 ${i < u.stage || done ? 'bg-emerald-500/40 border-emerald-300' : i === u.stage && u.phase === 'play' ? 'bg-amber-300/25 border-amber-300 bob' : 'bg-white/10 border-white/20'}`}>{u.types[i] ? E.SEC_NAME[u.types[i]] : '❓'}{(i < u.stage || done) && ' ✅'}</div>)}
      <div className="rounded-2xl px-5 py-3 cute text-2xl bg-rose-500/20 border-4 border-rose-400/50">{'❌'.repeat(u.strikes) || '✔'} </div>
    </div>
    <div className="absolute rounded-[2rem] p-4 overflow-hidden" style={{ left: 930, top: 64, width: 335, bottom: 20, background: 'rgba(255,255,255,.16)', border: '2px solid rgba(255,255,255,.2)' }}>
      <div className="cute text-2xl mb-2">💣 {t('战绩', 'Record')}</div>
      <div className="text-xl mb-3">{t('拆除', 'Defused')} <b className="text-emerald-300">{u.defused}</b> / {u.rounds}</div>
      {u.history.map((h, i) => <div key={i} className="text-lg">{h.outcome === 'defused' ? '✅' : '💥'} {by[h.defuser]?.avatar}{name(h.defuser)} {h.outcome === 'defused' && <span className="opacity-70 text-sm">({h.left}s)</span>}</div>)}
      <div className="mt-4 text-sm opacity-80 leading-relaxed">{t('规则：专家各有不同的说明书页，必须互相沟通。出错会加速倒计时！', 'Each expert has a different manual page. Mistakes speed up the clock!')}</div>
    </div>
  </>
}
