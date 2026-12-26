import { useEffect, useRef, useState, lazy, Suspense, Component } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import * as E from './engine'
import { sfx, haptic } from '../../utils/soundEngine'
import { Avatar } from '../../components/art/Avatars'
import CutIn from '../../components/ui/CutIn'
import { fx } from '../../components/ui/ParticleOverlay'
import { BombArt, WireRow, SegClock } from './art'
import { secs, byIdOf, Spectator, RulesBox, R } from '../ui'

export const id = 'bomb', icon = '💣', zh = '拆炸弹', en = 'Defuse the Bomb', min = 3, max = 8
export { defaults } from './engine'
export const ownSound = true
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv, resume = E.resume

const COL = { red: '#ef4444', blue: '#3b82f6', yellow: '#facc15', white: '#f1f5f9', black: '#1f2937' }
const clock = (ms) => { const s = Math.ceil(ms / 1000); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` }

export function Settings({ settings, set }) {
  return <div className="flex flex-col gap-1"><div className="font-bold">倒计时 / Seconds</div><div className="flex gap-2">{[90, 150, 210].map((n) => <button key={n} onClick={() => set({ seconds: n })} className={`flex-1 rounded-xl py-2 font-black ${settings.seconds === n ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{n}s</button>)}</div>
    <div className="font-bold mt-1">回合 / Rounds</div><div className="flex gap-2">{[0, 2, 3, 5].map((n) => <button key={n} onClick={() => set({ rounds: n })} className={`flex-1 rounded-xl py-2 font-black text-sm ${settings.rounds === n ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{n === 0 ? '每人最多一次 / Once each' : n}</button>)}</div></div>
}
export function Rules({ big }) {
  return <RulesBox big={big}>
    <R k="分工 Roles">每回合轮流一位「拆弹员」：只有他的手机能看到炸弹。其他人是「专家」，每人手里有<b>不同</b>的说明书页面（每回合随机重新生成）。 / Each round one Defuser sees the bomb; everyone else is an Expert holding a DIFFERENT page of a freshly generated manual.</R>
    <R k="沟通 Talk">拆弹员大声描述看到的东西（别给人看手机！），专家翻自己的页面找对应规则，互相喊出来。 / The Defuser describes the bomb out loud (no screen peeking!), experts look up the matching rule and shout it back.</R>
    <R k="三个模块 3 Modules">✂️ 剪线、🔴 按钮（点按或按住到某个秒数松手）、🔣 密码键（按正确顺序）。模块顺序每回合都不同。 / Wires, a Button (tap or hold-and-release on a certain second), and Symbols (press in order).</R>
    <R k="时间 Clock">剪错/按错：<b>倒计时加速</b>并扣 5 秒！拆完一个模块：时间暂停 4 秒。拆完 3 个模块炸弹就停了；时间到就 💥！拖到后半程会来一次烟雾弹，遮住拆弹员的屏幕 💨。 / Mistakes speed up the clock and cost 5s. Each solved module freezes it for 4s. Late in a round a smoke bomb blinds the defuser.</R>
  </RulesBox>
}

const Bomb3D = typeof document !== 'undefined' ? lazy(() => import('./Bomb3D.jsx')) : null
class Boundary extends Component { state = { e: false }; static getDerivedStateFromError() { return { e: true } } render() { return this.state.e ? this.props.fallback : this.props.children } }
const ModIcon = ({ type, size = 34 }) => <svg viewBox="0 0 40 40" width={size} height={size}>{type === 'wires' ? <><path d="M4 10 Q20 2 36 10" stroke="#ef4444" strokeWidth="5" fill="none" strokeLinecap="round" /><path d="M4 21 Q20 29 36 21" stroke="#3b82f6" strokeWidth="5" fill="none" strokeLinecap="round" /><path d="M4 32 Q20 24 36 32" stroke="#facc15" strokeWidth="5" fill="none" strokeLinecap="round" /></> : type === 'button' ? <><circle cx="20" cy="22" r="15" fill="#7f1d1d" /><circle cx="20" cy="18" r="15" fill="#ef4444" stroke="#2b1450" strokeWidth="2.5" /><ellipse cx="14" cy="11" rx="5" ry="3" fill="#fff" opacity=".5" /></> : type === 'symbols' ? <>{[[5, 5], [22, 5], [5, 22], [22, 22]].map(([x, y], i) => <rect key={i} x={x} y={y} width="13" height="13" rx="3" fill={['#a78bfa', '#38bdf8', '#34d399', '#fbbf24'][i]} stroke="#2b1450" strokeWidth="2" />)}</> : <text x="20" y="30" textAnchor="middle" fontSize="28" fontWeight="900" fill="#fff">?</text>}</svg>

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const [held, setHeld] = useState(false)
  const prev = useRef({ s: u?.strikes || 0, st: u?.stage || 0 })
  useEffect(() => {
    if (!u) return
    if (u.strikes > prev.current.s) haptic([250, 60, 250])
    else if (u.stage > prev.current.st) haptic([40, 30, 40])
    prev.current = { s: u.strikes, st: u.stage }
  }, [u?.strikes, u?.stage]) // eslint-disable-line
  const [, tick] = useState(0)
  useEffect(() => { const i = setInterval(() => tick((x) => x + 1), 300); return () => clearInterval(i) }, [])
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players), d = by[u.defuser], danger = u.rem < 20000
  const stageType = u.types[Math.min(u.stage, u.total - 1)]
  const head = (
    <div className="flex items-center gap-2 rounded-2xl px-3 py-1.5" style={{ background: '#0b0d14', border: '3px solid #475569' }}>
      <SegClock text={clock(u.rem)} color={danger ? '#ff2d2d' : '#ff6b3b'} width={96} />
      <span className="text-sm">{Array.from({ length: 3 }).map((_, i) => <span key={i} style={{ color: i < u.strikes ? '#ef4444' : '#475569' }}>●</span>)}{u.speed > 1 && <b className="text-rose-300 ml-1">×{u.speed}</b>}</span>
      <span className="ml-auto text-sm opacity-90">{Math.min(u.stage + 1, u.total)}/{u.total}</span>
    </div>)
  if (u.phase === 'brief') return (
    <div className="flex-1 flex flex-col p-4 gap-3 items-center justify-center text-center">
      <div className="cute text-2xl">{t('第', 'Round ')}{u.round + 1}/{u.rounds}</div>
      <motion.div initial={{ scale: 0, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 14 }}>{m.role === 'defuser' ? <BombArt clock="00:00" state="run" size={170} /> : <svg viewBox="0 0 80 90" width="110"><rect x="8" y="6" width="64" height="78" rx="6" fill="#fdf6e3" stroke="#2b1450" strokeWidth="4" /><path d="M20 24 H60 M20 38 H60 M20 52 H48" stroke="#a16207" strokeWidth="5" strokeLinecap="round" /><circle cx="14" cy="14" r="3" fill="#2b1450" /><circle cx="14" cy="40" r="3" fill="#2b1450" /><circle cx="14" cy="66" r="3" fill="#2b1450" /></svg>}</motion.div>
      <div className="cute text-3xl text-amber-300 neon-text">{m.role === 'defuser' ? t('你是拆弹员！', 'You are the DEFUSER!') : t('你是专家！', 'You are an EXPERT!')}</div>
      <div className="opacity-90 flex items-center gap-2 justify-center flex-wrap">{m.role === 'defuser' ? t('描述你看到的一切，听专家指挥。别让别人看你的屏幕！', "Describe what you see and listen to the experts. Don't show your screen!") : <><Avatar a={d?.avatar} size={34} /> {d?.name} {t('是拆弹员 · 准备好你的说明书', 'is the defuser · ready your manual')}</>}</div>
      <div className="text-2xl font-black text-amber-300">⏱ {secs(u.deadline)}</div>
    </div>)
  if (u.phase === 'result' || u.phase === 'over') return <div className="flex-1 flex flex-col items-center justify-center gap-3 p-6 text-center"><motion.div initial={{ scale: 0.2 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 400, damping: 12 }}><BombArt clock={clock(u.rem)} state={u.outcome === 'defused' ? 'defused' : 'run'} size={200} /></motion.div><div className="cute text-3xl" style={{ color: u.outcome === 'defused' ? '#86efac' : '#fca5a5' }}>{u.outcome === 'defused' ? t('拆除成功！', 'DEFUSED!') : t('炸弹爆炸了…', 'BOOM!')}</div><div className="opacity-80">{t('成功', 'Defused')} {u.defused}/{u.history.length}</div></div>
  if (m.role === 'defuser') {
    const v = m.view
    return (
      <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto relative">
        {head}
        <div className="text-center cute text-lg text-amber-300">{t('大声描述你看到的！', 'Describe it out loud!')}</div>
        {v?.type === 'wires' && <div className="rounded-3xl p-2" style={{ background: 'linear-gradient(160deg,#334155,#1e293b)', border: '4px solid #64748b', boxShadow: 'inset 0 4px 12px rgba(0,0,0,.5)' }}><svg viewBox="0 0 280 290" className="w-full">{v.wires.map((c, i) => <WireRow key={i} y={30 + i * 58} color={COL[c]} cut={v.cut.includes(i)} label={i + 1} onTap={() => { sfx.click(); haptic(25); send({ a: 'cut', i }) }} />)}</svg></div>}
        {v?.type === 'button' && <div className="rounded-3xl p-4 flex flex-col items-center gap-3" style={{ background: 'linear-gradient(160deg,#334155,#1e293b)', border: '4px solid #64748b' }}>
          <div className="relative" style={{ width: 210, height: 210 }}>
            <svg viewBox="0 0 210 210" className="absolute inset-0 pointer-events-none"><circle cx="105" cy="105" r="100" fill="#0b0d14" stroke="#475569" strokeWidth="6" />{held && <circle cx="105" cy="105" r="96" fill="none" stroke="#facc15" strokeWidth="7" strokeLinecap="round" strokeDasharray="603" strokeDashoffset="603" transform="rotate(-90 105 105)"><animate attributeName="stroke-dashoffset" from="603" to="0" dur="0.7s" fill="freeze" /></circle>}</svg>
            <button onPointerDown={(e) => { e.preventDefault(); setHeld(true); sfx.click(); haptic(20); send({ a: 'press' }) }} onPointerUp={() => { setHeld(false); send({ a: 'release' }) }} onPointerLeave={() => held && (setHeld(false), send({ a: 'release' }))} onContextMenu={(e) => e.preventDefault()} className="absolute touch-none cute text-4xl" style={{ inset: 18, borderRadius: '50%', color: v.color === 'white' || v.color === 'yellow' ? '#222' : '#fff', background: `radial-gradient(circle at 35% 28%, #fff8, ${COL[v.color]} 42%, #0006 130%)`, border: '4px solid rgba(0,0,0,.35)', boxShadow: held ? '0 3px 0 #0008, inset 0 6px 14px #0006' : '0 12px 0 #0008, 0 18px 22px #0006, inset 0 4px 8px #fff5', transform: held ? 'translateY(9px)' : 'none', transition: 'transform .08s, box-shadow .08s' }}><span style={{ fontSize: t(1, 0.62) + 'em' }}>{t(v.label, E.LABEL_EN[v.label])}</span></button>
          </div><div className="text-xs opacity-70">{t('点一下，或按住再松手', 'Tap, or hold then release')}</div></div>}
        {v?.type === 'symbols' && <div className="rounded-3xl p-3 grid grid-cols-2 gap-3" style={{ background: 'linear-gradient(160deg,#334155,#1e293b)', border: '4px solid #64748b' }}>{v.show.map((sy, i) => { const done = v.done.includes(i); return <button key={i} disabled={done} onClick={() => { sfx.click(); haptic(25); send({ a: 'sym', i }) }} className="h-24 text-6xl rounded-2xl flex items-center justify-center relative" style={{ background: done ? 'linear-gradient(#4ade80,#16a34a)' : 'linear-gradient(#64748b,#334155)', borderBottom: done ? '2px solid #14532d' : '8px solid #0f172a', boxShadow: '0 8px 14px #0005, inset 0 3px 0 #fff5', transform: done ? 'translateY(6px)' : 'none', transition: 'all .1s' }}>{sy}{done && <span className="absolute top-1 right-2 text-2xl">✓</span>}</button> })}</div>}
        <AnimatePresence>{u.smoke && <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 rounded-3xl flex items-center justify-center text-center cute text-3xl" style={{ background: 'radial-gradient(circle, rgba(150,150,160,.98), rgba(90,90,100,.98))', backdropFilter: 'blur(14px)' }}>{t('烟雾弹！看不见了…', 'SMOKE BOMB! Can’t see…')}</motion.div>}</AnimatePresence>
      </div>)
  }
  return (
    <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto">
      {head}
      <div className="text-center text-sm flex items-center justify-center gap-2"><Avatar a={d?.avatar} size={28} /> {d?.name} · {t('当前模块', 'Now')}：<b className="text-amber-300">{stageType ? t(E.SEC_NAME[stageType], E.SEC_EN[stageType]) : '?'}</b></div>
      <div className="rounded-xl text-[#3b2a14] p-3 flex flex-col gap-2 relative" style={{ background: 'linear-gradient(#fdf6e3,#f3e7c3)', border: '3px solid #2b1450', boxShadow: '0 6px 0 rgba(0,0,0,.3)', paddingLeft: 28 }}>
        <div className="absolute left-2 top-3 bottom-3 flex flex-col justify-around">{Array.from({ length: 6 }).map((_, i) => <span key={i} className="block w-3 h-3 rounded-full" style={{ background: '#2b1450' }} />)}</div>
        <div className="text-center font-black text-sm opacity-70">{t('📖 你独有的说明书页 · 念给大家听', '📖 YOUR page of the manual · read it out')}</div>
        {['wires', 'button', 'symbols'].map((sec) => { const lines = m.page.filter((l) => l.sec === sec); if (!lines.length) return null; const now = stageType === sec; return <motion.div key={sec} animate={{ scale: now ? 1.02 : 1 }} className="rounded-lg p-2" style={{ background: now ? '#fde68a' : 'rgba(0,0,0,.05)', border: now ? '3px solid #d97706' : '2px dashed rgba(0,0,0,.2)', boxShadow: now ? '0 0 14px rgba(245,158,11,.8)' : 'none' }}><div className="flex items-center gap-2 cute text-lg mb-1"><ModIcon type={sec} size={26} />{t(E.SEC_NAME[sec], E.SEC_EN[sec])}{now && <span className="ml-auto text-xs rounded-full bg-rose-500 text-white px-2 py-0.5">NOW</span>}</div>{lines.map((l, i) => <div key={i} className="text-base leading-snug py-0.5 font-bold">{t(l.text, l.en || l.text)}</div>)}</motion.div> })}
        {m.page.length === 0 && <div className="opacity-60 text-center">{t('你没有说明页，多听少说！', 'No pages for you – listen up!')}</div>}
      </div>
      <div className="text-xs opacity-60 text-center">{t('颜色：红/蓝/黄/白/黑 · 秒数指电视倒计时「秒」的个位数', 'The second digit is the last digit of the TV clock seconds')}</div>
    </div>)
}

export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players)
  const [ci, setCi] = useState(null), [shakeKey, setShakeKey] = useState(0)
  const prev = useRef({ s: u.strikes, st: u.stage, o: u.outcome, ph: u.phase })
  const show = (c, ms) => { setCi(c); setTimeout(() => setCi(null), ms) }
  useEffect(() => { import('./Bomb3D.jsx').catch(() => {}) }, [])
  useEffect(() => {
    const p = prev.current
    if (u.outcome && u.outcome !== p.o) {
      if (u.outcome === 'defused') { sfx.fanfare(); fx.burst('confetti'); show({ text: 'DEFUSED!', sub: t('炸弹停止了', 'Bomb stopped'), from: '#22c55e', to: '#84cc16' }, 1800) }
      else { sfx.bang(); fx.burst('smoke', { x: 0.4, y: 0.42 }); setShakeKey((k) => k + 1); setTimeout(() => sfx.lose(), 700); show({ text: 'BOOM!', sub: t('炸弹爆炸了', 'It blew up'), from: '#ef4444', to: '#f59e0b' }, 1800) }
    } else if (u.strikes > p.s) { setShakeKey((k) => k + 1); sfx.bad(); sfx.boom(); fx.burst('sparks', { x: 0.4, y: 0.4 }); show({ text: 'STRIKE!', sub: `${t('时间加速', 'Clock')} ×${u.speed}`, from: '#ef4444', to: '#f97316' }, 1100) }
    else if (u.stage > p.st && u.phase === 'play') { sfx.good(); fx.burst('sparks', { x: 0.4, y: 0.4 }); show({ text: 'CLEAR!', sub: t('模块拆除', 'Module cleared'), from: '#22c55e', to: '#06b6d4' }, 900) }
    if (u.phase === 'brief' && p.ph !== 'brief') sfx.turn()
    prev.current = { s: u.strikes, st: u.stage, o: u.outcome, ph: u.phase }
  }, [u.strikes, u.stage, u.outcome, u.phase]) // eslint-disable-line
  useEffect(() => { // ticking: faster when the clock speeds up, frantic in the last 10s, silent while frozen
    if (u.phase !== 'play' || u.frozen) return
    const i = setInterval(() => sfx.check(), 1000 / (u.speed * (u.rem < 10000 ? 2 : 1)))
    return () => clearInterval(i)
  }, [u.phase, u.frozen, u.speed, u.rem < 10000]) // eslint-disable-line
  const urgent = u.rem < 20000 && u.phase === 'play', boom = u.outcome === 'boom', done = u.outcome === 'defused'
  const state = done ? 'defused' : boom ? 'boom' : urgent ? 'urgent' : 'run'
  return (
    <div key={shakeKey} className={`absolute inset-0 ${shakeKey ? 'shake' : ''}`}>
      {urgent && <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse at center, transparent 45%, rgba(255,30,30,.55))', animation: 'bm-vig .7s ease-in-out infinite' }} />}
      <div className="absolute cute text-3xl flex items-center gap-2" style={{ left: 40, top: 62 }}>💣 {t('第', 'Round ')}{u.round + 1}/{u.rounds} · {t('拆弹员', 'Defuser')} <Avatar a={by[u.defuser]?.avatar} size={44} />{u.defuser && name(u.defuser)}</div>
      <div className="absolute" style={{ left: 40, top: 122, width: 860, height: 428, overflow: 'hidden' }}>
        <Boundary fallback={<div className="h-full flex items-center justify-center"><BombArt clock={clock(u.rem)} state={state === 'boom' ? 'run' : state} size={420} /></div>}>
          <Suspense fallback={null}>{Bomb3D && <Bomb3D clock={clock(u.rem)} frac={u.rem / (u.secTotal || 150000)} speed={u.speed} strikes={u.strikes} state={state} />}</Suspense>
        </Boundary>
        {u.frozen && u.phase === 'play' && <motion.div initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} className="absolute top-4 right-6 cute text-3xl text-sky-300 neon-text">❄ {t('时间暂停', 'Clock frozen')}</motion.div>}
        {u.speed > 1 && u.phase === 'play' && <motion.div animate={{ scale: [1, 1.12, 1] }} transition={{ repeat: Infinity, duration: 0.6 }} className="absolute top-4 left-6 cute text-4xl text-rose-300 neon-text">⏩ ×{u.speed}</motion.div>}
        {u.smoke && u.phase === 'play' && <div className="absolute bottom-4 left-6 cute text-2xl text-slate-200">💨 {t('烟雾弹！拆弹员看不见了', 'Smoke bomb!')}</div>}
        {u.phase === 'brief' && <div className="absolute inset-x-0 bottom-3 text-center cute text-3xl text-amber-300 neon-text">{t('准备！拆弹员拿稳手机…', 'Get ready…')} {secs(u.deadline)}</div>}
      </div>
      <div className="absolute flex gap-3 justify-center items-center" style={{ left: 40, width: 860, top: 560 }}>
        {Array.from({ length: u.total }).map((_, i) => { const ok = i < u.stage || done, now = i === u.stage && u.phase === 'play'; return <motion.div key={i} animate={{ scale: now ? 1.08 : 1 }} className="rounded-2xl px-4 py-2 cute text-xl flex items-center gap-2" style={{ background: ok ? 'rgba(34,197,94,.35)' : now ? 'rgba(250,204,21,.25)' : 'rgba(255,255,255,.1)', border: `4px solid ${ok ? '#86efac' : now ? '#facc15' : 'rgba(255,255,255,.2)'}`, boxShadow: now ? '0 0 20px rgba(250,204,21,.7)' : 'none' }}><ModIcon type={u.types[i] || '?'} />{u.types[i] ? t(E.SEC_NAME[u.types[i]], E.SEC_EN[u.types[i]]).slice(2) : '？'}{ok && ' ✓'}</motion.div> })}
        <div className="flex gap-1 ml-3">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="w-7 h-7 rounded-full" style={{ background: i < u.strikes ? '#ef4444' : '#334155', border: '3px solid #0b0d14', boxShadow: i < u.strikes ? '0 0 14px #ef4444' : 'none' }} />)}</div>
      </div>
      <div className="absolute text-center cute text-2xl" style={{ left: 40, width: 860, top: 640 }}>{u.phase === 'play' ? <span className="opacity-80">{t('专家们：大声指挥！', 'Experts: shout the instructions!')}</span> : boom ? <span className="text-rose-300">💥 {t('爆炸了！', 'BOOM!')}</span> : done ? <span className="text-emerald-300">🎉 {t('拆除成功！', 'DEFUSED!')}</span> : null}</div>
      <div className="tvpanel absolute p-4 overflow-hidden" style={{ left: 930, top: 64, width: 335, bottom: 20 }}>
        <div className="cute text-2xl mb-2">💣 {t('战绩', 'Record')}</div>
        <div className="text-xl mb-3">{t('拆除', 'Defused')} <b className="text-emerald-300">{u.defused}</b> / {u.rounds}</div>
        {u.history.map((h, i) => <div key={i} className="text-lg flex items-center gap-1">{h.outcome === 'defused' ? '✅' : '💥'} <Avatar a={by[h.defuser]?.avatar} size={26} />{name(h.defuser)} {h.outcome === 'defused' && <span className="opacity-70 text-sm">({h.left}s)</span>}</div>)}
        <div className="mt-4 text-sm opacity-80 leading-relaxed">{t('规则：专家各有不同的说明书页，必须互相沟通。出错会加速倒计时！', 'Each expert has a different manual page. Mistakes speed up the clock!')}</div>
      </div>
      <CutIn show={!!ci} text={ci?.text} sub={ci?.sub} from={ci?.from} to={ci?.to} />
    </div>
  )
}
