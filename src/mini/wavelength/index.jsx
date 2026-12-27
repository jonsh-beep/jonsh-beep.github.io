import { useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import * as E from './engine'
import { tx } from '../../data/english/prompts'

export const id = 'wavelength', icon = '🎯', zh = '心有灵犀', en = 'Wavelength', min = 3, max = 10
export { defaults } from './engine'
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv

export function Settings({ settings, set }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="font-bold">回合数 / Rounds</div>
      <div className="flex gap-2">{[0, 3, 5, 8].map((n) => <button key={n} onClick={() => set({ rounds: n })} className={`flex-1 rounded-xl py-2 font-black ${settings.rounds === n ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{n === 0 ? '每人一轮' : n}</button>)}</div>
    </div>
  )
}

export function Rules({ big }) {
  const cls = big ? 'text-2xl gap-4' : 'text-base gap-3'
  return (
    <div className={`flex flex-col ${cls}`}>
      <div><b className="text-amber-300">目标 Goal</b>：猜出「灵感者」心里的位置！ / Guess where the Psychic's secret target sits on the dial.</div>
      <div><b className="text-amber-300">灵感者 Psychic</b>：每回合轮流当。只有你的手机能看到目标位置，用<b>一句话</b>（口头说）给线索，不能直接说数字。 / Only your phone shows the target. Give ONE spoken clue – no numbers!</div>
      <div><b className="text-amber-300">其他人 Guessers</b>：听完线索，在手机上拖动指针，猜目标在两端之间的哪里，然后锁定。 / Drag your needle to where you think the target is, then lock in.</div>
      <div><b className="text-amber-300">得分 Scoring</b>：越近越高 — 偏差 ≤3：4 分 · ≤8：3 分 · ≤14：2 分。灵感者得所有人平均分。 / Closer = more points (4/3/2). The Psychic gets the average.</div>
    </div>
  )
}

const BANDS = [[-14, 14, '#ffd166', 2], [-8, 8, '#ff9f1c', 3], [-3, 3, '#ff4d79', 4]]
// value 0..100 -> point on a half circle
const ang = (v) => Math.PI * (1 - v / 100)
const pt = (v, r, cx = 300, cy = 290) => [cx + r * Math.cos(ang(v)), cy - r * Math.sin(ang(v))]
const arc = (a, b, r) => { const [x1, y1] = pt(a, r), [x2, y2] = pt(b, r); return `M${x1},${y1} A${r},${r} 0 0 1 ${x2},${y2}` }

function Dial({ spectrum, target = null, needles = [], className = '', big = false }) {
  const [L, R] = spectrum
  return (
    <svg viewBox="0 0 600 360" className={className}>
      <path d={arc(0, 100, 250)} stroke="#ffffff30" strokeWidth="50" fill="none" strokeLinecap="round" />
      <path d={arc(0, 100, 250)} stroke="#6d3fc0" strokeWidth="44" fill="none" strokeLinecap="round" />
      {target != null && BANDS.map(([a, b, c], i) => <path key={i} d={arc(Math.max(0, target + a), Math.min(100, target + b), 250)} stroke={c} strokeWidth="44" fill="none" />)}
      {needles.map((n, i) => {
        const [x, y] = pt(n.v, 255), [x0, y0] = pt(n.v, 40)
        return <g key={i}><line x1={x0} y1={y0} x2={x} y2={y} stroke={n.c || '#fff'} strokeWidth={n.me ? 8 : 5} strokeLinecap="round" opacity={n.me ? 1 : 0.9} /><circle cx={x} cy={y} r={n.me ? 16 : 12} fill={n.c || '#fff'} /><text x={x} y={y + 5} textAnchor="middle" fontSize="15" fontWeight="900" fill="#35165f">{n.label}</text></g>
      })}
      <circle cx="300" cy="290" r="30" fill="#35165f" stroke="#fff" strokeWidth="4" />
      <text x="40" y="340" fontSize={big ? 34 : 30} fontWeight="900" fill="#fff" textAnchor="start">◀ {L}</text>
      <text x="560" y="340" fontSize={big ? 34 : 30} fontWeight="900" fill="#fff" textAnchor="end">{R} ▶</text>
    </svg>
  )
}

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const [val, setVal] = useState(50)
  const [k0, setK0] = useState(u?.round)
  if (k0 !== u?.round) { setK0(u?.round); setVal(50) }
  if (!m) return <div className="flex-1 flex items-center justify-center opacity-70 p-6 text-center">{t('这局你是围观群众～', 'Spectating this game.')}</div>
  const byId = Object.fromEntries(pub.players.map((p) => [p.id, p]))
  const left = u.deadline ? Math.max(0, Math.ceil((u.deadline - Date.now()) / 1000)) : 0
  const locked = u.locked.includes(me.pid)
  const mineLast = u.last?.results?.[me.pid]
  return (
    <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto">
      <div className="flex items-center"><div className="cute text-xl">{t('第', 'Round ')}{u.round + 1}/{u.rounds}{t('回合', '')}</div><div className="ml-auto font-black text-amber-300">⏱ {left}s</div></div>
      <div className="text-center opacity-90">🔮 {t('灵感者', 'Psychic')}：<Avatar a={byId[u.psychic]?.avatar} size="1.3em" /> {byId[u.psychic]?.name}</div>
      {u.phase === 'guess' && m.psychic && (
        <>
          <Dial spectrum={u.spectrum.map((s) => tx(t, s))} target={m.target} className="w-full" />
          <div className="rounded-2xl bg-amber-400/20 border-2 border-amber-300 p-3 text-center">{t('你是灵感者！用一句话口头提示大家，让他们猜中彩色区域。', "You're the Psychic! Give ONE spoken clue so they land in the coloured zone.")}</div>
          <div className="text-center opacity-70">{u.locked.length}/{u.order.length - 1} {t('已锁定', 'locked')}</div>
        </>
      )}
      {u.phase === 'guess' && !m.psychic && (
        <>
          <Dial spectrum={u.spectrum.map((s) => tx(t, s))} needles={[{ v: val, me: true, c: '#fff', label: '' }]} className="w-full" />
          <input type="range" min="0" max="100" value={val} disabled={locked} onChange={(e) => setVal(+e.target.value)} className="w-full h-12 accent-amber-400" />
          <button disabled={locked} onClick={() => send({ a: 'lock', value: val })} className="btn bg-emerald-500">{locked ? t('已锁定 ✓ 等待其他人', 'Locked ✓ waiting') : t('锁定答案 🔒', 'Lock in 🔒')}</button>
          <div className="text-center opacity-70">{u.locked.length}/{u.order.length - 1} {t('已锁定', 'locked')}</div>
        </>
      )}
      {u.phase !== 'guess' && u.last && (
        <>
          <div className="text-center cute text-2xl text-amber-300 pop">{mineLast ? `+${mineLast.pts} ${t('分', 'pts')}` : m.psychic ? `+${u.last.psychicPts} ${t('分', 'pts')}` : ''}</div>
          <div className="text-center opacity-80">{t('看电视！', 'Check the TV!')}</div>
        </>
      )}
      <div className="mt-2 rounded-2xl bg-white/10 p-2">
        <div className="font-bold text-sm mb-1">🏆 {t('积分', 'Scores')}</div>
        {[...u.order].sort((a, b) => u.scores[b] - u.scores[a]).map((id) => <div key={id} className="flex text-sm"><span><Avatar a={byId[id]?.avatar} size="1.3em" /> {byId[id]?.name}</span><span className="ml-auto font-black">{u.scores[id]}</span></div>)}
      </div>
    </div>
  )
}

export function TV({ v, t, name }) {
  const u = v.mg
  const byId = Object.fromEntries(v.players.map((p) => [p.id, p]))
  const left = u.deadline ? Math.max(0, Math.ceil((u.deadline - Date.now()) / 1000)) : 0
  const revealed = u.phase !== 'guess' && u.last
  const COL = ['#ff4d79', '#3a86ff', '#2ec4b6', '#ff9f1c', '#8338ec', '#06d6a0', '#ef476f', '#118ab2', '#ffd166', '#ffffff']
  const needles = revealed ? Object.entries(u.last.results).filter(([, r]) => r.value != null).map(([id, r]) => ({ v: r.value, c: COL[u.order.indexOf(id) % COL.length], label: (byId[id]?.name || '?').slice(0, 1) })) : []
  return (
    <>
      <div className="absolute cute text-4xl" style={{ left: 40, top: 70, color: '#fff', textShadow: '0 2px 0 #24292e, 0 0 6px #24292e' }}>🎯 {t('第', 'Round ')}{u.round + 1}/{u.rounds}{t('回合', '')} · 🔮 <Avatar a={byId[u.psychic]?.avatar} size="1.3em" /> {name(u.psychic)}</div>
      <div className="absolute cute text-4xl text-amber-300" style={{ left: 600, top: 70 }}>{u.phase === 'guess' ? `⏱ ${left}s` : ''}</div>
      <div className="absolute" style={{ left: 446, top: 288, width: 388 }}>
        <Dial spectrum={u.spectrum.map((s) => tx(t, s))} target={revealed ? u.last.target : null} needles={needles} className="w-full" big />
      </div>
      <div className="absolute text-center cute text-3xl" style={{ left: 30, width: 860, top: 640, color: '#fff', textShadow: '0 2px 0 #24292e, 0 0 6px #24292e' }}>
        {u.phase === 'guess' ? <>🔒 {u.locked.length}/{u.order.length - 1} {t('已锁定 · 等灵感者的提示', 'locked · listen to the Psychic')}</> : u.phase === 'over' ? <span className="text-amber-300">🎉 {t('游戏结束', 'Game over')}</span> : <span className="text-amber-300">{t('灵感者得', 'Psychic +')}{u.last.psychicPts}{t('分', '')}</span>}
      </div>
      <div className="absolute rounded-[2rem] p-4 tvpanel" style={{ left: 930, top: 64, width: 335, maxHeight: 640, overflow: 'hidden' }}>
        <div className="cute text-2xl mb-2">🏆 {t('积分榜', 'Scoreboard')}</div>
        {[...u.order].sort((a, b) => u.scores[b] - u.scores[a]).map((id, i) => (
          <div key={id} className={`flex items-center gap-2 rounded-2xl px-2 py-1.5 mb-1 ${id === u.psychic ? 'bg-amber-300/20' : ''}`}>
            <span className="w-4 h-4 rounded-full" style={{ background: COL[u.order.indexOf(id) % COL.length] }} />
            <span className="text-2xl"><Avatar a={byId[id]?.avatar} size="1.3em" /></span><span className="font-extrabold truncate flex-1">{byId[id]?.name}{id === u.psychic && ' 🔮'}</span>
            {revealed && u.last.results[id] && <span className="text-emerald-300 font-black">+{u.last.results[id].pts}</span>}
            {u.phase === 'guess' && u.locked.includes(id) && <span>🔒</span>}
            <span className="font-black text-xl w-8 text-right">{u.scores[id]}</span>
          </div>
        ))}
      </div>
    </>
  )
}
