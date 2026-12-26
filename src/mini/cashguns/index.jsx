import { useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import { Sprite } from '../../components/art/Art'
import { secs, byIdOf, TVPanel, Spectator, RulesBox, R } from '../ui'
import { note, forTV, forMe } from '../money'
import { MoneyTable, MyMoney } from '../MoneyUI'

export const id = 'cashguns', icon = '🔫', zh = '黑手党分赃', en = "Gang's Cut", min = 3, max = 8
export const defaults = { rounds: 8 }
const LOAD_MS = 35000, DECIDE_MS = 6000, RES_MS = 8000, MAX_WOUNDS = 3, REALS = 3
const pick = (a) => a[Math.floor(Math.random() * a.length)]

export function create(ids, { rounds = 8 }, ctx) {
  const st = { order: ids.slice(), alive: ids.slice(), cash: Object.fromEntries(ids.map((p) => [p, 0])), wounds: Object.fromEntries(ids.map((p) => [p, 0])), reals: Object.fromEntries(ids.map((p) => [p, REALS])), round: 0, rounds, phase: 'load', winner: null, deadline: null, log: [] }
  newRound(st, ctx); return st
}
function newRound(st, ctx) {
  st.loot = pick([60, 80, 100, 120, 140]); st.aims = {}; st.choice = {}; st.res = null; st.phase = 'load'
  st.deadline = Date.now() + LOAD_MS; ctx?.timer('t', LOAD_MS)
}
function toDecide(st, ctx) {
  st.alive.forEach((p) => { if (!st.aims[p]) st.aims[p] = { to: pick(st.alive.filter((x) => x !== p)), real: false } })
  st.phase = 'decide'; st.deadline = Date.now() + DECIDE_MS; ctx?.timer('t', DECIDE_MS)
}
function resolve(st, ctx) {
  const stood = st.alive.filter((p) => st.choice[p] !== 'duck'), hits = {}
  stood.forEach((s) => { const a = st.aims[s]; if (a.real && stood.includes(a.to)) hits[a.to] = (hits[a.to] || 0) + 1 })
  Object.entries(hits).forEach(([p, n]) => { st.wounds[p] = Math.min(MAX_WOUNDS, st.wounds[p] + n) })
  const out = st.alive.filter((p) => st.wounds[p] >= MAX_WOUNDS)
  st.alive = st.alive.filter((p) => !out.includes(p))
  const winners = stood.filter((p) => st.alive.includes(p)), share = winners.length ? Math.floor(st.loot / winners.length) : 0
  winners.forEach((p) => { st.cash[p] += share; note(st, st.round + 1, p, share, [`抢到赃款 ${st.loot} 平分`, `Share of the ${st.loot} loot`]) })
  st.res = { aims: st.aims, choice: Object.fromEntries(st.order.map((p) => [p, st.choice[p] || (st.alive.includes(p) || out.includes(p) ? 'stand' : null)])), hits, out, winners, share, loot: st.loot }
  st.phase = 'result'; st.deadline = Date.now() + RES_MS; ctx?.timer('t', RES_MS)
}
function next(st, ctx) {
  st.round++
  if (st.round >= st.rounds || st.alive.length <= 1) { st.phase = 'over'; st.deadline = null; ctx?.timer('t', null); const last = st.alive.length ? st.alive : st.res?.out || st.order // everyone fell together: the richest of them takes it
    st.winner = [...last].sort((a, b) => st.cash[b] - st.cash[a])[0] || null; return }
  newRound(st, ctx)
}
export function handle(st, pid, m, ctx) {
  if (m.a === 'next' && ctx.isHost) { if (st.phase === 'load') toDecide(st, ctx); else if (st.phase === 'decide') resolve(st, ctx); else if (st.phase === 'result') next(st, ctx); return null }
  if (!st.alive.includes(pid)) return null
  if (m.a === 'aim' && st.phase === 'load') {
    if (st.aims[pid]) return null
    if (!st.alive.includes(m.to) || m.to === pid) return 'bad target'
    const real = !!m.real; if (real && st.reals[pid] <= 0) return 'no real bullets left'
    if (real) st.reals[pid]--
    st.aims[pid] = { to: m.to, real }
    if (st.alive.every((p) => st.aims[p])) toDecide(st, ctx)
  } else if (m.a === 'choose' && st.phase === 'decide') {
    if (st.choice[pid]) return null
    st.choice[pid] = m.c === 'duck' ? 'duck' : 'stand'
    if (st.alive.every((p) => st.choice[p])) resolve(st, ctx)
  }
  return null
}
export function onTimer(st, n, ctx) { if (st.phase === 'load') toDecide(st, ctx); else if (st.phase === 'decide') resolve(st, ctx); else if (st.phase === 'result') next(st, ctx) }
export const pub = (st) => ({
  book: forTV(st), phase: st.phase, round: st.round, rounds: st.rounds, order: st.order, alive: st.alive, cash: st.cash, wounds: st.wounds, loot: st.loot, deadline: st.deadline, winner: st.winner,
  locked: Object.keys(st.aims), targets: st.phase === 'load' ? null : Object.fromEntries(Object.entries(st.aims).map(([p, a]) => [p, a.to])), chosen: Object.keys(st.choice),
  // only a shot that lands shows it was live
  res: st.res && { ...st.res, aims: Object.fromEntries(Object.entries(st.res.aims).map(([p, a]) => [p, { to: a.to, real: a.real && st.res.choice[p] !== 'duck' && st.res.choice[a.to] !== 'duck' }])) },
})
export const priv = (st, pid) => (st.order.includes(pid) ? { reals: st.reals[pid], aim: st.aims[pid] || null, choice: st.choice[pid] || null, alive: st.alive.includes(pid), book: forMe(st, pid) } : null)

export function Settings({ settings, set }) {
  return <div><div className="font-bold">回合 / Rounds</div><div className="flex gap-2">{[5, 8, 10].map((n) => <button key={n} onClick={() => set({ rounds: n })} className={`flex-1 rounded-xl py-2 font-black ${settings.rounds === n ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{n}</button>)}</div></div>
}
export function Rules({ big }) {
  return <RulesBox big={big}>
    <R k="目标 Goal">桌上有一堆赃款，每轮抢最多的钱，最后存活者里现金最多的人获胜！ / Grab the loot each round; richest survivor wins.</R>
    <R k="装弹 Load">每轮秘密选一个目标，并装入「实弹」或「空包弹」。整局你只有 3 颗实弹！ / Secretly pick a target and load a real bullet or a blank. Only 3 real bullets per game!</R>
    <R k="对峙 Standoff">电视公开谁在瞄准谁（但不说装了什么）。大家用 6 秒讨论 / 威胁，然后选「硬刚」或「认怂」。 / The TV shows who aims at whom. Shout, bluff, then tap Stand Ground or Duck Out.</R>
    <R k="结算 Result">认怂的人不会中弹但也分不到钱，而且他的枪不会开火。硬刚的人被实弹打中 +1 伤，3 伤出局。没出局的硬刚者平分赃款。 / Ducking = safe but no loot and your gun stays down. Standing + hit by a real bullet = 1 wound; 3 wounds = out. Survivors who stood split the loot.</R>
  </RulesBox>
}

// painted picture that sits in a line of text
const Pic = ({ n, s = '1.4em' }) => <Sprite name={n} size={s} style={{ display: 'inline-block', verticalAlign: '-0.35em' }} />
const Wounds = ({ n, s }) => Array.from({ length: n }, (_, i) => <Pic key={i} n="cg-bandage" s={s} />)

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg, [tgt, setTgt] = useState(null)
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players)
  const head = <div className="flex items-center"><span className="cute text-xl"><Pic n="cg-popgun" s={32} /> {u.round + 1}/{u.rounds}</span><span className="ml-2"><Pic n="cg-sack" s={28} /> {u.cash[me.pid]}</span><span className="ml-2">{'❤️'.repeat(Math.max(0, MAX_WOUNDS - u.wounds[me.pid]))}<Wounds n={u.wounds[me.pid]} s={24} /></span><span className="ml-auto font-black text-amber-300">⏱ {secs(u.deadline)}s</span></div>
  if (u.phase === 'over') return <div className="flex-1 flex items-center justify-center cute text-3xl text-center p-6">🏆 {by[u.winner]?.name}<br /><Pic n="cg-sack" /> {u.cash[u.winner]}</div>
  if (!m.alive) return <div className="flex-1 flex flex-col p-4 gap-2 items-center justify-center text-center">{head}<div className="text-6xl">💀</div><div className="cute text-2xl">{t('你出局了，围观吧', 'You are out – watch the show')}</div></div>
  return (
    <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto">{head}
      <div className="text-center rounded-2xl bg-white/10 p-1"><Pic n="cg-sack" s={32} /> {t('本轮赃款', 'Loot')} <b className="text-amber-300">{u.loot}</b></div>
      {u.phase === 'load' && (m.aim ? <div className="text-center cute text-xl mt-4">✅ {t('已装弹，瞄准', 'Loaded, aiming at')} {by[m.aim.to]?.name} {m.aim.real ? '🔴' : '⚪'}<div className="text-sm opacity-70">{t('等待其他人…', 'Waiting for others…')}</div></div> : <>
        <div className="font-bold">{t('选目标', 'Pick a target')}</div>
        <div className="grid grid-cols-2 gap-2">{u.alive.filter((p) => p !== me.pid).map((p) => <button key={p} onClick={() => setTgt(p)} className={`rounded-2xl py-2 font-black border-4 ${tgt === p ? 'bg-amber-400 text-[#35165f] border-white' : 'bg-white/15 border-transparent'}`}><div className="text-3xl"><Avatar a={by[p]?.avatar} size="1.3em" /></div><div className="text-sm truncate">{by[p]?.name}</div></button>)}</div>
        <div className="flex gap-2"><button disabled={!tgt} onClick={() => send({ a: 'aim', to: tgt, real: false })} className="btn flex-1 rounded-2xl py-3 bg-slate-500 font-black disabled:opacity-40">⚪ {t('空包弹', 'Blank')}</button><button disabled={!tgt || m.reals <= 0} onClick={() => send({ a: 'aim', to: tgt, real: true })} className="btn flex-1 rounded-2xl py-3 bg-rose-500 font-black disabled:opacity-40">🔴 {t('实弹', 'Real')} ×{m.reals}</button></div></>)}
      {u.phase === 'decide' && <>
        <div className="text-center">{u.alive.filter((p) => u.targets?.[p] === me.pid).length ? <span className="text-rose-300 font-black">🎯 {t('被瞄准：', 'Aimed at by: ')}{u.alive.filter((p) => u.targets[p] === me.pid).map((p) => by[p]?.name).join('、')}</span> : <span className="opacity-80">{t('没人瞄准你', 'Nobody aims at you')}</span>}</div>
        {m.choice ? <div className="text-center cute text-2xl mt-3">{m.choice === 'duck' ? '🏳️' : '💪'}</div> : <div className="flex flex-col gap-3 mt-2"><button onClick={() => send({ a: 'choose', c: 'stand' })} className="btn rounded-2xl py-5 bg-rose-500 cute text-2xl">💪 {t('硬刚', 'Stand Ground')}</button><button onClick={() => send({ a: 'choose', c: 'duck' })} className="btn rounded-2xl py-5 bg-sky-500 cute text-2xl">🏳️ {t('认怂', 'Duck Out')}</button></div>}
      </>}
      {u.phase === 'result' && u.res && <div className="text-center mt-4"><div className="text-5xl flex justify-center">{u.res.out.includes(me.pid) ? '💀' : u.res.winners.includes(me.pid) ? <Sprite name="cg-sack" size={120} /> : u.res.hits[me.pid] ? <Sprite name="cg-bandage" size={120} /> : '🏳️'}</div><div className="cute text-2xl">{u.res.winners.includes(me.pid) ? `+${u.res.share}` : u.res.hits[me.pid] ? t('中弹了！', 'Hit!') : t('没拿到钱', 'No loot')}</div></div>}
      <MyMoney book={m.book} t={t} />
    </div>
  )
}

export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players), n = u.order.length, W = 860, H = 520, cx = W / 2, cy = H / 2 - 10
  const pos = Object.fromEntries(u.order.map((p, i) => { const a = (i / n) * Math.PI * 2 - Math.PI / 2; return [p, { x: cx + Math.cos(a) * 320, y: cy + Math.sin(a) * 190 }] }))
  const lines = u.phase === 'decide' ? u.targets : u.phase === 'result' && u.res ? Object.fromEntries(Object.entries(u.res.aims).filter(([p]) => u.res.choice[p] !== 'duck').map(([p, a]) => [p, a.to])) : {}
  return <>
    <div className="absolute cute text-3xl" style={{ left: 40, top: 66 }}><Pic n="cg-popgun" s={52} /> {t('第', 'Round ')}{u.round + 1}/{u.rounds}{t('轮', '')} · <span className="text-amber-300">⏱ {secs(u.deadline)}s</span> · {u.phase === 'load' ? t('秘密装弹中…', 'Loading in secret…') : u.phase === 'decide' ? t('硬刚 or 认怂？', 'Stand or duck?') : u.phase === 'result' ? t('结算', 'Result') : ''}</div>
    <div className="absolute" style={{ left: 40, top: 130, width: W, height: H }}>
      <svg width={W} height={H} className="absolute inset-0"><defs><marker id="arr" markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#fb7185" /></marker></defs>
        {Object.entries(lines).map(([s, to]) => { const a = pos[s], b = pos[to]; if (!a || !b) return null; const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1; const hit = u.phase === 'result' && u.res.aims[s].real && u.res.choice[to] !== 'duck'; return <line key={s} x1={a.x + (dx / d) * 52} y1={a.y + (dy / d) * 52} x2={b.x - (dx / d) * 56} y2={b.y - (dy / d) * 56} stroke={hit ? '#ef4444' : '#fb7185'} strokeWidth={hit ? 7 : 4} strokeDasharray={hit ? '0' : '10 8'} markerEnd="url(#arr)" /> })}
      </svg>
      <div className="absolute text-center" style={{ left: cx - 110, top: cy - 74, width: 220 }}><div className="flex justify-center items-end -space-x-2"><Sprite name="cg-painting" size={72} /><Sprite name="cg-sack" size={96} /><Sprite name="cg-gem" size={62} /></div><div className="cute text-4xl text-amber-300">{u.loot}</div>{u.phase === 'result' && u.res && <div className="text-lg">{u.res.winners.length ? t(`每人 +${u.res.share}`, `+${u.res.share} each`) : t('没人拿到！', 'Nobody!')}</div>}</div>
      {u.order.map((p) => { const dead = !u.alive.includes(p), ch = u.res?.choice[p]; return (
        <div key={p} className={`absolute text-center rounded-2xl px-2 py-1 border-4 ${dead ? 'opacity-40 border-white/10' : u.phase === 'load' && u.locked.includes(p) ? 'border-emerald-300 bg-emerald-400/20' : u.phase === 'decide' && u.chosen.includes(p) ? 'border-emerald-300 bg-emerald-400/20' : 'border-white/20 bg-black/25'}`} style={{ left: pos[p].x - 60, top: pos[p].y - 46, width: 120 }}>
          <div className="text-4xl">{dead ? '💀' : <Avatar a={by[p]?.avatar} size={48} />}</div><div className="font-black truncate text-sm">{name(p)}</div><div className="text-xs">{'❤️'.repeat(Math.max(0, 3 - u.wounds[p]))}<Wounds n={Math.min(3, u.wounds[p])} s={20} /></div><div className="text-sm font-black text-amber-300"><Pic n="cg-sack" s={22} />{u.cash[p]}{ch === 'duck' && ' 🏳️'}{u.phase === 'result' && u.res.hits[p] ? ' 💥' : ''}</div>
        </div>) })}
    </div>
    <TVPanel><div className="cute text-2xl mb-2"><Pic n="cg-popgun" s={34} /> {t('资产排名', 'Money ranking')}</div><MoneyTable order={u.order} total={u.cash} book={u.book} by={by} t={t} extra={(p) => (u.alive.includes(p) ? '' : ' 💀')} />{u.phase === 'over' && <div className="cute text-3xl mt-3 text-amber-300">🏆 <Avatar a={by[u.winner]?.avatar} size="1.3em" />{name(u.winner)}</div>}</TVPanel>
  </>
}
